/**
 * What the one button of the top bar does, as the run and the build stand: stop what runs, build
 * the code, or run `main`, where the program has one. Decided here alone; the header draws and does it.
 *
 * - **A run that lives is stopped first,** whatever the code became meanwhile: nothing is built
 *   beside a run, so there is nothing else to do about one.
 * - **Code that is not the build's is built before anything runs:** what runs is the build in use,
 *   so Run would start what the person no longer sees. Also where the last attempt failed and no
 *   text moved since: the press then reads the texts again and builds nothing alike.
 * - **Another function starts wherever `main` would, and beside a run that lives,** which it joins
 *   (`startsAnother`): the arrow joined to the button follows the button's state.
 */

import type { Viewed } from '@istalang/ista/playground';
import { buildStanding } from '../../view/build/build.ts';
import { startRefusal } from '../start-refusal.ts';

export type TopAction =
  | { readonly does: 'stop' }
  | { readonly does: 'build' }
  /** `isRefused` while nothing can start: no build to use yet, one being made, a start refused. */
  | { readonly does: 'run'; readonly isRefused: boolean }
  /** The build in use has no `main` to run; `isRefused` as of a run. */
  | { readonly does: 'nothing'; readonly isRefused: boolean };

export function topAction(viewed: Viewed): TopAction {
  const { build, run } = viewed;
  if (run?.life === 'live') {
    return { does: 'stop' };
  }
  const { kind } = buildStanding(build);
  // Its own rule, not `isBuilt` denied: a build being made (compiling, making) offers no Build.
  if (kind === 'ahead' || kind === 'failed' || kind === 'broken') {
    return { does: 'build' };
  }
  const isRefused = kind !== 'current' || startRefusal(viewed) !== undefined;
  const hasNoMain = build?.taken !== undefined && build.taken.main === undefined;
  return { does: hasNoMain ? 'nothing' : 'run', isRefused };
}

/** Whether a function other than `main` can be started now: into the run that lives, or as a new one. */
export const startsAnother = (action: TopAction): boolean =>
  action.does === 'stop' || (action.does !== 'build' && !action.isRefused);
