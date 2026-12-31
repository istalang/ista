/**
 * A place in what a run did (docs/arch/playground.md, The record), with its one constructor, its
 * equality and its order: a command names one, a page stands at one, a breakpoint stops at one.
 *
 * - **A step is before its moment:** the steps a stop owns are looked at before the stop itself
 *   (history/stretches.ts), so the order of places is the moments' order, whatever stream each is of,
 *   and inside one moment its steps', the moment itself last.
 * - **No key of `step` where it has none:** a place is sent, and compared as it was sent.
 */

/** A place in what a run did: a moment, or a step its moment owns, before it. */
export interface Place {
  readonly moment: number;
  readonly step?: number;
}

/** The place at `moment`: the step `step` it owns, or itself. */
export const placeAt = (moment: number, step?: number): Place =>
  step === undefined ? { moment } : { moment, step };

/** `place` alone, as a command names one: whatever else holds it (a position's run) left out. */
export const barePlace = ({ moment, step }: Place): Place => placeAt(moment, step);

/** Whether `one` and `other` are one place. */
export const isSamePlace = (one: Place, other: Place): boolean =>
  one.moment === other.moment && one.step === other.step;

/** Whether `one` comes before `other` in the run. */
export const isPlaceBefore = (one: Place, other: Place): boolean =>
  one.moment === other.moment
    ? one.step !== undefined && (other.step === undefined || one.step < other.step)
    : one.moment < other.moment;
