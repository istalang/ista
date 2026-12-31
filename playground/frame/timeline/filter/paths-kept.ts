/**
 * The paths a person asked to see, as the page holds them: kept by the browser across a reload,
 * as the timeline's scale is (layout/kept-state.ts), since which libraries one follows is a way
 * of working, not a thing of one visit. The frame reads it and gives it to all under it
 * (view/history/paths-shown.ts); the filter alone sets it.
 */

import { isPathsShown, ownCodeShown, type PathsShown } from '@istalang/ista/playground';
import { useKept } from '../../layout/kept-state.ts';

/** Where the browser keeps the paths shown (frame/layout/kept-state.ts). */
export const pathsShownKey = 'ista-playground-paths-shown';

/** The paths shown, and how the choice is changed: to what follows from the one held. */
export const usePathsKept = (): readonly [
  PathsShown,
  (next: (held: PathsShown) => PathsShown) => void,
] => useKept(pathsShownKey, isPathsShown, ownCodeShown);
