/**
 * The line a live function draws on its track, over real runs: one line across the awaits that
 * took no time, broken where it really waited, for the clock or for a person. A context's bar keeps
 * a piece a stretch: between two of them it is saved, and rests.
 */

import type { Viewed } from '@istalang/ista/playground';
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
  it('goes on over awaits that took no time, and breaks where it waited for time or a person', async () => {
    const viewed = await ranToItsEnd();
    const { tracks } = timelineOf(viewed, new Map(), false);
    const main = tracks.find(({ node }) => node.isStart);
    /** What each piece of the line covers: how many stops of `main`. */
    const stops = (track: Track | undefined) =>
      track?.ran.map(
        ({ from, to }) => track.marks.filter(({ column }) => column >= from && column <= to).length,
      );
    // Awaited one, two and three; awaited four, and made its context's call; awaited five, and returned.
    expect(stops(main)).toEqual([3, 2, 2]);
    // Its pieces are in order, and none runs into the next.
    const ends = main?.ran.flatMap(({ from, to }) => [from, to]) ?? [];
    expect(ends).toEqual(ends.toSorted((one, other) => one - other));
  });

  it("leaves a context's pieces a stretch each", async () => {
    const viewed = await ranToItsEnd();
    const { tracks } = timelineOf(viewed, new Map(), false);
    const slow = tracks.find(({ node }) => 'context' in node.ran && node.ran.context === 'three');
    expect(slow?.ran).toHaveLength(2);
    expect(slow?.ran.every(({ from, to }) => from === to)).toBe(true);
  });
});
