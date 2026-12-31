/**
 * How the timeline lies, in pixels from the left of its tracks: a column for each stretch of the
 * run and for each thing to come, and in a column every place of its stretch. **One rule for what
 * is drawn and what is dragged** (../seek.ts): the line stands at a place where a drag finds it.
 *
 * - **The places of a column lie evenly,** the last at the column's mark. By their steps they would
 *   lie on top of each other: a library runs thousands between two lines of the person's.
 * - **The present is always a place, the newest and the last,** whether or not its stretch has
 *   stopped anywhere yet: a drag to the right end comes back to it.
 * - **A column is as wide as its places need,** `apart` for each, from the least that holds its time
 *   to `widest`: a stretch of more places than that has pixels (a library's loop, stepped into)
 *   gives a drag no more than one a pixel, and the arrow keys reach the rest.
 * - **The scale is the page's** (scale.ts, the timeline's slider): every column and the gap after
 *   it as many times wider or narrower, the width they have by themselves its middle.
 */

import type { Place, Stretch } from '@istalang/ista/playground';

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

/** A layout with the stretch each past column is of, in their order. */
export interface StretchesLaid extends Layout {
  readonly stretches: readonly Stretch[];
}

/** How wide a column's time is written on the ruler. */
export const labelWidth = 84;

/** A column's time as the ruler writes it: from `left`, `labelWidth` wide. */
export interface LabelPlaced {
  readonly column: number;
  readonly left: number;
}

/**
 * The columns whose time the ruler writes, of `columns`: each centred on its mark, no further
 * left than the ruler begins, and only where it clears the one written before it. So a scale that
 * narrows the columns writes fewer times, never one over another; at their own width every one.
 */
export function labelsPlaced(columns: readonly Column[]): readonly LabelPlaced[] {
  const placed: LabelPlaced[] = [];
  for (const [column, { mark }] of columns.entries()) {
    const left = Math.max(0, mark - labelWidth / 2);
    const before = placed.at(-1);
    if (before === undefined || left >= before.left + labelWidth) {
      placed.push({ column, left });
    }
  }
  return placed;
}

/**
 * The columns of a run: a past one by its places, then `coming` of what is to come; `newest` its
 * last moment, and `scale` how wide they are, of 1.
 */
export function laidOut(
  past: readonly (readonly PlaceRanked[])[],
  coming: number,
  newest: number,
  scale = 1,
): Layout {
  const columns: Column[] = [];
  let left = edge;
  for (const places of [...past, ...Array.from({ length: coming }, () => [])]) {
    const wide = Math.min(widest, Math.max(narrowest, (places.length - 1) * apart));
    const mark = left + wide * scale;
    columns.push({ left, mark });
    left = mark + gap * scale;
  }
  const present = columns[past.length]?.left ?? left;
  const drawn = past.flatMap((places, column) => {
    const { left: first, mark } = columns[column] ?? { left: edge, mark: edge };
    const between = (mark - first) / Math.max(1, places.length - 1);
    // Counted from the mark, so the last is on it whatever a division leaves. The newest is the present's.
    return places.flatMap((each, at) =>
      each.place.moment === newest && each.place.step === undefined
        ? []
        : [{ ...each, column, left: mark - (places.length - 1 - at) * between }],
    );
  });
  const now = {
    place: { moment: newest },
    rank: Number.POSITIVE_INFINITY,
    column: past.length,
    left: present,
  };
  return { columns, places: newest < 0 ? drawn : [...drawn, now], present, width: left + edge };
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
