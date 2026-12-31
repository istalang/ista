/**
 * The line a live function draws on its track, over real runs: broken where it really waited, for
 * the clock, for a person or for a context, whose work is on that context's track, a job's
 * stretches among it. A context's bar keeps a piece a stretch: between two of them it is saved,
 * and rests. The line going on over awaits that took no time is the shop's to show
 * (examples/orm/page/shop-jobs.slow.test.ts): its `main` awaits a database's answers.
 */

import { contextOf, stretchesOf, type Viewed } from '@istalang/ista/playground';
import { buildOf, closedAfterEach, program } from '@istalang/ista/playground/testing/run';
import { afterEach, describe, expect, it } from 'vitest';
import { type Track, timelineOf } from './timeline-model.ts';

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

/** A stream of an attempt of the job the context "b" asks by. */
const ofAsking = /^job:0:\d+:b$/u;

const covers = (track: Track | undefined, column: number) =>
  track?.ran.some(({ from, to }) => column >= from && column <= to) === true;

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
    const { tracks } = timelineOf(viewed, new Map(), false);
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

  it("draws a job's stretches on its context's row, no column of them the start's", async () => {
    const viewed = await ranToItsEnd();
    const { tracks } = timelineOf(viewed, new Map(), false);
    const stretches = stretchesOf(viewed.moments);
    const columns = stretches.flatMap(({ stream }, column) =>
      stream.startsWith('job:') ? [column] : [],
    );
    expect(columns.length).toBeGreaterThan(0);
    const asking = tracks.find(({ node }) => contextOf(node.ran) === 'four');
    const main = tracks.find(({ node }) => node.isStart);
    expect(columns.map((column) => covers(asking, column))).toEqual(columns.map(() => true));
    expect(columns.map((column) => covers(main, column))).toEqual(columns.map(() => false));
    // Its stops are marks of that row.
    expect(columns.every((column) => asking?.marks.some((mark) => mark.column === column))).toBe(
      true,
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
    const { tracks } = timelineOf(viewed, new Map(), false);
    const stretches = stretchesOf(viewed.moments);
    /** The rows covering each column of the jobs of the context `name`. */
    const rowsOf = (name: string) =>
      stretches.flatMap(({ stream }, column) =>
        stream.startsWith('job:') && stream.endsWith(`:${name}`)
          ? [tracks.filter((track) => covers(track, column)).map(({ node }) => contextOf(node.ran))]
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
    const b = tracks.find(({ node }) => contextOf(node.ran) === 'b');
    const pieces = again.map((column) =>
      b?.ran.findIndex(({ from, to }) => column >= from && column <= to),
    );
    expect(new Set(pieces).size).toBe(2);
    expect(pieces).not.toContain(-1);
  });

  it("draws the job of a context started by hand on that context's row, the only one there is", async () => {
    const session = testing(buildOf(source));
    await session.done({ kind: 'start', function: '/pkg/main.asking()', arguments: '[]' });
    await session.leftToPerson(1);
    await session.done({ kind: 'answer', call: 1, outcome: { kind: 'value', json: '4' } });
    const viewed = await session.ended();
    const { tracks } = timelineOf(viewed, new Map(), false);
    const columns = stretchesOf(viewed.moments).flatMap(({ stream }, column) =>
      stream.startsWith('job:') ? [column] : [],
    );
    expect(columns.length).toBeGreaterThan(0);
    expect(tracks).toHaveLength(1);
    expect(columns.filter((column) => !covers(tracks[0], column))).toEqual([]);
  });

  it("leaves a context's pieces a stretch each", async () => {
    const viewed = await ranToItsEnd();
    const { tracks } = timelineOf(viewed, new Map(), false);
    const slow = tracks.find(({ node }) => contextOf(node.ran) === 'three');
    expect(slow?.ran).toHaveLength(2);
    expect(slow?.ran.every(({ from, to }) => from === to)).toBe(true);
  });
});
