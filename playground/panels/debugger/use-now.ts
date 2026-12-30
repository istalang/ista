/**
 * The real time, for what a page says in time passed since ("Running for 6 seconds"): read again
 * each second while `ticking`, so what stands still costs no timer.
 *
 * The program's own clock is the session's (`viewed.clock`), never this: this is the person's.
 */

import { useEffect, useState } from 'react';
import { second } from '../../kit/words/times.ts';

/** The time now, kept to the second while `ticking`. */
export function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) {
      return;
    }
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), second);
    return () => clearInterval(tick);
  }, [ticking]);
  return now;
}
