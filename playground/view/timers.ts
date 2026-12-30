/**
 * The timers waiting (docs/arch/playground.md, Pacing): each run's earliest, in firing order,
 * with the wait it is of, which says when it was set and where. The one reading of them, for the
 * Clock panel, its tab's count and the timeline's marks.
 */

import {
  type EventOf,
  type RanBy,
  sameRan,
  type TimerNamed,
  type Viewed,
  type WaitShown,
} from '@istalang/ista/playground';
import { standingOf } from '../kit/words/names.ts';

/** A timer as the session tells it (held when due and paused, where it was made), with the wait on it. */
export type TimerDue = EventOf<'timer'>['timers'][number] & {
  readonly wait: WaitShown | undefined;
};

const waitsFor = ({ kind, until }: WaitShown, timer: TimerNamed): boolean =>
  kind === 'timer' && until === timer.at;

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
