/**
 * A wait, or what one is on, as told: its timer's due time a number of milliseconds, the
 * runtime's being a bigint no page's transport carries (docs/work/playground/contracts.md §2).
 *
 * One function for the two places a wait's time leaves the runtime's shape: the runner, telling
 * where a run waits, and the session, reading what a recorded future is of
 * (session/record/shown-values.ts), the statement record crossing as the run told it. Rejected:
 * the runner converting the record too, as the rule says of everything else. A recorded future
 * carries its cause wherever a value holds one (runtime/run/compiled/recording/shown.ts), so that
 * is a walk of every value of every event, in the run's hot path, and a second type of every
 * event, for a time a page reads of one future on a screen.
 */

import type { Wait, WaitCause } from '../../runtime/run/executions/waits.ts';

/** `Waiting` with a timer's due time in milliseconds. */
export type TimeTold<Waiting> = Waiting extends { readonly kind: 'timer' }
  ? Omit<Waiting, 'until'> & { readonly until: number }
  : Waiting;

/** What a wait is on, as told. */
export type CauseTold = TimeTold<WaitCause>;

/** `waiting` as told. */
export function timeTold<Waiting extends Wait | WaitCause>(waiting: Waiting): TimeTold<Waiting>;
export function timeTold(waiting: Wait | WaitCause): TimeTold<Wait | WaitCause> {
  return waiting.kind === 'timer' ? { ...waiting, until: Number(waiting.until) } : waiting;
}
