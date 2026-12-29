/**
 * The clock a runner gives the runtime: it reads the time its session last said and never moves
 * by itself, and a wait on it never settles, so a timer fires only when the session fires it (a
 * paced run's `fire`, runtime/host/entries/paced-run.ts).
 *
 * Not `ManualClock` (runtime/clock.ts): that one jumps to whatever it is waited until, which
 * would let the runtime pass a timer nobody let through.
 */

import type { Clock } from '../../runtime/clock.ts';

/** A clock its holder alone moves. */
export interface HeldClock extends Clock {
  /** Moves the clock to `at`. */
  readonly set: (at: bigint) => void;
}

/** A held clock reading `start`. */
export function heldClock(start = 0n): HeldClock {
  let now = start;
  return {
    now: () => now,
    until: () => new Promise<void>(() => undefined),
    set: (at) => {
      now = at;
    },
  };
}
