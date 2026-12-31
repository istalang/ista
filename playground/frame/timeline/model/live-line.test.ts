/**
 * The line a live function draws on its track, over real runs: broken where it really waited, for
 * the clock, for a person or for a context, whose work is on that context's track. A job a
 * context delegated has a lane under it, one line from its beginning to its end. A context's bar
 * keeps a piece a stretch: between two of them it is saved, and rests. The line going on over awaits that took no time is the shop's to show
 * (examples/orm/page/shop-jobs.slow.test.ts): its `main` awaits a database's answers.
 */

import { contextOf, stretchesOf, type Viewed } from '@istalang/ista/playground';
import { buildOf, closedAfterEach, program } from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import type { Track } from './rows.ts';
import { allShown } from './rows-shown.ts';
import { timelineOf } from './timeline-model.ts';

const testing = closedAfterEach(afterEach);

/** Awaits four contexts: two that end at once, one that waits an hour, one that asks a person. */
const source = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'extern live async fn ask() -> Int',
  'ista async fn quick(count: Int) -> Int:',
  '  count',
  'ista async fn slow() -> Int:',
  '  await time.delay(1h)',
  '  1',
  'ista async fn asking() -> Int:',
  '  await runtime.delegate ask()',
  'live async fn main() -> Int:',
  '  const one = await runtime.once("one") quick(1)',
  '  const two = await runtime.once("two") quick(2)',
  '  const three = await runtime.once("three") slow()',
  '  const four = await runtime.once("four") asking()',
  '  const five = await runtime.once("five") quick(5)',
  '  one + two + three + four + five',
);

/** Two contexts, each asking a person through a job, both served by `main`. */
const twoAsking = program(
  "from '/std/runtime' import * as runtime",
  'extern live async fn ask() -> Int',
  'ista async fn asking() -> Int:',
  '  await runtime.delegate ask()',
  'live async fn main() -> Int:',
  '  const a = runtime.once("a") asking()',
  '  const b = runtime.once("b") asking()',
  '  await a + await b',
);

/** A context that delegates two jobs before it awaits either. */
const bothAtOnce = program(
  "from '/std/runtime' import * as runtime",
  'extern live async fn ask() -> Int',
  'ista async fn asking() -> Int:',
  '  const first = runtime.delegate ask()',
  '  const second = runtime.delegate ask()',
  '  await first + await second',
  'live async fn main() -> Int:',
  '  await runtime.once("k") asking()',
);

/** A context that delegates a function of the program's own, given a region, which waits. */
const delegatingOwn = program(
  "from '/std/runtime' import * as runtime",
  "from '/std/time' import * as time",
  'live async fn tested(region: String) -> Int:',
  '  await time.delay(1h)',
  '  1',
  'ista async fn rollout() -> Int:',
  '  await runtime.delegate tested("europe")',
  'live async fn main() -> Int:',
  '  await runtime.once("k") rollout()',
);

/** A context that delegates one function, then another once the first is over. */
const oneThenAnother = program(
  "from '/std/runtime' import * as runtime",
  'extern live async fn ask() -> Int',
  'live async fn noted(n: Int) -> Int:',
  '  n + 1',
  'ista async fn order() -> Int:',
  '  const one = await runtime.delegate noted(1)',
  '  one + await runtime.delegate ask()',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);

/** A stream of an attempt of the job the context "b" asks by. */
const ofAsking = /^job:0:\d+:b$/u;

const covers = (track: Track | undefined, column: number) =>
  track?.ran.some(({ from, to }) => column >= from && column <= to) === true;

/** The row of the context `name`, and the lanes of its jobs. */
const rowOf = (tracks: readonly Track[], name: string) =>
  tracks.find(({ node }) => 'context' in node.ran && node.ran.context === name);
const lanesOf = (tracks: readonly Track[], name: string) =>
  tracks.filter(({ node }) => node.key.startsWith(`lane:${name}:`));

async function ranToItsEnd(): Promise<Viewed> {
  const session = testing(buildOf(source));
  await session.startMain();
  const { calls } = await session.until('the person to be asked', (viewed) =>
    [...viewed.calls.values()].some(({ state, toAnswer }) => state === 'open' && toAnswer),
  );
  const call = [...calls.keys()].at(-1) ?? 0;
  await session.done({ kind: 'answer', call, outcome: { kind: 'value', json: '4' } });
  return session.ended();
}

describe('the line of a live function', () => {
  it("breaks at every await of a context, whose work is on that context's track whatever the clock did", async () => {
    const viewed = await ranToItsEnd();
    const { tracks } = timelineOf(viewed, new Map(), allShown);
    const main = tracks.find(({ node }) => node.isStart);
    /** What each piece of the line covers: how many stops of `main`. */
    const stops = (track: Track | undefined) =>
      track?.ran.map(
        ({ from, to }) => track.marks.filter(({ column }) => column >= from && column <= to).length,
      );
    // Awaited one, two, three, four and five, each a context; then returned.
    expect(stops(main)).toEqual([1, 1, 1, 1, 1, 1]);
    // Its pieces are in order, and none runs into the next.
    const ends = main?.ran.flatMap(({ from, to }) => [from, to]) ?? [];
    expect(ends).toEqual(ends.toSorted((one, other) => one - other));
  });

  it('draws a job in a lane under its context, one line from its beginning to its end', async () => {
    const viewed = await ranToItsEnd();
    const { tracks } = timelineOf(viewed, new Map(), allShown);
    const stretches = stretchesOf(viewed.moments);
    const columns = stretches.flatMap(({ stream }, column) =>
      stream.startsWith('job:') ? [column] : [],
    );
    expect(columns.length).toBeGreaterThan(1);
    const asking = rowOf(tracks, 'four');
    const [lane, ...others] = lanesOf(tracks, 'four');
    expect(others).toEqual([]);
    // Under its context, in the live look, named by what was delegated.
    expect(lane?.node).toMatchObject({ words: 'ask()', isLive: true, isStart: false });
    expect(lane?.node.depth).toBe((asking?.node.depth ?? 0) + 1);
    expect(tracks.indexOf(lane as Track)).toBe(tracks.indexOf(asking as Track) + 1);
    // One line over all it ran, its stops marks on it; no column of it the context's or the start's.
    expect(lane?.ran).toEqual([{ from: columns[0], to: columns.at(-1) }]);
    expect(columns.every((column) => lane?.marks.some((mark) => mark.column === column))).toBe(
      true,
    );
    const main = tracks.find(({ node }) => node.isStart);
    expect(columns.filter((column) => covers(asking, column) || covers(main, column))).toEqual([]);
    expect(asking?.marks.filter(({ column }) => columns.includes(column))).toEqual([]);
  });

  it('names a lane by the function its job runs, where it was delegated beside it', async () => {
    const session = testing(buildOf(delegatingOwn));
    await session.startMain();
    const viewed = await session.ended();
    const [lane] = lanesOf(timelineOf(viewed, new Map(), allShown).tracks, 'k');
    expect(lane?.node.words).toBe('tested("europe")');
    expect(lane?.node.delegatedAt).toBe('main.ista:7');
  });

  it('gives each function a lane of its own, though its job began after the other ended', async () => {
    const session = testing(buildOf(oneThenAnother));
    await session.startMain();
    await session.leftToPerson(1);
    await session.done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '1' } });
    const { tracks } = timelineOf(await session.ended(), new Map(), allShown);
    expect(lanesOf(tracks, 'k').map(({ node }) => node.words)).toEqual(['noted(1)', 'ask()']);
  });

  it('gives two jobs of one context alive at once a lane each', async () => {
    const session = testing(buildOf(bothAtOnce));
    await session.startMain();
    const viewed = await session.until(
      'both jobs to await their answers',
      ({ moments }) =>
        moments.filter(({ stream, what }) => stream.startsWith('job:') && what.kind === 'awaited')
          .length === 2,
    );
    const { tracks, now } = timelineOf(viewed, new Map(), allShown);
    const lanes = lanesOf(tracks, 'k');
    expect(lanes.map(({ node }) => node.words)).toEqual(['ask()', 'ask()']);
    // Each still lives: its line goes on to the present.
    expect(lanes.map(({ lived }) => lived)).toEqual(
      lanes.map(({ ran }) => [{ from: ran[0]?.from, to: now }]),
    );
  });

  it("keeps two contexts' jobs apart, each on its own row, a job run again two stretches of it", async () => {
    const session = testing(buildOf(twoAsking));
    await session.startMain();
    await session.leftToPerson(2);
    const answer = (call: number) =>
      session.done({ kind: 'answer', call, outcome: { kind: 'value', json: '1' } });
    await answer(1);
    // `main` goes on at the first answer, and the other's job, let go with it, is run again.
    await session.leftToPerson(3);
    await answer(3);
    const viewed = await session.ended();
    const { tracks } = timelineOf(viewed, new Map(), allShown);
    const stretches = stretchesOf(viewed.moments);
    /** The rows a stop of the jobs of the context `name` is a mark of, by column. */
    const rowsOf = (name: string) =>
      stretches.flatMap(({ stream }, column) =>
        stream.startsWith('job:') && stream.endsWith(`:${name}`)
          ? [
              tracks
                .filter(({ marks }) => marks.some((mark) => mark.column === column))
                .map(({ node }) => contextOf(node.ran)),
            ]
          : [],
      );
    for (const name of ['a', 'b']) {
      expect(rowsOf(name).length).toBeGreaterThan(0);
      expect(rowsOf(name)).toEqual(rowsOf(name).map(() => [name]));
    }
    expect(new Set([...viewed.jobs.values()].map(({ by }) => by))).toEqual(new Set(['main']));
    // The job run again is two stretches of its row, a piece each, never one.
    const attempts = new Set(
      stretches.flatMap(({ stream }) => (ofAsking.test(stream) ? [stream] : [])),
    );
    expect(attempts.size).toBe(2);
    const again = [...attempts].map((stream) =>
      stretches.findIndex((stretch) => stretch.stream === stream),
    );
    // The second attempt began after the first was let go: it takes the lane the first left.
    const [b, ...others] = lanesOf(tracks, 'b');
    expect(others).toEqual([]);
    const pieces = again.map((column) =>
      b?.ran.findIndex(({ from, to }) => column >= from && column <= to),
    );
    expect(new Set(pieces).size).toBe(2);
    expect(pieces).not.toContain(-1);
  });

  it("draws the job of a context started by hand in a lane under that context's row", async () => {
    const session = testing(buildOf(source));
    await session.done({ kind: 'start', function: '/pkg/main.asking()', arguments: '[]' });
    await session.leftToPerson(1);
    await session.done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '4' } });
    const viewed = await session.ended();
    const { tracks } = timelineOf(viewed, new Map(), allShown);
    const columns = stretchesOf(viewed.moments).flatMap(({ stream }, column) =>
      stream.startsWith('job:') ? [column] : [],
    );
    expect(columns.length).toBeGreaterThan(0);
    expect(tracks.map(({ node }) => node.key.split(':')[0])).toEqual(['context', 'lane']);
    expect(columns.filter((column) => !covers(tracks[1], column))).toEqual([]);
  });

  it("leaves a context's pieces a stretch each", async () => {
    const viewed = await ranToItsEnd();
    const { tracks } = timelineOf(viewed, new Map(), allShown);
    const slow = tracks.find(({ node }) => contextOf(node.ran) === 'three');
    expect(slow?.ran).toHaveLength(2);
    expect(slow?.ran.every(({ from, to }) => from === to)).toBe(true);
  });
});
