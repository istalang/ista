/**
 * The timers waiting (docs/work/playground/design.md §2.3): each run's earliest, in firing order,
 * with the wait it is of, which says when it was set and where. The one reading of them, for the
 * Clock panel, its tab's count and the timeline's marks.
 */

import type { EventOf, TimerNamed, Viewed, WaitShown } from '@istalang/ista/playground';

export interface TimerDue extends TimerNamed {
  /** Due already, and held: paused, nothing passes until a step. */
  readonly due: boolean;
  readonly wait: WaitShown | undefined;
}

function standingOf(
  { of }: TimerNamed,
  { starts, contexts }: Viewed,
): EventOf<'start' | 'context'> | undefined {
  return 'start' in of ? starts.get(of.start) : contexts.get(of.context);
}

/** Every timer waiting, in firing order. */
export function timersOf(viewed: Viewed): readonly TimerDue[] {
  return viewed.timers.map((timer) => ({
    ...timer,
    wait: standingOf(timer, viewed)?.waits.find(
      ({ kind, until }) => kind === 'timer' && until === timer.at,
    ),
  }));
}
