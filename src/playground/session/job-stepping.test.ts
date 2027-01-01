/**
 * Stepping over a context and its jobs as one track (docs/arch/playground.md, Stepping), through
 * a session: a step into a `delegate` walks the job's lines and comes back to the context's, a
 * step over runs the job whole with its line, as a step back from where that line returned does,
 * a step over a line awaiting a job's future enters no job, and the start that serves the job has
 * none of its lines. A block handed to `delegate` or `once` is entered at its first step, as any
 * block is (steps-within-a-line.test.ts), whoever runs it.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { main, session, times } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** A context that delegates a job of the program's own live code, on a line between two of its own. */
const delegating = program(
  runtimeImport,
  'live async fn noted(n: Int) -> Int:',
  '  const more = n + 1',
  '  more',
  'ista async fn order() -> Int:',
  '  const first = 1',
  '  const got = await runtime.delegate noted(first)',
  '  got + 1',
  'live async fn main() -> Int:',
  '  const made = await runtime.once("k") order()',
  '  made',
);
const order: RanBy = { context: 'k' };
const lines = { first: 6, delegate: 7 };

/** The program run to its end; a line said with a dot is one its stream stopped on (stepping.test-kit.ts). */
async function ran() {
  const tested = session(testing, delegating);
  await tested.startMain();
  await tested.ended();
  return tested;
}

describe("a step in a context, over its jobs' lines", () => {
  it("walks into the job's lines from its `delegate`, and back to the context's after them", async () => {
    const { walked, at, view, step } = await ran();
    const from = await at(order, lines.first);
    // The call delegated is the job's first step, on the line of its `delegate`; from the job's
    // end the context goes on where that line woke, as a call returns to its line.
    expect(await walked(times(6, 'into'), order, from)).toEqual(['7.', '7', '3', '4', '7.', '8.']);
    // In the job it stands in the job's stream, whoever is selected.
    const delegate = await at(order, lines.delegate);
    const { place } = await step('into', order, delegate);
    expect(view.get().moments[place?.moment ?? -1]?.stream).toBe('job:0:0:k');
  });

  it('runs the job whole with the line that delegates it, over and back', async () => {
    const { walked, at } = await ran();
    const from = await at(order, lines.first);
    expect(await walked(['over', 'over'], order, from)).toEqual(['7.', '8.']);
    const last = await at(order, 8);
    expect(await walked(['back', 'back'], order, last)).toEqual(['7.', '6']);
  });

  it('comes back from the job to the line that delegated it', async () => {
    const { walked, step, at } = await ran();
    const { place } = await step('into', order, await at(order, lines.delegate));
    expect(await walked(['back'], order, place)).toEqual(['7.']);
  });

  it('leaves the start that served the job none of its lines', async () => {
    const { walked, done } = await ran();
    expect(await walked(['into', 'over'], main, undefined)).toEqual(['10.', '11.']);
    const { steps } = await done({ kind: 'steps', stream: 'start:main', from: 0, to: 999 });
    const functions = steps.flatMap((step) => (step.kind === 'call' ? [step.function] : []));
    expect(functions.filter((name) => name.startsWith('/pkg/'))).toEqual(['/pkg/main.main']);
  });
});

/** A context whose last line calls a function that delegates a job beneath it, and returns what it gave. */
const beneath = program(
  runtimeImport,
  'live async fn noted(n: Int) -> Int:',
  '  const more = n + 1',
  '  more',
  'ista async fn helped(n: Int) -> Int:',
  '  const one = n + 1',
  '  await runtime.delegate noted(one)',
  'ista async fn order() -> Int:',
  '  const first = 1',
  '  await helped(first)',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

describe('a step back from where a line has returned', () => {
  it('runs whole the job that line delegated beneath it, as a step over it does', async () => {
    const tested = session(testing, beneath);
    await tested.startMain();
    const { moments } = await tested.ended();
    const returned = moments.findLast(({ stream }) => stream === 'context:k');
    const from = { moment: returned?.moment ?? -1 };
    const [came] = await tested.walked(['back'], order, from);
    // A line of the context's own, never one of the job's (2 to 4).
    expect(['2', '3', '4']).not.toContain(came);
    const { place } = await tested.step('back', order, from);
    expect(tested.view.get().moments[place?.moment ?? -1]?.stream).toBe('context:k');
  });
});

/** A context that delegates two jobs, the second the longer, and awaits each on a line of its own. */
const awaitedLater = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'live async fn noted(n: Int) -> Int:',
  '  await time.delay(1s * n)',
  '  const more = n + 1',
  '  more',
  'ista async fn order() -> Int:',
  '  const a = runtime.delegate noted(1)',
  '  const b = runtime.delegate noted(2)',
  '  const x = await a',
  '  const y = await b',
  '  x + y',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

describe("a step over a line that awaits a job's future", () => {
  it('lands on the next line of the one stepping, never inside the job; into enters it', async () => {
    const tested = session(testing, awaitedLater);
    await tested.startMain();
    await tested.ended();
    // The second job was delegated lines before, and runs on while its future is awaited.
    const awaiting = await tested.at(order, 11);
    expect(await tested.walked(['over'], order, awaiting)).toEqual(['12.']);
    expect(await tested.walked(['into'], order, awaiting)).toEqual(['5']);
  });
});

/** A context made with a block, which delegates two jobs with blocks: of several lines, and of one. */
const blocks = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'fn bar(n: Int) -> Int:',
  '  n + 1',
  'ista async fn ship(n: Int) -> Int:',
  '  const a = await runtime.delegate {',
  '    const q = bar(n)',
  '    await time.delay(1h)',
  '    bar(q)',
  '  }',
  '  const b = await runtime.delegate { bar(a) }',
  '  a + b',
  'live async fn main() -> Int:',
  '  const r = await runtime.once("s") {',
  '    const k = bar(5)',
  '    await ship(k)',
  '  }',
  '  const again = await runtime.once("s") { bar(7) }',
  '  r + again',
);
const shipping: RanBy = { context: 's' };
const long = 'runtime.delegate {⏎const q = bar(n)⏎await time.delay(1h)⏎bar(q)⏎}';
const short = 'runtime.delegate { bar(a) }';
const made = 'runtime.once("s") {⏎const k = bar(5)⏎await ship(k)⏎}';

/** `blocks` run to its end. */
async function blocksRan() {
  const tested = session(testing, blocks);
  await tested.startMain();
  await tested.ended();
  return tested;
}

/** A context whose two jobs run at once: `one` ends while `other` has lines to run still. */
const twoJobs = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'live async fn one(n: Int) -> Int:',
  '  await time.delay(10m)',
  '  n + 1',
  'live async fn other(n: Int) -> Int:',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  n + 2',
  'ista async fn both() -> Int:',
  '  const f = runtime.delegate one(1)',
  '  const g = runtime.delegate other(1)',
  '  const b = await g',
  '  const a = await f',
  '  a + b',
  'live async fn main() -> Int:',
  '  await runtime.once("k") both()',
);
const twoLines = { oneLast: 5, otherSecond: 8, awaitsOther: 13 };

describe("a step from a job's end, another job of its context running still", () => {
  /** `twoJobs` run to its end, and the place of `one`'s last line. */
  async function atEndOfOne() {
    const tested = session(testing, twoJobs);
    await tested.startMain();
    await tested.ended();
    const places = await tested.everyPlace();
    const lined = await Promise.all(
      places.map(async (each) => [each, await tested.lineAt(each.place)] as const),
    );
    const end = lined.find(([, line]) => line === `${twoLines.oneLast}.`)?.[0];
    if (end === undefined) {
      throw new Error('No place on the last line of `one`.');
    }
    return { tested, end };
  }

  it('goes into the other job, whose line is the next the track ran', async () => {
    const { tested, end } = await atEndOfOne();
    const { place } = await tested.step('into', end.of, end.place);
    // Where `other` went on and stopped again, on the very line: the stop is its place.
    expect(await tested.lineAt(place)).toBe(`${twoLines.otherSecond}.`);
  });

  it.each(['over', 'out'] as const)(
    "goes %s to its context's next place, entering no job",
    async (way) => {
      const { tested, end } = await atEndOfOne();
      const { place } = await tested.step(way, end.of, end.place);
      expect(await tested.lineAt(place)).toBe(`${twoLines.awaitsOther}.`);
    },
  );
});

describe('a step into a call whose block a job runs', () => {
  it("lands on the block's first step, and walks the rest of it", async () => {
    const { wordsWalked, atWords } = await blocksRan();
    const from = await atWords(shipping, long);
    expect(await wordsWalked(times(7, 'into'), shipping, from)).toEqual([
      'bar(n)',
      'n + 1',
      'time.delay(1h)',
      'bar(q)',
      'n + 1',
      long,
      short,
    ]);
  });

  it('lands on the one step of a block written on its line', async () => {
    const { wordsWalked, atWords } = await blocksRan();
    const from = await atWords(shipping, short);
    expect(await wordsWalked(times(4, 'into'), shipping, from)).toEqual([
      'bar(a)',
      'n + 1',
      short,
      'a + b',
    ]);
  });

  it('is passed whole by a step over, and come back to by a step back', async () => {
    const { wordsWalked, atWords } = await blocksRan();
    expect(await wordsWalked(['over', 'over'], shipping, await atWords(shipping, long))).toEqual([
      short,
      'a + b',
    ]);
    expect(await wordsWalked(['back'], shipping, await atWords(shipping, short))).toEqual([long]);
  });
});

describe('a step into a call whose block another context runs', () => {
  it("enters the block's first step where the step is what makes the context", async () => {
    const { wordsWalked, wordsOf, standAt, atWords, step, view } = await blocksRan();
    const from = await atWords(main, made);
    const { place } = await step('into', main, from);
    expect(view.get().moments[place?.moment ?? -1]?.stream).toBe('context:s');
    expect(wordsOf(await standAt(place))).toBe('bar(5)');
    // The page selects the context come to, and steps on in it.
    expect(await wordsWalked(['into', 'into'], shipping, place)).toEqual(['n + 1', 'ship(k)']);
  });

  it('passes it over and out, and where the context was made before', async () => {
    const { wordsWalked, atWords } = await blocksRan();
    const again = 'runtime.once("s") { bar(7) }';
    expect(await wordsWalked(['over'], main, await atWords(main, made))).toEqual([again]);
    expect(await wordsWalked(['into'], main, await atWords(main, again))).toEqual(['r + again']);
  });
});
