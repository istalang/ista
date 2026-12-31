/** The lanes jobs are given (lanes.ts): none shared by two alive at once, and no more than are ever alive at once. */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { lanesOf, type Span } from './lanes.ts';

const columns = 40;

/** Jobs over a run's columns, some still alive. */
const spans = fc.array(
  fc.tuple(fc.nat(columns), fc.nat(columns), fc.boolean()).map(
    ([from, length, isAlive]): Span => ({
      from,
      to: isAlive ? Number.POSITIVE_INFINITY : from + length,
    }),
  ),
  { maxLength: 30 },
);

/** How many of `all` are alive at once, at most. */
const mostAlive = (all: readonly Span[]): number =>
  Math.max(
    0,
    ...all.map(({ from }) => all.filter((each) => each.from <= from && from <= each.to).length),
  );

const byWhen = (first: Span, second: Span): number =>
  first.from - second.from || first.to - second.to;

describe('the lanes of jobs', () => {
  it('hold every job once, no two of a lane alive at once, each lane in the order they began', () => {
    fc.assert(
      fc.property(spans, (all) => {
        const lanes = lanesOf(all);
        expect(lanes.flat().toSorted(byWhen)).toEqual(all.toSorted(byWhen));
        for (const lane of lanes) {
          lane.forEach((span, at) => {
            const before = lane[at - 1];
            expect(before === undefined || before.to < span.from).toBe(true);
          });
        }
      }),
    );
  });

  it('are never more than the most jobs alive at once', () => {
    fc.assert(
      fc.property(spans, (all) => {
        expect(lanesOf(all).length).toBe(mostAlive(all));
      }),
    );
  });

  it('give a job that begins after another ended the lane it left', () => {
    const [first, second] = [
      { from: 0, to: 2 },
      { from: 3, to: 5 },
    ];
    expect(lanesOf([second, first])).toEqual([[first, second]]);
    expect(lanesOf([first, { from: 2, to: 4 }])).toHaveLength(2);
  });
});
