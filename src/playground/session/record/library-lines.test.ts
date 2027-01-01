/**
 * A library's lines in the record (docs/arch/playground.md, The record), through a session: a
 * statement a library ran is a step with its own site, a frame of it stands on its own line, and
 * a wait made inside it stands on the library's line, each site a library's by its path; the
 * std's lines are told alike.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../../test/main-programs.test-kit.ts';
import { functionName } from '../../../definition/keys/spelled-names.ts';
import { isOfLibrary } from '../../../foundation/language/names/code-owner.ts';
import { ownCodeShown } from '../../protocol/seen/paths-shown.ts';
import { buildOf, linkedKit, program } from '../../testing/program-build.test-kit.ts';
import { closedAfterEach, int, named } from './statement-record.test-kit.ts';

const testing = closedAfterEach(afterEach);

const api = program(
  "from '/std/time' import * as time",
  'fn doubled(count: Int) -> Int:',
  '  const twice = count + count',
  '  twice',
  'async fn paused(count: Int) -> Int:',
  '  await time.delay(1s)',
  '  count',
  'fn summed(count: Int) -> Int:',
  '  let total = 0',
  '  for each in 0..count:',
  '    total = total + each',
  '  total',
  'async fn later(count: Int, block: fn(Int) -> Int) -> Int:',
  '  await time.delay(1s)',
  '  const got = block(count)',
  '  await time.delay(1s)',
  '  got',
);

const jobs = program(
  "from '/std/time' import * as time",
  'ista async fn work(count: Int) -> Int:',
  '  await time.delay(1s)',
  '  count',
);

/** The library both programs link. */
const kit = linkedKit({ api, jobs });

const ordering = program(
  runtimeImport,
  "from '/lib/kit/jobs' import work",
  'live async fn main() -> Int:',
  '  await runtime.once("job") work(4)',
);

const shop = program(
  "from '/lib/kit/api' import doubled, paused",
  'live async fn main() -> Int:',
  '  const two = doubled(1)',
  '  await paused(two)',
);

/** A function of the author's that is one call, all of theirs the library runs between two waits. */
const calledBack = program(
  "from '/lib/kit/api' import doubled, later",
  'live async fn main() -> Int:',
  '  await later(1, fn n: doubled(n))',
);

/** A line of the author's, then a library's loop of far more steps than the test's streams keep. */
const summing = program(
  "from '/lib/kit/api' import doubled, paused, summed",
  'live async fn main() -> Int:',
  '  const two = doubled(1)',
  '  const sum = summed(30)',
  '  await paused(sum + two)',
);

const stream = 'start:main';

/** A session over the shop, its `main` started and parked at the library's wait. */
async function parked() {
  const session = testing(buildOf(shop, [], kit));
  await session.startMain();
  const viewed = await session.startIs('main', 'waiting');
  const waits = viewed.starts.get('main')?.waits ?? [];
  return { session, waits };
}

describe("a library's lines in the record", () => {
  it("are steps with their own sites, the std's among them", async () => {
    const { session } = await parked();
    const { steps } = await session.done({ kind: 'steps', stream, from: 0, to: 99 });
    const all = steps.flatMap((step) => (step.kind === 'statement' ? [step.site] : []));
    // `paused` calls the std's `time.delay`, which runs lines of its own.
    expect(all.map((site) => site?.module)).toContain('/std/time');
    const sites = all.filter((site) => site?.module.startsWith('/std/') !== true);
    expect(sites.map((site) => [site?.module, site?.line])).toEqual([
      ['/pkg/main', 3],
      ['/lib/kit/api', 3],
      ['/lib/kit/api', 4],
      ['/pkg/main', 4],
      ['/lib/kit/api', 6],
    ]);
    expect(sites[1]).toMatchObject({ function: '/lib/kit/api.doubled', column: 3 });
  });

  it("are where a frame of the library stands, its variables told as the person's are", async () => {
    const { session } = await parked();
    const { steps } = await session.done({ kind: 'steps', stream, from: 0, to: 99 });
    const returning = steps.find(
      (step) =>
        step.kind === 'statement' && step.site?.module === '/lib/kit/api' && step.site.line === 4,
    );
    const { stack } = await session.done({
      kind: 'variables',
      paths: ownCodeShown,
      stream,
      at: returning?.step ?? -1,
    });
    expect(stack.map(({ function: called, site }) => [called, site?.module, site?.line])).toEqual([
      ['/lib/kit/api.doubled', '/lib/kit/api', 4],
      ['/pkg/main.main', '/pkg/main', 3],
    ]);
    expect(stack[0]?.variables.map(({ name }) => name)).toEqual(['count', 'twice']);
  });

  it("are where a wait made in the library stands, with the library's frame", async () => {
    const { session, waits } = await parked();
    expect(waits).toHaveLength(1);
    const [wait] = waits;
    expect(wait?.site).toEqual({
      // An async function called from live code, as the build names that instance of it.
      function: '/lib/kit/api.paused<#/std/prelude.Live<>>',
      module: '/lib/kit/api',
      line: 6,
      column: 3,
    });
    const { stack } = await session.done({
      kind: 'variables',
      paths: ownCodeShown,
      stream,
      frame: wait?.frame ?? -1,
    });
    expect(stack[0]).toMatchObject({ function: wait?.site?.function });
    // The frame stands on the line the wait says, at the words a step stands on there.
    const { column: _, ...line } = wait?.site ?? {};
    expect(stack[0]?.site).toMatchObject(line);
    expect(stack[0]?.site?.column).toBe(stack[0]?.site?.words?.from.column);
  });

  it("are where a context running the library's function alone waits, named by it, to its end", async () => {
    const session = testing(buildOf(ordering, [], kit));
    await session.startMain();
    const { contexts, moments } = await session.until(
      'the context to wait',
      (viewed) => viewed.contexts.get('job')?.state === 'waiting',
    );
    const job = contexts.get('job');
    // The block that began it is written on `main`'s line: no line of what the context runs.
    const ranIn = moments
      .filter((each) => each.stream === 'context:job')
      .flatMap((each) => each.ranIn);
    expect(ranIn).not.toContain('/pkg/main');
    expect(job?.waits.map(({ site }) => [site?.module, site?.line])).toEqual([
      ['/lib/kit/jobs', 3],
    ]);
    expect(job).toMatchObject({ function: '/lib/kit/jobs.work', inputs: [int(4)] });
    await session.done({ kind: 'clock', move: { by: 1000 } });
    await session.startIs('main', 'returned');
  });

  // Before, a function that is one call was taken for the block a context begins with, and its
  // line for nobody's: the stretch said it ran the library alone, and was drawn as hidden work.
  it("leave the author's line among what a stretch ran, where it is a function of one call", async () => {
    const session = testing(buildOf(calledBack, [], kit));
    await session.startMain();
    await session.startIs('main', 'waiting');
    await session.done({ kind: 'clock', move: { by: 1000 } });
    const waits = ({
      moments,
    }: {
      readonly moments: readonly { stream: string; what: { kind: string } }[];
    }) => moments.filter((each) => each.stream === stream && each.what.kind === 'awaited');
    const viewed = await session.until('its second wait', (now) => waits(now).length === 2);
    const second = viewed.moments.findLast(
      (each) => each.stream === stream && each.what.kind === 'awaited',
    );
    expect(second?.ranIn).toContain('/pkg/main');
  });

  // Before, one window held the last steps whoever told them, and a library's loop took it whole.
  it("never push the author's lines out of a stream past its size", async () => {
    const session = testing(buildOf(summing, [], kit), { stepsKept: 6 });
    await session.startMain();
    const viewed = await session.startIs('main', 'waiting');
    const { first, last } = viewed.records.get(stream) ?? { first: -1, last: -1 };
    const { steps } = await session.done({ kind: 'steps', stream, from: first, to: last });
    const lines = steps.flatMap((step) =>
      step.kind === 'statement' && !isOfLibrary(step.site?.module ?? '') ? [step] : [],
    );
    expect(lines.map(({ site }) => site?.line)).toEqual([3, 4, 5]);
    expect(lines.map(({ changed }) => named(changed))).toEqual([
      { two: int(2) },
      { sum: int(435) },
      {},
    ]);
    // Main's call and its three lines, all it told, and the last six steps of the library's. Its
    // numbers are the stream's order still, with holes where the library's steps were.
    const [, summed, waiting] = lines;
    expect(steps).toHaveLength(10);
    expect((waiting?.step ?? 0) - (summed?.step ?? 0)).toBeGreaterThan(30);
    const { stack } = await session.done({
      kind: 'variables',
      paths: ownCodeShown,
      stream,
      at: summed?.step ?? -1,
    });
    expect(stack.map(({ site, variables }) => [site?.line, named(variables)])).toEqual([
      [4, { two: int(2) }],
    ]);
    const hole = await session.send({
      kind: 'variables',
      paths: ownCodeShown,
      stream,
      at: (summed?.step ?? 0) + 5,
    });
    expect(hole).toMatchObject({ kind: 'refused' });
  });

  describe('once the stream dropped them', () => {
    /** A wait inside the library, then a library's loop of far more steps than the stream keeps. */
    const waitingFirst = program(
      "from '/lib/kit/api' import paused, summed",
      'live async fn main() -> Int:',
      '  const two = await paused(2)',
      '  const sum = summed(30)',
      '  await paused(sum + two)',
    );

    /** Main run to its end past both waits, and the moment it first awaited. */
    async function waitedTwice() {
      const session = testing(buildOf(waitingFirst, [], kit), { stepsKept: 6 });
      await session.startMain();
      await session.startIs('main', 'waiting');
      await session.done({ kind: 'clock', move: { by: 1000 } });
      const viewed = await session.startIs('main', 'returned');
      const [first] = viewed.moments.filter(({ what }) => what.kind === 'awaited');
      return { session, viewed, first };
    }

    // The final test of the page, B7: a place of the history looked back at said nothing was
    // recorded of it, its steps dropped by what the library ran after.
    it('still give the stack and the values of each place a moment stands on', async () => {
      const { session, viewed, first } = await waitedTwice();
      const { steps } = await session.done({ kind: 'steps', stream, from: 0, to: 9999 });
      expect(steps.map(({ step }) => step)).not.toContain(first?.step);
      const { stack } = await session.done({
        kind: 'variables',
        paths: ownCodeShown,
        stream,
        at: first?.step ?? -1,
      });
      expect(
        stack
          .slice(-2)
          .map(({ function: called, site, variables }) => [
            functionName(called),
            site?.line,
            named(variables),
          ]),
      ).toEqual([
        ['paused', 6, { count: int(2) }],
        ['main', 3, {}],
      ]);
      const answers = await Promise.all(
        viewed.moments.map(({ step }) =>
          session.send({ kind: 'variables', paths: ownCodeShown, stream, at: step ?? -1 }),
        ),
      );
      expect(answers.map(({ kind }) => kind)).toEqual(
        viewed.moments.map(({ step }) => (step === undefined ? 'refused' : 'done')),
      );
    });

    it("say from which step every one of theirs is kept, as the person's do", async () => {
      const { viewed, first } = await waitedTwice();
      const record = viewed.records.get(stream);
      expect(record).toMatchObject({ first: 0, authorsFrom: 0 });
      expect(record?.othersFrom).toBeGreaterThan(first?.step ?? 0);
    });
  });
});
