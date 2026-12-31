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

/**
 * Where in a run something happened, as its session tells it: enough to order it against any
 * place a page looks at (page/held/run-there.ts), a line as well as a moment.
 *
 * - `before`: it happened before the moment so numbered, after every one below: how many moments
 *   had happened as the session heard of it. The order among every stream.
 * - `ran`: the stream whose code did it, where one is known to have, and the last step of its
 *   record then: the order within that stream, a line's. None for what no stream's code did (an
 *   answer let through, a stand-in's own doing) or a stream with no record.
 *
 * Two orders, since neither says the other: a stream's moments are told as it stops, so `before`
 * is the same for all a stretch did, and a step says nothing of another stream.
 */
export interface Where {
  readonly before: number;
  readonly ran?: { readonly stream: string; readonly step: number };
}
