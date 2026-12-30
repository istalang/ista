/**
 * The timers waiting (docs/work/playground/design.md §2.3): each run's earliest, in firing order,
 * with the wait it is of, which says when it was set and where. The one reading of them, for the
 * Clock panel, its tab's count and the timeline's marks.
 */

import {
  type RanBy,
  sameRan,
  type TimerNamed,
  type Viewed,
  type WaitShown,
} from '@istalang/ista/playground';
import { standingOf } from '../kit/words/names.ts';

export interface TimerDue extends TimerNamed {
  /** Due already, and held: paused, nothing passes until a step. */
  readonly due: boolean;
  readonly wait: WaitShown | undefined;
}

/** Whether `wait`, of what `timer` is of, is the wait for it: two runs may wait for one instant. */
const waitsFor = ({ kind, until }: WaitShown, timer: TimerNamed): boolean =>
  kind === 'timer' && until === timer.at;

/** How a timer due while nothing passes is said, wherever one is listed. */
export const DUE_HELD = 'Due, held';

/** Every timer waiting, in firing order. */
export function timersOf(viewed: Viewed): readonly TimerDue[] {
  return viewed.timers.map((timer) => ({
    ...timer,
    wait: standingOf(timer.of, viewed)?.waits.find((wait) => waitsFor(wait, timer)),
  }));
}

/** The timer the wait `wait` of `ran` is for; undefined where it is not its run's earliest. */
export function timerOf(viewed: Viewed, ran: RanBy, wait: WaitShown): TimerDue | undefined {
  return timersOf(viewed).find((timer) => sameRan(timer.of, ran) && waitsFor(wait, timer));
}
