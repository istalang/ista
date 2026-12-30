/**
 * The statement record of one start or context, as the page holds it: where it begins and ends,
 * and whether its oldest steps were dropped (docs/arch/playground.md, The record).
 */

import { type EventOf, type RanBy, streamOf, type Viewed } from '@istalang/ista/playground';

/** The record of what `ran` did, where the session keeps one. */
export function recordOf(
  viewed: Pick<Viewed, 'records'>,
  ran: RanBy,
): EventOf<'record'> | undefined {
  return viewed.records.get(streamOf(ran));
}
