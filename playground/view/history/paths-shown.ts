/**
 * The paths the person asked to see (`PathsShown`, the session's protocol), for whatever of the
 * page asks the session by them: a step, the places of what ran, a stack whose step out goes by
 * them. The frame holds the choice, kept across a reload, and gives it here; a panel drawn alone
 * has the choice a page begins with.
 */

import { ownCodeShown, type PathsShown } from '@istalang/ista/playground';
import { createContext, useContext } from 'react';

export const PathsShownContext = createContext<PathsShown>(ownCodeShown);

/** The paths shown where this is drawn. */
export const usePathsShown = (): PathsShown => useContext(PathsShownContext);
