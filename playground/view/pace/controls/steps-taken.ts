/**
 * The steps forward a page took, which Step back undoes (docs/arch/playground.md, Stepping): the
 * place each began at, kept while the page still stands where the step came to.
 *
 * - **Step back is the step forward undone,** whichever it was: over an `await` that returned
 *   an hour later, into a context another line made, out of a callee. No rule of the record
 *   says where a step came from (two ways lead to one place), so the page keeps it: the
 *   session's own step back (the line before, in the frame stood in) is for a place nobody
 *   stepped to, one clicked, dragged to or played to.
 * - **Kept only while it is true:** the last step counts where the page stands where it came
 *   to, in the run it was taken in, nothing told of the run since where that was the present.
 *   Anywhere else the person went by themselves, and every step before is forgotten with it.
 * - Rejected: a step back of the session that inverts its step over. Over and into come to the
 *   same place from two, so one of them would not come back to where it began.
 */

import {
  barePlace,
  isSamePlace,
  type Place,
  type RanBy,
  type Viewed,
} from '@istalang/ista/playground';

/** Where a page stands: the run, the place looked at or none at the present, and how much was told of the run. */
export interface Stood {
  readonly run: number;
  readonly place: Place | undefined;
  readonly told: number;
}

/** A step forward a page took. */
export interface StepTaken {
  /** Where it began: the place the page looked at (at the present, where the one stepped stood), and the context it was taken in. */
  readonly began: { readonly place: Place; readonly of: RanBy };
  /** Where the page stood by its answer. */
  readonly came: Stood;
}

/** As many as anyone steps back through; the oldest is dropped past it. */
const KEPT = 1000;

/** Where `viewed`'s page stands; none with no run. */
export function stoodNow({
  run,
  position,
  moments,
}: Pick<Viewed, 'run' | 'position' | 'moments'>): Stood | undefined {
  return (
    run && {
      run: run.run,
      place: position && barePlace(position),
      told: moments.length,
    }
  );
}

/** Whether a page at `now` stands where `came` says: the same place, or the same present. */
function isStoodAt(now: Stood, came: Stood): boolean {
  if (now.run !== came.run) {
    return false;
  }
  if (now.place === undefined || came.place === undefined) {
    return now.place === came.place && now.told === came.told;
  }
  return isSamePlace(now.place, came.place);
}

/** `taken` with `step` the last of them; a step that left the page where it began is none. */
export function stepTaken(taken: readonly StepTaken[], step: StepTaken): readonly StepTaken[] {
  const { began, came } = step;
  const stayed = came.place !== undefined && isSamePlace(came.place, began.place);
  return stayed ? taken : [...taken, step].slice(-KEPT);
}

/** The step Step back undoes from `now`: the last of `taken`, where the page stands where it came to. */
export function stepUndone(
  taken: readonly StepTaken[],
  now: Stood | undefined,
): StepTaken | undefined {
  const last = taken.at(-1);
  return last !== undefined && now !== undefined && isStoodAt(now, last.came) ? last : undefined;
}
