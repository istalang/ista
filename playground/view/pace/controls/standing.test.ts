/** Whether a place a step came to is how its context stands now (stepping.ts `isStanding`), a job's last place among them. */

import type { Viewed } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { isStanding } from './stepping.ts';

/** A context that delegated a job, which ended, and went on by itself. */
const streams = ['context:k', 'job:0:0:k', 'context:k'];
const moments = streams.map((stream, moment) => ({
  moment,
  stream,
})) as unknown as Viewed['moments'];
const viewed = (position: number | undefined, job = 'returned') =>
  ({
    moments,
    position: position === undefined ? undefined : { run: 0, moment: position },
    run: { life: 'live' },
    jobs: new Map([['job:0:0:k', { state: job }]]),
  }) as unknown as Viewed;

describe('a place a step came to', () => {
  it("is no present where it is a job's last and its context went on since", () => {
    expect(isStanding(viewed(2), { moment: 1 })).toBe(false);
    expect(isStanding(viewed(undefined), { moment: 1 })).toBe(false);
  });

  it('is the present where it is the last of a job that waits still, its context waiting for it since', () => {
    expect(isStanding(viewed(undefined, 'awaiting'), { moment: 1 })).toBe(true);
    expect(isStanding(viewed(2, 'awaiting'), { moment: 1 })).toBe(true);
    // Looked at from before it, it is a place ahead: a step never skips to the present.
    expect(isStanding(viewed(0, 'awaiting'), { moment: 1 })).toBe(false);
  });

  it("is the present where it is the last of its context's track, come to from after it or from the present", () => {
    expect(isStanding(viewed(undefined), { moment: 2 })).toBe(true);
    expect(
      isStanding({ ...viewed(2), position: { run: 0, moment: 2, step: 4 } }, { moment: 2 }),
    ).toBe(false);
  });
});
