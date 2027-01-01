/**
 * What the timeline draws by the paths asked to be seen, over real runs: what a hidden path ran
 * has no row, no lane and no column, on a row of its own or inside a function shown; the line of
 * what awaited it goes on over the wait; and what is selected is drawn whatever its path.
 */

import {
  everyPathShown,
  isPathShown,
  momentsOf,
  ownCodeShown,
  type PathsShown,
  type RanBy,
  ranOf,
  type Viewed,
} from '@istalang/ista/playground';
import {
  buildOf,
  closedAfterEach,
  linkedKit,
  program,
} from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import type { PlacesHeld } from '../../../view/pace/places-asked.ts';
import { timelineOf } from './timeline-model.ts';

const testing = closedAfterEach(afterEach);

/** What a library gives: a context's function that waits twice, live ones that wait three times and once, and a context's that delegates a function handed to it between two waits. */
const slow = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'ista async fn twice() -> Int:',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  1',
  'live async fn thrice(count: Int) -> Int:',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  count',
  'ista async fn patient(count: Int) -> Int:',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  await time.delay(1h)',
  '  count',
  'ista async fn relay(work: sendable ista async fn() -> Int) -> Int:',
  '  await work()',
  'live async fn attempt(work: sendable live async fn() -> Int) -> Int:',
  '  await time.delay(1h)',
  '  const got = await work()',
  '  await time.delay(1h)',
  '  got',
  'live async fn noted(count: Int) -> Int:',
  '  await time.delay(1h)',
  '  count + 1',
  'live async fn idle() -> Int:',
  '  await time.delay(1h)',
  '  0',
  'ista async fn hands(esc work: sendable live async fn() -> Int) -> Int:',
  '  await time.delay(1h)',
  '  const got = await runtime.delegate work()',
  '  await time.delay(1h)',
  '  got',
);

const imports = [
  "from '/std/runtime' import * as runtime",
  "from '/lib/kit/slow' import attempt, hands, idle, noted, patient, relay, thrice, twice",
];

/** Awaits a context of the library's, then one of its own. */
const awaitsContexts = program(
  ...imports,
  'ista async fn own(count: Int) -> Int:',
  '  count',
  'live async fn main() -> Int:',
  '  const waited = await runtime.once("theirs") twice()',
  '  const counted = await runtime.once("ours") own(waited)',
  '  waited + counted',
);

/** Calls a function of the library's that waits three times, between two lines of its own. */
const callsIn = program(
  ...imports,
  'live async fn main() -> Int:',
  '  const one = 1',
  '  const got = await thrice(one)',
  '  got + one',
);

/** The same call, made by a context of its own. */
const contextCallsIn = program(
  ...imports,
  'ista async fn order() -> Int:',
  '  const one = 1',
  '  const got = await patient(one)',
  '  got + one',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

/** A context of its own that delegates a job of the library's, between two lines of its own. */
const delegates = program(
  ...imports,
  'ista async fn order() -> Int:',
  '  const first = 1',
  '  const got = await runtime.delegate noted(first)',
  '  got + 1',
  'live async fn main() -> Int:',
  '  const made = await runtime.once("k") order()',
  '  made',
);

/** Has a context of the library's run a block of its own, which delegates a job of its own. */
const relays = program(
  ...imports,
  'live async fn mine() -> Int:',
  '  7',
  'ista async fn block() -> Int:',
  '  await runtime.delegate mine()',
  'live async fn main() -> Int:',
  '  await runtime.once("hid") relay(block)',
);

/** Hands a function of its own to a job of the library's, which waits before and after it. */
const handsOver = program(
  ...imports,
  'live async fn mine() -> Int:',
  '  const two = 1 + 1',
  '  two',
  'ista async fn order() -> Int:',
  '  await runtime.delegate attempt(mine)',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

/** Delegates two jobs of one function of the library's: the first runs its code alone, the second a function handed to it. */
const handsOverSecond = program(
  ...imports,
  'live async fn mine() -> Int:',
  '  const two = 1 + 1',
  '  two',
  'ista async fn order() -> Int:',
  '  const nothing = await runtime.delegate attempt(idle)',
  '  nothing + await runtime.delegate attempt(mine)',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

/** Has a context of the library's, which waits before and after, delegate a job of its own function. */
const delegatedByLibrary = program(
  ...imports,
  "from '/std/time' import * as time",
  'live async fn mine() -> Int:',
  '  const two = 1 + 1',
  '  await time.delay(1h)',
  '  two',
  'live async fn main() -> Int:',
  '  await runtime.once("m") hands(mine)',
);

/** Awaits the library before and after a loop of more steps than a small record keeps. */
const loops = program(
  ...imports,
  'live async fn main() -> Int:',
  '  const one = await noted(0)',
  '  let sum = 0',
  '  for each in 0..50:',
  '    sum = sum + each',
  '  const two = await noted(one)',
  '  sum + two',
);

const libraryShown: PathsShown = { shown: ['/lib', '/pkg'], hidden: [] };

async function ran(source: string, stepsKept?: number) {
  const made = buildOf(source, [], linkedKit({ slow }));
  if (made.kind !== 'built') {
    throw new Error(`The program did not build: ${JSON.stringify(made.diagnostics)}`);
  }
  const session = testing(made, stepsKept === undefined ? {} : { stepsKept });
  await session.startMain();
  const viewed = await session.ended();
  /** The timeline as a page that asked for `paths` draws it, `selection` selected. */
  return async (paths: PathsShown, selection?: RanBy) => {
    const { stretches } = await session.done({ kind: 'places', after: -1, paths });
    const places: PlacesHeld = new Map(stretches.map((stretch) => [stretch.moment, stretch]));
    const looked: Viewed = { ...viewed, selection };
    const { tracks, layout, now } = timelineOf(looked, places, { hideReturned: false, paths });
    const hiddenStops = layout.places.filter(({ place: { moment, step } }) => {
      const site = viewed.moments[moment]?.site;
      return step === undefined && site !== undefined && !isPathShown(paths, site.module);
    });
    return {
      rows: tracks.map(({ node }) => node.key),
      columns: now,
      streams: layout.stretches.map(({ stream }) => stream),
      /** The columns that began no line shown, by what the session says of each. */
      idle: layout.stretches.filter(
        (stretch) => places.get(momentsOf(stretch)[0]?.moment ?? -1)?.ran === false,
      ).length,
      hiddenStops: hiddenStops.length,
      piecesOf: (key: string) => tracks.find(({ node }) => node.key === key)?.ran ?? [],
    };
  };
}

describe('the timeline, by the paths shown', () => {
  it('draws everything where every path is shown', async () => {
    const drawn = await (await ran(awaitsContexts))(everyPathShown);
    expect(drawn.rows).toEqual(['start:main', 'context:theirs', 'context:ours']);
    expect(drawn.streams).toContain('context:theirs');
  });

  it('gives a context of a hidden path no row and no column, and closes up what is left', async () => {
    const drawn = await ran(awaitsContexts);
    const all = await drawn(libraryShown);
    const own = await drawn(ownCodeShown);
    expect(own.rows).toEqual(['start:main', 'context:ours']);
    expect(own.streams).not.toContain('context:theirs');
    const theirs = all.streams.filter((stream) => stream === 'context:theirs').length;
    expect(theirs).toBeGreaterThan(1);
    expect(own.columns).toBe(all.columns - theirs);
  });

  it('runs the line of what awaited a hidden context on over the wait, and breaks it at one shown', async () => {
    const drawn = await ran(awaitsContexts);
    // Shown, each context awaited breaks the line: its work is on its own track.
    expect((await drawn(libraryShown)).piecesOf('start:main')).toHaveLength(3);
    const main = (await drawn(ownCodeShown)).piecesOf('start:main');
    // One piece from its beginning to its await of its own context, though two hours went by.
    expect(main).toEqual([{ from: 0, to: 1 }, expect.anything()]);
  });

  it('gives the waits inside a hidden function a line called no column, on the caller’s own row', async () => {
    const drawn = await ran(callsIn);
    const all = await drawn(libraryShown);
    const own = await drawn(ownCodeShown);
    // Shown: the stretch up to each of the three waits, and the one that returns.
    expect(all.streams).toEqual(['start:main', 'start:main', 'start:main', 'start:main']);
    // Hidden: the stretch that called it, and the one that came back to the program's own line.
    expect(own.streams).toEqual(['start:main', 'start:main']);
    expect([own.idle, own.hiddenStops]).toEqual([0, 0]);
    // One line through where it waited on the hidden code, three hours gone by.
    expect(own.piecesOf('start:main')).toEqual([{ from: 0, to: 1 }]);
  });

  it('does the same on the row of a context of the program’s own', async () => {
    const drawn = await ran(contextCallsIn);
    expect((await drawn(libraryShown)).piecesOf('context:k')).toHaveLength(4);
    const own = await drawn(ownCodeShown);
    expect(own.streams.filter((stream) => stream === 'context:k')).toHaveLength(2);
    expect(own.piecesOf('context:k')).toEqual([{ from: 1, to: 2 }]);
    expect(own.hiddenStops).toBe(0);
  });

  it('gives a job of a hidden path no lane, the line of the context that awaited it going on', async () => {
    const drawn = await ran(delegates);
    const all = await drawn(libraryShown);
    expect(all.rows).toEqual(['start:main', 'context:k', 'lane:k:0']);
    expect(all.piecesOf('context:k')).toHaveLength(2);
    const own = await drawn(ownCodeShown);
    expect(own.rows).toEqual(['start:main', 'context:k']);
    expect(own.piecesOf('context:k')).toEqual([{ from: 1, to: 2 }]);
    expect(own.idle).toBe(0);
  });

  it('draws a job of a path shown under a context of a hidden one, which is kept for it', async () => {
    const own = await (await ran(relays))(ownCodeShown);
    expect(own.rows).toEqual(['start:main', 'context:hid', 'lane:hid:0']);
  });

  it('gives a job of a hidden function a lane for the lines shown it ran, and columns for those alone', async () => {
    const drawn = await ran(handsOver);
    const jobs = (streams: readonly string[]) => streams.filter((each) => each.startsWith('job:'));
    const all = await drawn(libraryShown);
    // Shown: up to its first wait, on through the function handed to it to its second, and its end.
    expect(jobs(all.streams)).toHaveLength(3);
    const own = await drawn(ownCodeShown);
    expect(own.rows).toEqual(['start:main', 'context:k', 'lane:k:0']);
    // Hidden: the stretch that ran the function handed over, and the one that ended the job.
    expect(jobs(own.streams)).toHaveLength(2);
    // Its end alone is a place in the library: how a row ended is never hidden.
    expect(own.hiddenStops).toBe(1);
  });

  it('draws the same whatever steps the record dropped since', async () => {
    const whole = await (await ran(loops))(ownCodeShown);
    const dropped = await (await ran(loops, 5))(ownCodeShown);
    // Each of its own lines before a wait in the library, and its return.
    expect(whole.streams).toEqual(['start:main', 'start:main', 'start:main']);
    expect(dropped.streams).toEqual(whole.streams);
  });

  it('draws the same of a lane whichever of its jobs is selected: one shown brings no hidden one', async () => {
    const drawn = await ran(handsOverSecond);
    const own = await drawn(ownCodeShown);
    const jobs = own.streams.filter((each) => each.startsWith('job:'));
    // The job that ran the function handed over, and no stretch of the one that ran the library alone.
    const [shown = ''] = jobs;
    expect(new Set(jobs)).toEqual(new Set([shown]));
    for (const selection of [ranOf(shown), { context: 'k' }, ranOf('start:main')]) {
      // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
      const selected = await drawn(ownCodeShown, selection);
      expect([selected.rows, selected.streams, selected.columns]).toEqual([
        own.rows,
        own.streams,
        own.columns,
      ]);
    }
  });

  it('draws the same with a shown job selected as with nothing: its hidden context brings none of its waits', async () => {
    const drawn = await ran(delegatedByLibrary);
    const own = await drawn(ownCodeShown);
    const [job = ''] = own.streams.filter((each) => each.startsWith('job:'));
    expect(job).not.toBe('');
    expect(own.hiddenStops).toBe(0);
    const selected = await drawn(ownCodeShown, ranOf(job));
    expect([selected.rows, selected.streams, selected.columns, selected.hiddenStops]).toEqual([
      own.rows,
      own.streams,
      own.columns,
      0,
    ]);
  });

  it('draws what is selected whatever its path, all of it', async () => {
    const drawn = await ran(awaitsContexts);
    const all = await drawn(libraryShown);
    const selected = await drawn(ownCodeShown, { context: 'theirs' });
    expect(selected.rows).toContain('context:theirs');
    const of = (streams: readonly string[]) => streams.filter((each) => each === 'context:theirs');
    expect(of(selected.streams)).toEqual(of(all.streams));
  });
});
