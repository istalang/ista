/**
 * What is read off the waits streams stand on (docs/arch/playground.md, The run), each rule once,
 * for the session as it tells and a page as it shows alike.
 *
 * - **The wait a stream stands on** is the first naming a frame, else the first: where its line
 *   and its stack are read, of the several a `select` awaits.
 * - **The timers that wait** are those some start or context awaits, each by its own name, two of
 *   one instant being two: one its code holds and awaits no more (a `select`'s that lost) is
 *   none, and letting it through would be a step spent on nothing. Read off the standing waits,
 *   so the pace and a timer's mark, at the present and looking back, count the same ones.
 */

import type { Awaited, TimerWaiting } from '../protocol/awaited.ts';
import type { RanBy } from '../protocol/ran-by.ts';

/** The wait a stream that stands on `waits` stands on (the banner); none where it waits on nothing. */
export const waitStoodOn = <Wait extends { readonly frame?: number }>(
  waits: readonly Wait[],
): Wait | undefined => waits.find((wait) => wait.frame !== undefined) ?? waits[0];

/** A start or a context with what it awaits. */
export interface Awaiting<Wait extends Awaited = Awaited> {
  readonly of: RanBy;
  readonly waits: readonly Wait[];
}

/** The timers that wait among `streams` (the banner), in firing order, each with the wait it was read off. */
export function timersWaiting<Wait extends Awaited>(
  streams: Iterable<Awaiting<Wait>>,
): readonly (TimerWaiting & { readonly wait: Wait })[] {
  return [...streams]
    .flatMap(({ of, waits }) =>
      waits.flatMap((wait) =>
        wait.kind === 'timer' ? [{ of, timer: wait.timer, at: wait.until, wait }] : [],
      ),
    )
    .sort((first, second) => first.at - second.at);
}
