/**
 * How the timeline lies, in pixels from the left of its tracks: a column for each stretch of the
 * run and for each thing to come, and in a column every place of its stretch. **One rule for what
 * is drawn and what is dragged** (seek.ts): the line stands at a place where a drag finds it.
 *
 * - **The places of a column lie evenly,** the last at the column's mark. By their steps they would
 *   lie on top of each other: a library runs thousands between two lines of the person's.
 * - **The newest place lies at the present,** where the line stands at it, whatever column its
 *   stretch began in.
 * - **A column is as wide as its places need,** `apart` for each, from the least that holds its time
 *   to `widest`: a stretch of more places than that has pixels (a library's loop, stepped into)
 *   gives a drag no more than one a pixel, and the arrow keys reach the rest.
 */

import type { Place } from '@istalang/ista/playground';

/** Between two places of a column. */
const apart = 10;
/** From a column's left to its mark: at least, and at most. */
const narrowest = 42;
const widest = 640;
/** After a column's mark, before the next begins. */
const gap = 42;
/** Before the first column and after the last. */
const edge = 12;

export interface Column {
  readonly left: number;
  /** Where its mark stands. */
  readonly mark: number;
}

/** A place among its stretch's: the steps between what set it going and what stopped it, by their number. */
export interface PlaceRanked {
  readonly place: Place;
  readonly rank: number;
}

/** A place where it is drawn, and the column it is in. */
export interface PlaceDrawn extends PlaceRanked {
  readonly column: number;
  readonly left: number;
}

export interface Layout {
  readonly columns: readonly Column[];
  /** Every place there is to look at, from the left. */
  readonly places: readonly PlaceDrawn[];
  /** Where what is to come begins: the present. */
  readonly present: number;
  /** Of it all, from its left to its right end. */
  readonly width: number;
}

/** The columns of a run: a past one by its places, then `coming` of what is to come; `newest` its last moment. */
export function laidOut(
  past: readonly (readonly PlaceRanked[])[],
  coming: number,
  newest: number,
): Layout {
  const columns: Column[] = [];
  let left = edge;
  for (const places of [...past, ...Array.from({ length: coming }, () => [])]) {
    const mark = left + Math.min(widest, Math.max(narrowest, (places.length - 1) * apart));
    columns.push({ left, mark });
    left = mark + gap;
  }
  const present = columns[past.length]?.left ?? left;
  const isNewest = ({ place: { moment, step } }: PlaceRanked) =>
    moment === newest && step === undefined;
  const drawn = past.flatMap((places, column) => {
    const { left: first, mark } = columns[column] ?? { left: edge, mark: edge };
    const between = (mark - first) / Math.max(1, places.length - 1);
    // Counted from the mark, so the last is on it whatever a division leaves.
    return places.map((place, at) =>
      isNewest(place)
        ? { ...place, column: past.length, left: present }
        : { ...place, column, left: mark - (places.length - 1 - at) * between },
    );
  });
  return {
    columns,
    places: [...drawn.filter((each) => !isNewest(each)), ...drawn.filter((each) => isNewest(each))],
    present,
    width: left + edge,
  };
}

/** The place of `layout` drawn nearest to `left`; none with no place. */
export function placeNear({ places }: Layout, left: number): PlaceDrawn | undefined {
  const after = places.findIndex((each) => each.left >= left);
  const [before, next] =
    after < 0 ? [places.at(-1), undefined] : [places[after - 1], places[after]];
  if (before === undefined || next === undefined) {
    return before ?? next;
  }
  return left - before.left <= next.left - left ? before : next;
}
