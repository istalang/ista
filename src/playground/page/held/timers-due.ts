/**
 * The timers that wait as a page shows them, for the Clock, the timeline and the debugger alike:
 * read off what the starts and the contexts await (history/waits-stood.ts), at the present as at a
 * place gone by, and never told, since a page holds the waits and the clock already.
 */

import { timersWaiting } from '../../history/waits-stood.ts';
import type { WaitShown } from '../../protocol/awaited.ts';
import type { TimerWaiting } from '../../protocol/ran-by.ts';
import type { RunThere } from './run-there.ts';

/** A timer that waits, with the wait on it, which says when it was set and where. */
export interface TimerDue extends TimerWaiting {
  /** Whether the clock reached it: held then while paused, else about to go off. */
  readonly due: boolean;
  readonly wait: WaitShown;
}

/** Every timer that waits in `there`, a run as it stands or stood, in firing order. */
export function timersOf({
  starts,
  contexts,
  clock,
}: Pick<RunThere, 'starts' | 'contexts' | 'clock'>): readonly TimerDue[] {
  return timersWaiting([
    ...[...starts].map(([name, { waits }]) => ({ of: { start: name }, waits })),
    ...[...contexts].map(([name, { waits }]) => ({ of: { context: name }, waits })),
  ]).map((timer) => ({ ...timer, due: clock !== undefined && timer.at <= clock }));
}
