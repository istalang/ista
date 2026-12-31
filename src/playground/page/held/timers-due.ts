/**
 * The timers that wait as a page shows them, for the clock's menu, the timeline and the debugger alike:
 * read off what the starts, the contexts and their jobs await (history/waits-stood.ts), at the present as at a
 * place gone by, and never told, since a page holds the waits and the clock already.
 */

import { timersWaiting } from '../../history/waits-stood.ts';
import type { WaitShown } from '../../protocol/awaited.ts';
import type { TimerWaiting } from '../../protocol/ran-by.ts';
import type { RunThere } from './run-there.ts';

/**
 * How a timer stands: `ahead` of the clock, `due` once the clock reached it (held then while
 * paused, else about to go off), or `missed`: the run is over, so it never goes off, due by then
 * or not.
 */
export type TimerStands = 'ahead' | 'due' | 'missed';

/** A timer that waits, with the wait on it, which says when it was set and where. */
export interface TimerDue extends TimerWaiting {
  readonly stands: TimerStands;
  readonly wait: WaitShown;
}

/**
 * How a timer due at `at` stands by `clock`; `over` where the run was over there, asked of every
 * reader, since a run gone by is not over while the one now is.
 */
export function timerStands(at: number, clock: number | undefined, over: boolean): TimerStands {
  if (over) {
    return 'missed';
  }
  return clock !== undefined && at <= clock ? 'due' : 'ahead';
}

/** Every timer that waits in a run as it stands or stood, in firing order; `over` as `timerStands` has it. */
export function timersOf(
  { starts, contexts, jobs, clock }: Pick<RunThere, 'starts' | 'contexts' | 'jobs' | 'clock'>,
  over: boolean,
): readonly TimerDue[] {
  return timersWaiting([
    ...[...starts].map(([name, { waits }]) => ({ of: { start: name }, waits })),
    ...[...contexts].map(([name, { waits }]) => ({ of: { context: name }, waits })),
    ...[...jobs.values()].map((job) => ({ of: { job }, waits: job.waits })),
  ]).map((timer) => ({ ...timer, stands: timerStands(timer.at, clock, over) }));
}
