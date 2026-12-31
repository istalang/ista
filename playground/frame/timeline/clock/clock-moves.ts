/**
 * What the clock's menu moves the clock by or to (docs/arch/playground.md, Pacing): each a
 * `clock` command, the session's one way of moving it by hand, so the menu decides nothing of how
 * a move goes.
 *
 * - **Next due is the first timer still ahead,** in firing order (`timersOf`): a move to that
 *   timer, no command of its own. One already due is held, and let through by a step.
 * - **A time typed is refused here** where it is no time or lies before the clock, said beside
 *   the field; whatever else refuses a move is the session's to say.
 */

import { type CommandOf, type TimerDue, timersOf, type Viewed } from '@istalang/ista/playground';
import { durations, TIME_TYPED, timeTyped } from '../../../kit/words/times.ts';
import { type BaseSession, tell } from '../../../view/base-session.ts';
import { isEnded } from '../../../view/run.ts';

export type Move = CommandOf<'clock'>['move'];

const week = 7;

/** The spans the menu moves the clock forward by, as it names them. */
export const jumps: readonly (readonly [title: string, move: Move])[] = [
  ['+1 hour', { by: durations.hours }],
  ['+1 day', { by: durations.days }],
  ['+1 week', { by: week * durations.days }],
];

/**
 * Moves the clock of the present, wherever the page looks: a move is done now, so the page looks
 * at the present again. What refuses it is said where the page says what a press did.
 */
export function moveClock(session: BaseSession, move: Move): void {
  session.look(undefined);
  tell(session, { kind: 'clock', move });
}

/** The timer the clock would be moved to next: the first still ahead of it. */
export const nextDue = (viewed: Viewed): TimerDue | undefined =>
  timersOf(viewed, isEnded(viewed)).find(({ stands }) => stands === 'ahead');

/** The move to the time `typed`, or why it is none, at the clock's `now`. */
export function moveTyped(
  typed: string,
  now: number,
): { readonly move: Move } | { readonly problem: string } {
  const to = timeTyped(typed);
  if (to === undefined) {
    return { problem: `Like ${TIME_TYPED.example}` };
  }
  return to < now
    ? { problem: 'That is before the current time. Time only moves forward.' }
    : { move: { to } };
}
