/**
 * The timers waiting (docs/arch/playground.md, Pacing): every one something awaits, in firing
 * order, with the wait it is of, by its own name, which says when it was set and where. The one reading of them, for the
 * Clock panel, its tab's count and the timeline's marks.
 */

import {
  type EventOf,
  type RanBy,
  sameRan,
  type TimerWaiting,
  type Viewed,
  type WaitShown,
} from '@istalang/ista/playground';
import { standingOf } from '../kit/words/names.ts';

/** A timer as the session tells it (held when due and paused, where it was made), with the wait on it. */
export type TimerDue = EventOf<'timer'>['timers'][number] & {
  readonly wait: WaitShown | undefined;
};

const waitsFor = (wait: WaitShown, timer: TimerWaiting): boolean =>
  wait.kind === 'timer' && wait.timer === timer.timer;

/** Every timer waiting, in firing order. */
export function timersOf(viewed: Viewed): readonly TimerDue[] {
  return viewed.timers.map((timer) => ({
    ...timer,
    wait: standingOf(timer.of, viewed)?.waits.find((wait) => waitsFor(wait, timer)),
  }));
}

/** The timer the wait `wait` of `ran` is for; undefined where it waits for no timer. */
export function timerOf(viewed: Viewed, ran: RanBy, wait: WaitShown): TimerDue | undefined {
  return timersOf(viewed).find((timer) => sameRan(timer.of, ran) && waitsFor(wait, timer));
}
