/**
 * A stand-in's own plumbing (docs/arch/playground.md, Pacing): a call it lists nowhere is no
 * line of the program's, so a paused run passes it by itself and no step is told or spent at it.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { writtenHost } from '../../testing/fixture.test-kit.ts';
import { buildOf, program } from '../../testing/program-build.test-kit.ts';
import { int } from '../record/statement-record.test-kit.ts';
import { sessionTest } from '../session.test-kit.ts';
import { session as stepped } from '../stepping.test-kit.ts';

let tested: ReturnType<typeof sessionTest> | undefined;

function testing(...given: Parameters<typeof sessionTest>) {
  tested = sessionTest(...given);
  return tested;
}

afterEach(() => tested?.close());

describe("a stand-in's own plumbing, a call it lists nowhere", () => {
  /** A connection opened before a question is asked. */
  const connecting = program(
    'extern live async fn connect() -> Int',
    'extern live async fn ask(question: String) -> Int',
    'live async fn main() -> Int:',
    '  const connection = await connect()',
    '  connection + await ask("How many?")',
  );

  /** Opens a connection at once, as plumbing of its own. */
  const database = () =>
    writtenHost(
      '/pkg/host/database.ts',
      [
        'let base;',
        "export default { '/pkg/main.connect()': (call) => {",
        "  base.describe(call, { listed: 'nowhere' });",
        '  return Promise.resolve(40n);',
        '} };',
        "export const playground = { id: 'database', connect: (given) => { base = given; } };",
      ].join('\n'),
    );

  it('is no stop of a paused run: its answer passes by itself, and no step is told at it', async () => {
    const { done, startMain, leftToPerson, ended, view } = testing(
      buildOf(connecting, [database()]),
    );
    const nexts: unknown[] = [];
    const stop = view.subscribe(() => nexts.push(view.get().next?.step));
    await done({ kind: 'pause' });
    await startMain();
    // Paused, with no step taken: the program ran on past the connection, to its question.
    const asked = await leftToPerson(2);
    expect(asked.run).toMatchObject({ life: 'live', paused: true });
    expect(asked.calls.get(1)).toMatchObject({ state: 'done', words: { listed: 'nowhere' } });
    expect(asked.next).toMatchObject({ step: undefined, held: [] });
    await done({ kind: 'answer', call: 2, outcome: { kind: 'value', json: '2' } });
    await done({ kind: 'step' });
    const over = await ended();
    stop();
    expect(over.starts.get('main')).toMatchObject({ state: 'returned', returned: int(42) });
    expect(nexts, 'a step told at the plumbing').not.toContainEqual({ kind: 'answer', call: 1 });
  });

  /** The same, a line of the program's own before the connection. */
  const counting = program(
    'extern live async fn connect() -> Int',
    'extern live async fn ask(question: String) -> Int',
    'live async fn main() -> Int:',
    '  const one = 1',
    '  const connection = await connect()',
    '  one + connection + await ask("How many?")',
  );
  const lineBefore = 4;

  /** A run standing at the breakpoint on the line before the connection, whose answer is held. */
  async function stoodBefore() {
    const run = testing(buildOf(counting, [database()]));
    const at = [{ module: '/pkg/main', line: lineBefore, on: true }];
    await run.done({ kind: 'breakpoints', at, on: true });
    await run.startMain();
    await run.until('the breakpoint to be come to', ({ hit }) => hit !== undefined);
    return run;
  }

  it.each([
    ['a step', { kind: 'step' }],
    ['play', { kind: 'play' }],
  ] as const)(
    'stays behind a breakpoint the run stands at, and passes with %s from it',
    async (_, on) => {
      const { done, callIs, leftToPerson } = await stoodBefore();
      // Nothing passes where the run stands at a breakpoint: the place stays told.
      const held = await callIs(1, 'held');
      expect(held.hit).toBeDefined();
      expect(held.run).toMatchObject({ life: 'live', paused: true });
      await done(on);
      const asked = await leftToPerson(2);
      expect(asked.calls.get(1)).toMatchObject({ state: 'done' });
      expect(asked.hit).toBeUndefined();
    },
  );

  it('stays behind a breakpoint a step lands on, as behind one play stopped at', async () => {
    const { done, startMain, until, callIs, step, lineAt, view } = stepped(
      testing,
      program(
        "from '/std/time' import * as time",
        'extern live async fn connect() -> Int',
        'extern live async fn ask(question: String) -> Int',
        'live async fn main() -> Int:',
        '  await time.delay(1h)',
        '  const one = 1',
        '  const connection = await connect()',
        '  one + connection + await ask("How many?")',
      ),
      {},
      [database()],
    );
    const lineAfterWait = 6;
    await done({
      kind: 'breakpoints',
      at: [{ module: '/pkg/main', line: lineAfterWait, on: true }],
      on: true,
    });
    await done({ kind: 'pause' });
    await startMain();
    await until('main to wait', ({ next }) => next?.step?.kind === 'timer');
    const from = { moment: view.get().moments.length - 1 };
    const { place } = await step('over', { start: 'main' }, from);
    expect(await lineAt(place)).toBe(String(lineAfterWait));
    const held = await callIs(1, 'held');
    expect(held.hit).toEqual(place);
    expect(held.run).toMatchObject({ life: 'live', paused: true });
  });
});
