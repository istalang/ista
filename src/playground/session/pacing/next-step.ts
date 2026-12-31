/**
 * What one step lets through (docs/arch/playground.md, Pacing): the held answers first, in the
 * order given, then the earliest instant a timer waits for, which is every timer of that run due
 * by then together (apart, a `select` could decide as no real run would).
 */

import type { TimerWaiting } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';

export type Next = EventOf<'next'>['step'];

/** What one step would let through, of the answers `held` and the `timers` that wait, each in order. */
export function nextStep(held: readonly number[], timers: readonly TimerWaiting[]): Next {
  const [call] = held;
  if (call !== undefined) {
    return { kind: 'answer', call };
  }
  const [timer] = timers;
  return timer === undefined ? undefined : { kind: 'timer', timer: { of: timer.of, at: timer.at } };
}

/** Whether `next` passes with the clock at `now`, moved nowhere: an answer, or a timer due. */
export const passesAt = (next: NonNullable<Next>, now: number): boolean =>
  next.kind === 'answer' || next.timer.at <= now;
