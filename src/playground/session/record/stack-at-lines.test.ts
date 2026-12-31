/**
 * The call stack at each step a stream ran, through a session: at every one of them the frames
 * under it are all there, the library's between a block of the person's code and the function
 * that led to it, down to what was started, whichever of them ended first.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { isOfLibrary } from '../../../foundation/language/names/code-owner.ts';
import type { BuildMade } from '../../build/program-builds.ts';
import { streamOf } from '../../protocol/ran-by.ts';
import { ownCodeShown } from '../../protocol/seen/paths-shown.ts';
import { fixtureBuild } from '../../testing/fixture.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach } from './statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

const main = '/pkg/main.main';

const ordering = program(
  "from '/std/log' import * as log",
  runtimeImport,
  'struct Receipt { id: Int }',
  'extern live async fn charge(customer: String, amount: Int) -> Result<Receipt, String>',
  'ista async fn order(customer: String, amount: Int) -> String:',
  '  match await runtime.delegate charge(customer, amount):',
  '    case Ok(receipt):',
  '      const paid = receipt.id',
  '      `paid as ${paid}`',
  '    case Err(error): `not paid: ${error}`',
  'live async fn main() -> String:',
  '  log.info("An order came in.")',
  '  await runtime.once("order-1") order("ada@example.com", 42)',
);

/** A context's work done for it by `main`'s stream, under a runtime `main` opened itself. */
const opening = program(
  runtimeImport,
  'extern live async fn charge(amount: Int) -> Int',
  'ista async fn requestLeave(days: Int) -> Int:',
  '  const charged = await runtime.delegate charge(days)',
  '  charged',
  'live async fn main() -> Int:',
  '  const opened = await runtime.Runtime.open(runtime.hostStore())',
  '  match await opened.call("leave") requestLeave(3):',
  '    case Ok(value): value',
  '    case Err(_): 0',
);

/**
 * The stack at every step of every stream of `build`'s run, once it ended, by stream; `answer` is
 * what the person answers its first call with, where it leaves one to them.
 */
async function stacksOf(build: BuildMade, answer?: string) {
  const session = testing(build);
  await session.startMain();
  if (answer !== undefined) {
    await session.leftToPerson(1);
    await session.done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: answer } });
  }
  await session.ended();
  const streams = [...session.view.get().records.keys()];
  return Promise.all(
    streams.map(async (stream) => {
      const { steps } = await session.done({ kind: 'steps', stream, from: 0, to: 999 });
      const stacks = await Promise.all(
        steps.map(({ step }) =>
          session.done({ kind: 'variables', paths: ownCodeShown, stream, at: step }),
        ),
      );
      return { stream, outermost: stacks.map(({ stack }) => stack.at(-1)) };
    }),
  );
}

describe('the call stack at a step', () => {
  it.each([
    ['the fixture', () => stacksOf(fixtureBuild())],
    ['a program opening its runtime itself', () => stacksOf(buildOf(opening), '7')],
  ])('reaches down to what was started at every step of %s', async (_, ran) => {
    const streams = await ran();
    // No step stands on a library's frame alone: under it is the person's code that led to it.
    const alone = streams.flatMap(({ outermost }) =>
      outermost.filter((frame) => isOfLibrary(frame?.function ?? '/')),
    );
    expect(alone).toEqual([]);
    const ofMain = streams.find(({ stream }) => stream === 'start:main')?.outermost ?? [];
    expect(new Set(ofMain.map((frame) => frame?.function))).toEqual(new Set([main]));
  });
});

const block = '/pkg/main.order.lambda';

describe('the call stack at a line', () => {
  it("reaches down to what was started, and a job's to the block its `delegate` runs", async () => {
    const session = testing(buildOf(ordering));
    await session.startMain();
    await session.leftToPerson(1);
    const paid = { kind: 'value', json: '{"_type":"Ok","value":{"id":7}}' } as const;
    await session.done({ kind: 'answer', call: 1, outcome: paid });
    await session.until('main to return', ({ starts }) => starts.get('main')?.state === 'returned');
    const stream = 'start:main';
    const { steps } = await session.done({ kind: 'steps', stream, from: 0, to: 9999 });
    const lines = steps.filter(({ kind }) => kind === 'statement');
    const stacks = await Promise.all(
      lines.map(({ step }) =>
        session.done({ kind: 'variables', paths: ownCodeShown, stream, at: step }),
      ),
    );
    for (const { stack } of stacks) {
      expect(stack.at(-1)).toMatchObject({ function: main });
      expect(stack[0]?.site).toBeDefined();
    }
    // The block `delegate` runs is the job's own, no step of the start's: its stack ends at the
    // block, the runtime's frames serving it no part of it.
    expect(stacks.flatMap(({ stack }) => stack.map((frame) => frame.function))).not.toContain(
      block,
    );
    const job = streamOf({ job: { context: 'order-1', number: 0, attempt: 0 } });
    const ofJob = await session.done({ kind: 'steps', stream: job, from: 0, to: 99 });
    const inBlock = await Promise.all(
      ofJob.steps.map(({ step }) =>
        session.done({ kind: 'variables', paths: ownCodeShown, stream: job, at: step }),
      ),
    );
    expect(inBlock.length).toBeGreaterThan(0);
    // The block, or what it handed on once it returned: the call it made.
    const outermost = new Set(inBlock.map(({ stack }) => stack.at(-1)?.function));
    expect(outermost).toEqual(new Set([block, '/pkg/main.charge']));
    const functions = inBlock.flatMap(({ stack }) => stack.map((frame) => frame.function));
    expect(functions.filter((name) => name.startsWith('/std/runtime.'))).toEqual([]);
    // Under it is the line of the `delegate` that asked for it.
    expect(session.view.get().jobs.get(job)?.delegatedAt).toMatchObject({
      function: '/pkg/main.order',
      line: 6,
    });
  });
});
