/**
 * The statement record of one start or context, as the page holds it: where it begins and ends,
 * and from where it holds every step of the person's (docs/arch/playground.md, The record).
 */

import { type EventOf, type RanBy, streamOf, type Viewed } from '@istalang/ista/playground';

/** The record of what `ran` did, where the session keeps one. */
export function recordOf(
  viewed: Pick<Viewed, 'records'>,
  ran: RanBy,
): EventOf<'record'> | undefined {
  return viewed.records.get(streamOf(ran));
}

/** What is said while a place's stack is still asked of the record. */
export const READING = 'Reading the record';

/** What is said of a place no record has reached. */
export const NO_RECORD = 'Nothing is recorded of it yet';

/** What is said where steps looked for are gone from a record. */
export const STEPS_GONE = 'Earlier steps are no longer kept';

/**
 * Whether the step `step` of `record` was dropped where it is not held: a step keeps its number,
 * so one the record passed was told, and only one above its last is still to be recorded.
 */
export const wasTold = (record: EventOf<'record'> | undefined, step: number): boolean =>
  record !== undefined && step <= record.last;
