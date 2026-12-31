/**
 * The timeline's line moved by hand (docs/arch/playground.md, Stepping): dragged by its handle,
 * put where the ruler of times is pressed, or moved by the keys a slider takes. It looks at what
 * already ran and runs nothing.
 *
 * - **It snaps to the place drawn nearest** (model/columns.ts), every place a step can stand on
 *   being one. Its right end is the newest.
 * - **The keys go a place at a time,** but past where a stretch stopped in a path not shown
 *   (the session's `PathsShown`): a drag comes to every mark there is, going along the run never
 *   leads into code the person asked not to see.
 */

import {
  isPathShown,
  isSamePlace,
  momentsOf,
  type PathsShown,
  type Place,
  type Stretch,
  stretchOf,
  type Viewed,
} from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';
import { lookBack, newestPlace } from '../../view/history/position.ts';
import { type Layout, type PlaceDrawn, placeNear, type StretchesLaid } from './model/columns.ts';

/** Where a key of a slider moves the line. */
export type SeekKey = 'before' | 'after' | 'farBefore' | 'farAfter' | 'first' | 'newest';

/** How many places a key that goes far goes. */
const far = 10;

/** What moves the line by hand. */
export interface Seek {
  /** To the place drawn nearest to `left`, pixels from the left of the tracks. */
  readonly to: (left: number) => void;
  readonly by: (key: SeekKey) => void;
}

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

/** The places the keys go over: every one but where a stretch stopped in a path `paths` hides and is not at present. */
const passed = (now: Viewed, { places }: Layout, paths: PathsShown): readonly PlaceDrawn[] =>
  places.filter(({ place: { moment, step } }) => {
    const site = now.moments[moment]?.site;
    return (
      step !== undefined ||
      moment === now.moments.length - 1 ||
      site === undefined ||
      isPathShown(paths, site.module)
    );
  });

/** The place `key` leads to from the place the page of `now` looks at; none where it leads nowhere. */
export function placeBy(
  now: Viewed,
  layout: StretchesLaid,
  key: SeekKey,
  paths: PathsShown,
): Place | undefined {
  const places = passed(now, layout, paths);
  if (key === 'first') {
    return places[0]?.place;
  }
  if (key === 'newest') {
    return newestPlace(now);
  }
  const { position } = now;
  const { stretches } = layout;
  const stretch = position && stretchOf(stretches, position.moment);
  // The present is past every column.
  const column = position === undefined ? stretches.length : columnOf(stretches, position.moment);
  const rank =
    stretch === undefined || position === undefined
      ? Number.POSITIVE_INFINITY
      : rankOf(stretch, position);
  const isBefore = (each: PlaceDrawn) =>
    each.column < column || (each.column === column && each.rank < rank);
  const isAfter = (each: PlaceDrawn) =>
    each.column > column || (each.column === column && each.rank > rank);
  if (key === 'before' || key === 'farBefore') {
    const before = places.filter(isBefore);
    return (before.at(key === 'before' ? -1 : -far) ?? before[0])?.place;
  }
  const after = places.filter(isAfter);
  return (after[key === 'after' ? 0 : far - 1] ?? after.at(-1))?.place;
}

/** What moves the line of `session`'s page over the places of `layout`. */
export function seekOver(session: BaseSession, layout: StretchesLaid, paths: PathsShown): Seek {
  const { now } = session;
  const look = (place: Place | undefined) => {
    const { run, position } = now;
    const stood = position ?? newestPlace(now);
    // The present is the newest place: there already, a program that plays goes on.
    if (place !== undefined && run !== undefined && !(stood && isSamePlace(place, stood))) {
      lookBack(session, { ...place, run: run.run });
    }
  };
  return {
    to: (left) => look(placeNear(layout, left)?.place),
    by: (key) => look(placeBy(now, layout, key, paths)),
  };
}
