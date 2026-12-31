/**
 * Where something stood as another place was looked at: what is selected is read as it was then,
 * whoever ran the place, by the debugger and by the timeline's steps alike.
 */

import {
  lastMomentOf,
  type Place,
  type RanBy,
  sameRan,
  streamOf,
  type Viewed,
} from '@istalang/ista/playground';
import type { Looked } from './position.ts';

/**
 * Where `ran` stood as `looked` was: the place looked at where it is its own, else its last moment
 * by then. `began` says whether it had begun at all; no place where it stood at no step yet.
 */
export function stoodThen(
  now: Pick<Viewed, 'moments'>,
  looked: Looked,
  ran: RanBy,
): { readonly began: boolean; readonly place: Place | undefined } {
  if (sameRan(ran, looked.ran)) {
    return { began: true, place: looked.step === undefined ? undefined : looked.place };
  }
  const last = lastMomentOf(now.moments, streamOf(ran), looked.moment.moment);
  return {
    began: last !== undefined,
    place: last?.step === undefined ? undefined : { moment: last.moment },
  };
}
