/**
 * Whether the program's `main` runs, for Start, which says that running it again begins clean.
 */

import type { Viewed } from '@istalang/ista/playground';
import { isEnded } from '../../view/run.ts';

/** Whether the program's `main` runs now. */
export const mainRuns = (viewed: Pick<Viewed, 'starts' | 'run'>): boolean =>
  [...viewed.starts.values()].some(({ isMain }) => isMain) && !isEnded(viewed);
