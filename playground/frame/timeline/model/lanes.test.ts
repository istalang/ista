/**
 * The lanes jobs are given (lanes.ts): a lane is one function's, none shared by two alive at once,
 * and a function has no more than its jobs ever alive at once.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { lanesOf, type Span } from './lanes.ts';

const columns = 40;

interface Job extends Span {
  readonly runs: string;
}

/** Jobs of a few functions over a run's columns, some still alive. */
const jobs = fc.array(
  fc
    .tuple(fc.nat(columns), fc.nat(columns), fc.boolean(), fc.constantFrom('test', 'deploy', 'ask'))
    .map(
      ([from, length, isAlive, called]): Job => ({
        from,
        to: isAlive ? Number.POSITIVE_INFINITY : from + length,
        runs: called,
      }),
    ),
  { maxLength: 30 },
);

const runs = ({ runs: called }: Job): string => called;

/** How many of `all` are alive at once, at most. */
const mostAlive = (all: readonly Span[]): number =>
  Math.max(
    0,
    ...all.map(({ from }) => all.filter((each) => each.from <= from && from <= each.to).length),
  );

const byWhen = (first: Job, second: Job): number =>
  first.from - second.from || first.to - second.to || first.runs.localeCompare(second.runs);

describe('the lanes of jobs', () => {
  it('hold every job once, each lane one function, no two of it alive at once, in the order they began', () => {
    fc.assert(
      fc.property(jobs, (all) => {
        const lanes = lanesOf(all, runs);
        expect(lanes.flat().toSorted(byWhen)).toEqual(all.toSorted(byWhen));
        for (const lane of lanes) {
          expect(new Set(lane.map(runs)).size).toBe(1);
          lane.forEach((job, at) => {
            const before = lane[at - 1];
            expect(before === undefined || before.to < job.from).toBe(true);
          });
        }
      }),
    );
  });

  it('are, of one function, never more than its jobs alive at once', () => {
    fc.assert(
      fc.property(jobs, (all) => {
        const lanes = lanesOf(all, runs);
        for (const called of new Set(all.map(runs))) {
          const its = all.filter((job) => job.runs === called);
          expect(lanes.filter(([first]) => first?.runs === called).length).toBe(mostAlive(its));
        }
      }),
    );
  });

  it('give a job that begins after another of its function ended the lane it left, never another function its lane', () => {
    const [first, second] = [
      { from: 0, to: 2, runs: 'test' },
      { from: 3, to: 5, runs: 'test' },
    ];
    expect(lanesOf([second, first], runs)).toEqual([[first, second]]);
    expect(lanesOf([first, { from: 2, to: 4, runs: 'test' }], runs)).toHaveLength(2);
    const other = { from: 3, to: 5, runs: 'deploy' };
    expect(lanesOf([first, other], runs)).toEqual([[first], [other]]);
  });

  it("keeps a function's lanes together, the functions in the order each first began", () => {
    const all = [
      { from: 0, to: 9, runs: 'test' },
      { from: 1, to: 3, runs: 'deploy' },
      { from: 2, to: 9, runs: 'test' },
    ];
    expect(lanesOf(all, runs).map(([first]) => first?.runs)).toEqual(['test', 'test', 'deploy']);
  });
});
