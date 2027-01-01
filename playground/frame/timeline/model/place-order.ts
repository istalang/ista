/**
 * Where a place comes among those of a run: the column of its stretch, and its rank among that
 * stretch's places. One order for what the model lays out (columns.ts) and for where the keys
 * lead from (../seek.ts), so a key never skips a place that is drawn.
 */

import { momentsOf, type Place, type Stretch, stretchOf } from '@istalang/ista/playground';

/** Where `place` comes in `stretch`: before every step where it set it going, after each where it stopped it. */
export function rankOf({ going }: Stretch, { moment, step }: Place): number {
  const isGoing = going.some((each) => each.moment === moment);
  return step ?? (isGoing ? -1 : Number.POSITIVE_INFINITY);
}

/** The column of `moment` among those of `stretches`. */
export const columnOf = (stretches: readonly Stretch[], moment: number): number => {
  const own = stretchOf(stretches, moment);
  return own === undefined
    ? stretches.findLastIndex((each) => (momentsOf(each)[0]?.moment ?? 0) <= moment)
    : stretches.indexOf(own);
};
