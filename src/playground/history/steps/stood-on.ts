/**
 * The stand stood on once a stream's record had run so far (stands.ts says what a stand is), for
 * a place that is a step of its own and no moment.
 *
 * - **The last stand begun is stood on; where a call ended, the stand that made it,** the call
 *   out of the way: a step out of a function lands there.
 * - **Each is read off the whole record** (`standsOf` and `callsIn`, both kept per record), never
 *   off a copy cut at the step asked: the places of a run are asked one after another, by a step
 *   back of every place before it, and a cut per place read the record anew each time.
 */

import { lastIndexAtMost } from '../../../foundation/structures/collections/sorted.ts';
import type { Site } from '../../../runtime/observer/sites.ts';
import { callsIn } from './calls-told.ts';
import { atItsWords } from './spots.ts';
import { type Stand, type StepOutline, standsOf, stepOf } from './stands.ts';

/**
 * The site the place at the last of `steps` says (`standStoodOn`): its stand's, at where its
 * words begin (spots.ts `standingAt`), as a frame's is. A statement's step keeps its own place
 * beside its words, which is no line to say of a place.
 */
export function siteStoodOn(steps: readonly StepOutline[]): Site | undefined {
  return atItsWords(standStoodOn(steps)?.site);
}

/**
 * The stand stood on once `steps` had run up to the step `after`, a step of its own and no
 * moment: the last begun by then; or, where a call ended there, the stand that call returned
 * to (`standReturnedTo`). Read of the whole record, so asking it of many steps reads nothing anew.
 */
export function standStoodAt(steps: readonly StepOutline[], after: number): Stand | undefined {
  const at = lastIndexAtMost(steps, stepOf, after);
  const last = steps[at];
  if (last === undefined) {
    return undefined;
  }
  const stands = standsOf(steps);
  return last.kind === 'statement' || last.kind === 'call'
    ? stands[lastIndexAtMost(stands, stepOf, after)]
    : standReturnedTo(steps, at);
}

/** The stand stood on at the last of `steps` (`standStoodAt`). */
export const standStoodOn = (steps: readonly StepOutline[]): Stand | undefined =>
  standStoodAt(steps, Number.POSITIVE_INFINITY);

/**
 * The stand the call that ended at `steps[at]` returned to: the last its nearest caller with one
 * had begun by then. Read of the whole record, whose calls and stands are read once
 * (calls-told.ts, `standsOf`), so asking it of many steps reads nothing anew.
 */
export function standReturnedTo(steps: readonly StepOutline[], at: number): Stand | undefined {
  const ended = steps[at];
  if (ended === undefined) {
    return undefined;
  }
  const stands = standsOf(steps);
  const calls = callsIn(steps);
  const before = lastIndexAtMost(stands, stepOf, ended.step);
  /** The last stand `frame` had begun by then. */
  const begunBy = (frame: number): Stand | undefined => {
    for (let index = before; index >= 0; index -= 1) {
      if (stands[index]?.frame === frame) {
        return stands[index];
      }
    }
    return undefined;
  };
  for (const caller of calls.callersOf(ended.frame)) {
    // One that ended before waits for nothing, so its stand is none to stand on (stepping.ts).
    const stand = calls.endOf(caller) > ended.step ? begunBy(caller) : undefined;
    if (stand !== undefined) {
      return stand;
    }
  }
  return undefined;
}
