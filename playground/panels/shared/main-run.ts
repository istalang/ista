/**
 * Whether the run is `main`'s, read once for the panels that say so: Start, of running it again,
 * and the Debugger, of whose failure a call's is.
 */

import type { Viewed } from '@istalang/ista/playground';
import { isEnded } from '../../view/run.ts';

const mainOf = ({ starts }: Pick<Viewed, 'starts'>) =>
  [...starts.values()].find(({ isMain }) => isMain);

/** Whether the program's `main` runs now. */
export const mainRuns = (viewed: Pick<Viewed, 'starts' | 'run'>): boolean =>
  mainOf(viewed) !== undefined && !isEnded(viewed);

/** Whether the run started with the program's `main`. */
export const ranMain = (viewed: Pick<Viewed, 'starts'>): boolean => mainOf(viewed) !== undefined;
