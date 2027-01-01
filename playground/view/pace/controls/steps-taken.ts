/**
 * The steps forward a page took, which Step back undoes (docs/arch/playground.md, Stepping): the
 * place each began at, kept while the page still stands where its steps left it.
 *
 * - **Step back is the step forward undone,** whichever it was: over an `await` that returned
 *   an hour later, into a context another line made, out of a callee. No rule of the record
 *   says where a step came from (two ways lead to one place), so the page keeps it: the
 *   session's own step back (where a step over comes from) is for a place nobody stepped to,
 *   one clicked, dragged to or played to.
 * - **Kept only while it is true:** the steps count where the page stands where the last of them
 *   left it, a step forward or a step back, in the run they were taken in, the context it
 *   selected still selected (every step is of the one selected, a step back as the others),
 *   nothing told of the run since where that was the present. Anywhere else the person went by themselves, and
 *   every step before is forgotten: the next step forward begins anew.
 * - **Where the page was left is kept apart from where each step began:** a step from the
 *   present runs the program on, so undone it stands at the place the present then was, a place
 *   looked at now. The step before it is undone from there all the same.
 * - Rejected: a step back of the session that inverts its step over. Over and into come to the
 *   same place from two, so one of them would not come back to where it began.
 */

import {
  barePlace,
  isSamePlace,
  type Place,
  type RanBy,
  sameRan,
  type Viewed,
} from '@istalang/ista/playground';

/** Where a page stands: the run, the place looked at or none at the present, the context selected, and how much was told of the run. */
export interface Stood {
  readonly run: number;
  readonly place: Place | undefined;
  readonly selected: RanBy | undefined;
  readonly told: number;
}

/** Where a step forward began: the place the page looked at (at the present, where the one stepped stood), and the context it was taken in. */
export interface StepBegun {
  readonly place: Place;
  readonly of: RanBy;
}

/** The steps forward a page took, the last last, and where the last of them or of their undoing left it. */
export interface StepsTaken {
  readonly begun: readonly StepBegun[];
  readonly left: Stood | undefined;
}

export const noSteps: StepsTaken = { begun: [], left: undefined };

/** As many as anyone steps back through; the oldest is dropped past it. */
const KEPT = 1000;

/** Where `viewed`'s page stands; none with no run. */
export function stoodNow({
  run,
  position,
  selection,
  moments,
}: Pick<Viewed, 'run' | 'position' | 'selection' | 'moments'>): Stood | undefined {
  return (
    run && {
      run: run.run,
      place: position && barePlace(position),
      selected: selection,
      told: moments.length,
    }
  );
}

const isSameSelected = (one: RanBy | undefined, other: RanBy | undefined): boolean =>
  one === undefined || other === undefined ? one === other : sameRan(one, other);

/** Whether a page at `now` stands where `left` says: the same place, or the same present, the same context selected. */
function isStoodAt(now: Stood | undefined, left: Stood | undefined): boolean {
  if (now === undefined || left === undefined || now.run !== left.run) {
    return false;
  }
  if (!isSameSelected(now.selected, left.selected)) {
    return false;
  }
  if (now.place === undefined || left.place === undefined) {
    return now.place === left.place && now.told === left.told;
  }
  return isSamePlace(now.place, left.place);
}

/**
 * `taken` with a step more, begun at `begun` where the page stood `before` and leaving it at
 * `came`; one that left the page where it stood is none, and one begun where no step left the
 * page is the first.
 */
export function stepTaken(
  taken: StepsTaken,
  { before, came }: { readonly before: Stood; readonly came: Stood },
  begun: StepBegun,
): StepsTaken {
  if (isStoodAt(before, came)) {
    return taken;
  }
  const kept = isStoodAt(before, taken.left) ? taken.begun : [];
  return { begun: [...kept, begun].slice(-KEPT), left: came };
}

/** Where the step that Step back undoes from `now` began: the last of `taken`, where the page stands where they left it. */
export const stepUndone = (taken: StepsTaken, now: Stood | undefined): StepBegun | undefined =>
  isStoodAt(now, taken.left) ? taken.begun.at(-1) : undefined;

/** `taken` with its last step undone, the page left at `now`. */
export const lastUndone = (taken: StepsTaken, now: Stood | undefined): StepsTaken => ({
  begun: taken.begun.slice(0, -1),
  left: now,
});
