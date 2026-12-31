/**
 * How a session watches its runner where it really runs: the machine's time and its timers. One
 * home for every shell (`ista dev`'s process, a page's worker), so a test drives a session through
 * the seam they give and nothing else (runner-link.ts, `Watching`).
 */

import type { Watching } from './runner-link.ts';

/** The machine's time, and its timers. */
export const realTime: Watching = {
  every: (milliseconds, tick) => {
    const ticking = setInterval(tick, milliseconds);
    return () => clearInterval(ticking);
  },
  realNow: () => Date.now(),
};
