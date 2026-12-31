/**
 * What is read off the waits streams stand on (docs/arch/playground.md, The run), each rule once,
 * for the session as it tells and a page as it shows alike.
 *
 * - **The wait a stream stands on** is the first naming a frame, else the first: where its line
 *   and its stack are read, of the several a `select` awaits.
 * - **The timers that wait** are those some start or context awaits, each run's earliest: one its
 *   code holds and awaits no more (a `select`'s that lost) is none, and letting it through would
 *   be a step spent on nothing. Read off the standing waits, so the pace, the Clock at the present
 *   and the Clock looking back count the same ones.
 */

import type { Awaited } from '../protocol/awaited.ts';
import type { RanBy, TimerNamed } from '../protocol/ran-by.ts';

/** The wait a stream that stands on `waits` stands on (the banner); none where it waits on nothing. */
export const waitStoodOn = <Wait extends { readonly frame?: number }>(
  waits: readonly Wait[],
): Wait | undefined => waits.find((wait) => wait.frame !== undefined) ?? waits[0];

/** A start or a context with what it awaits. */
export interface Awaiting {
  readonly of: RanBy;
  readonly waits: readonly Awaited[];
}

/** The timers that wait among `streams` (the banner), in firing order. */
export function timersWaiting(streams: Iterable<Awaiting>): readonly TimerNamed[] {
  return [...streams]
    .flatMap(({ of, waits }) => {
      const due = waits.flatMap((wait) => (wait.kind === 'timer' ? [wait.until] : []));
      return due.length === 0 ? [] : [{ of, at: Math.min(...due) }];
    })
    .sort((first, second) => first.at - second.at);
}
