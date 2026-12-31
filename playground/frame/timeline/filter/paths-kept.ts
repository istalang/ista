/**
 * The paths a person asked to see, as the page holds them: kept by the browser across a reload,
 * as the timeline's scale is (layout/kept-state.ts), since which libraries one follows is a way
 * of working, not a thing of one visit.
 *
 * One value while the choice is one: what is kept is read back at every render until first set,
 * and whoever asks the session by it (view/pace/places-asked.ts) asks again when it changes.
 */

import { isPathsShown, ownCodeShown, type PathsShown } from '@istalang/ista/playground';
import { useMemo } from 'react';
import { useKept } from '../../layout/kept-state.ts';

/** Where the browser keeps the paths shown (frame/layout/kept-state.ts). */
export const pathsShownKey = 'ista-playground-paths-shown';

function read(written: string): PathsShown {
  const kept: unknown = JSON.parse(written);
  return isPathsShown(kept) ? kept : ownCodeShown;
}

/** The paths shown, and how the choice is changed: to what follows from the one held. */
export function usePathsKept(): readonly [
  PathsShown,
  (next: (held: PathsShown) => PathsShown) => void,
] {
  const [kept, setKept] = useKept(pathsShownKey, isPathsShown, ownCodeShown);
  const written = JSON.stringify(kept);
  return [useMemo(() => read(written), [written]), setKept];
}
