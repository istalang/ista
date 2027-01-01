/**
 * A step into what its stand begins (docs/arch/playground.md, Stepping), through a session: a
 * context or a job the stand begins or awaits is entered at its first stand, however many lines
 * of the one stepping ran before it began, for what already ran and for a run let go on; one it
 * merely holds the future of, or that was begun lines before, never.
 */

import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { onTrack } from '../history/track-stretches.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { isSamePlace, type Place } from '../protocol/seen/place.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { hitOf, stopAt } from './breakpoints/breakpoints.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { main, session } from './stepping.test-kit.ts';
import { steppedProgram } from './stepping-programs.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** Contexts kept for later, one a turn of a loop, and awaited lines after. */
const keptForLater = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'ista async fn job(n: Int) -> Int:',
  '  const more = n + 1',
  '  await time.delay(1h)',
  '  more',
  'live async fn main() -> Int:',
  '  const first = runtime.once("first") job(1)',
  '  let turns: Array<Future<Int, Live>> = []',
  '  for n in [2, 3]:',
  '    turns.push(runtime.once(`turn-${n}`) job(n))',
  '  const between = 0',
  '  let total = await first + between',
  '  for turn in turns:',
  '    total += await turn',
  '  total',
);
const lines = { first: 8, turns: 9, loop: 10, turn: 11, between: 12, awaitedLoop: 14 };

/** A context begun by a call that is a statement of its own, its future handed on. */
const bareCall = program(
  runtimeImport,
  'ista async fn job(n: Int) -> Int: n + 1',
  'live async fn main() -> Int:',
  '  let kept: Array<Future<Int, Live>> = []',
  '  kept.push(runtime.once("x") job(1))',
  '  const between = 0',
  '  between + await kept[0]',
);
const bareCallLine = 5;

/** A context kept and never awaited, then lines that await another, or a timer alone. */
const keptAside = (awaited: readonly string[]) =>
  program(
    runtimeImport,
    "from '/std/time' import * as time",
    'ista async fn job(n: Int) -> Int: n + 1',
    'live async fn main() -> Int:',
    '  const p = runtime.once("p") job(2)',
    '  const q = 5',
    ...awaited,
    '  await time.delay(3h)',
    '  q',
  );

/** A context that delegates a job it awaits lines after. */
const delegatedForLater = program(
  runtimeImport,
  'live async fn noted(n: Int) -> Int:',
  '  const more = n + 1',
  '  more',
  'ista async fn order() -> Int:',
  '  const later = runtime.delegate noted(1)',
  '  const between = 2',
  '  const got = await later',
  '  got + between',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);
const order: RanBy = { context: 'k' };

async function ran(text: string) {
  const tested = session(testing, text);
  await tested.startMain();
  await tested.ended();
  const streamAt = (place: Place | undefined) =>
    tested.view.get().moments[place?.moment ?? -1]?.stream;
  return { ...tested, streamAt };
}

describe('a step into what its stand begins', () => {
  it('enters a context kept for later at its first stand, whatever its maker ran before it began', async () => {
    const { step, at, streamAt, wordsOf, standAt, walked } = await ran(keptForLater);
    const from = await at(main, lines.first);
    const { place } = await step('into', main, from);
    expect(streamAt(place)).toBe('context:first');
    expect(wordsOf(await standAt(place))).toBe('job(1)');
    // The page selects the context come to, and steps on in it.
    expect(await walked(['into', 'over'], { context: 'first' }, place)).toEqual(['4', '5.']);
    // Over stays with the one stepping.
    expect(streamAt((await step('over', main, from)).place)).toBe('start:main');
  });

  it("enters each turn of a loop's own context", async () => {
    const { step, done, streamAt } = await ran(keptForLater);
    const { steps } = await done({ kind: 'steps', stream: 'start:main', from: 0, to: 9999 });
    const turns = steps.filter(
      (each) => each.kind === 'statement' && each.frame === 0 && each.site?.line === lines.turn,
    );
    expect(turns).toHaveLength(2);
    const entered: (string | undefined)[] = [];
    for (const turn of turns) {
      // biome-ignore lint/performance/noAwaitInLoops: each turn is stepped into, one after the other.
      const { place } = await step('into', main, { moment: 1, step: turn.step });
      entered.push(streamAt(place));
    }
    expect(entered).toEqual(['context:turn-2', 'context:turn-3']);
  });

  it('enters from a stand what that stand began alone, never what it holds or hands on', async () => {
    const { step, everyPlace, lineAt, streamAt } = await ran(keptForLater);
    const entered = new Map<string, (string | undefined)[]>();
    for (const { place, of } of await everyPlace()) {
      if ('start' in of) {
        // biome-ignore lint/performance/noAwaitInLoops: each place is stepped from, one after the other.
        const [line, stepped] = [await lineAt(place), await step('into', of, place)];
        entered.set(line, [...(entered.get(line) ?? []), streamAt(stepped.place)]);
      }
    }
    // Each turn's line enters its own context from the stand that began it, and none from the
    // stand after, which hands the future on to an array holding the turn's before.
    expect(entered.get(`${lines.turn}`)?.filter((stream) => stream !== 'start:main')).toEqual([
      'context:turn-2',
      'context:turn-3',
    ]);
    for (const line of [lines.turns, lines.loop, lines.between, lines.awaitedLoop]) {
      expect(new Set(entered.get(`${line}`)), `line ${line}`).toEqual(new Set(['start:main']));
    }
  });

  it('enters from a line that waits what that line awaits alone, never a context begun lines before', async () => {
    const other = await ran(keptAside(['  const r = runtime.once("r") job(q)', '  await r']));
    const awaited = await other.step('into', main, await other.at(main, 8));
    expect(other.streamAt(awaited.place)).toBe('context:r');
    const alone = await ran(keptAside([]));
    const timed = await alone.step('into', main, await alone.at(main, 7));
    expect(alone.streamAt(timed.place)).toBe('start:main');
  });

  it('enters a job delegated for later, from its `delegate` and from the `await` it has yet to begin by', async () => {
    const { step, at, streamAt, walked } = await ran(delegatedForLater);
    const delegate = await at(order, 6);
    expect(streamAt((await step('into', order, delegate)).place)).toBe('job:0:0:k');
    expect(streamAt((await step('into', order, await at(order, 8))).place)).toBe('job:0:0:k');
    expect(await walked(['over', 'over'], order, delegate)).toEqual(['7', '8.']);
    // Back from the job's first line is the line that delegated it, whatever its context ran
    // before the job began.
    const { place: entered } = await step('into', order, delegate);
    expect(await walked(['back'], order, entered)).toEqual(['6']);
  });

  it('enters it from a breakpoint on a bare call, which stops at the line once', async () => {
    const tested = session(testing, bareCall);
    await stopAt(tested, [bareCallLine]);
    await tested.startMain();
    const from = await hitOf(tested, () => true);
    const stepped = await tested.step('into', main, from);
    expect(tested.view.get().moments[stepped.place?.moment ?? -1]?.stream).toBe('context:x');
  });

  it('lets the run go on until what its stand begins has begun, past lines of its own', async () => {
    const tested = session(testing, keptForLater);
    await stopAt(tested, [lines.first]);
    await tested.startMain();
    const from = await hitOf(tested, () => true);
    const stepped = await tested.step('into', main, from);
    expect(stepped.short).toBeUndefined();
    const { moments, run } = tested.view.get();
    expect(moments[stepped.place?.moment ?? -1]?.stream).toBe('context:first');
    expect(run).toMatchObject({ life: 'live', paused: true });
  });
});

const jobWords = /delegate|await job/u;

/**
 * Whether `line`, in its own words, begins or awaits what `stream` is of: the context it names
 * or awaits the future of, as the programs drawn name them, a job it delegates or awaits.
 */
const saysOf = (line: string, stream: string): boolean => {
  const named = stream.replace('context:', '');
  return stream.startsWith('job:')
    ? jobWords.test(line)
    : line.includes(`"${named}"`) || line.includes(`await ${named.replace('-', '')}`);
};

/** Each step into of a run of `text` that left its track wrongly, from every place of it. */
async function enteredWrongly(text: string): Promise<readonly string[]> {
  const { step, everyPlace, standAt, view, close } = await ran(text);
  const places = await everyPlace();
  const { moments } = view.get();
  const streamAt = ({ moment }: Place) => moments[moment]?.stream ?? '';
  const firstOf = (stream: string) => places.find(({ place }) => streamAt(place) === stream);
  const wrong: string[] = [];
  for (const { place, of } of places) {
    // biome-ignore-start lint/performance/noAwaitInLoops: one session answers each in turn.
    const { place: came } = await step('into', of, place);
    const line = text.split('\n')[((await standAt(place))?.line ?? 0) - 1] ?? '';
    // biome-ignore-end lint/performance/noAwaitInLoops: as above.
    const entered = came && streamAt(came);
    if (came !== undefined && entered !== undefined && !onTrack(of)(entered)) {
      const began = moments.find(({ stream }) => stream === entered)?.moment ?? -1;
      const isFirst = isSamePlace(firstOf(entered)?.place ?? place, came);
      const isRight = began > place.moment && isFirst && saysOf(line, entered);
      wrong.push(...(isRight ? [] : [`${line.trim()} into ${entered} at ${came.moment}`]));
    }
  }
  close();
  return wrong;
}

it('leaves its track only for what its line begins or awaits, not begun yet, at the first place of that', {
  timeout: longTestTimeout,
}, async () => {
  await fc.assert(
    fc.asyncProperty(steppedProgram, async (text) => {
      expect(await enteredWrongly(text)).toEqual([]);
    }),
    { numRuns: 20 },
  );
});
