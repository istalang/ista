/**
 * Back and Forward over the run's history (../../view/history/position.ts): a step at a time through the steps a
 * stop owns, then on to the next moment or back to the one before, whatever stream it is of.
 *
 * - **A place is a moment, or a line before it that is not the one it stands on**
 *   (../../view/history/line-stood.ts): a stretch whose steps are gone is walked by its moments.
 * - **What stands in a library is passed over,** its lines and the moments standing on them,
 *   unless the walk goes through libraries too (`throughLibraries`): a person follows their own
 *   code, and steps into a library's when they ask to. The walk alone differs: a place shows the
 *   same however it was come to.
 * - Forward past the last moment gives none, which is the present.
 */

import type { Position, Viewed } from '@istalang/ista/playground';
import { placesBefore } from '../../view/history/line-stood.ts';
import type { StepsRead } from '../../view/history/steps-read.ts';
import { type Moment, stepsOwned, stretchesOf } from '../../view/history/stretches.ts';

/** How the history is walked: how its steps are read, and whether a library's places are stops. */
export interface Walk {
  readonly read: StepsRead;
  readonly throughLibraries: boolean;
}

/** Whether a walk stops at what stands at `site`. */
const stopsAt = (
  { throughLibraries }: Pick<Walk, 'throughLibraries'>,
  { site }: Pick<Moment, 'site'>,
): boolean => throughLibraries || site?.library !== true;

type Walked = Pick<Viewed, 'moments' | 'run'>;

/** The steps before the moment `moment` that `walk` stops at. */
const stepsStopped = (viewed: Walked, moment: number, walk: Walk): Promise<readonly number[]> =>
  placesBefore(viewed, moment, walk.read, (line) => stopsAt(walk, line));

/** Whether Back leads anywhere from `position`. */
export function canGoBack(
  { moments }: Pick<Viewed, 'moments'>,
  position: Position | undefined,
  walk: Pick<Walk, 'throughLibraries'>,
): boolean {
  const before = moments.slice(0, position?.moment);
  return (
    before.some((moment) => moment !== undefined && stopsAt(walk, moment)) ||
    (position !== undefined &&
      (position.step !== undefined ||
        stepsOwned(stretchesOf(moments), position.moment) !== undefined))
  );
}

/** The place before `position`, or before the present; undefined where there is none. */
export async function placeBefore(
  viewed: Walked,
  position: Position | undefined,
  walk: Walk,
): Promise<Position | undefined> {
  const run = viewed.run?.run;
  if (run === undefined) {
    return undefined;
  }
  if (position !== undefined) {
    const { moment, step } = position;
    const stops = await stepsStopped(viewed, moment, walk);
    const before = stops.findLast((stop) => step === undefined || stop < step);
    if (before !== undefined) {
      return { run, moment, step: before };
    }
  }
  for (let at = (position?.moment ?? viewed.moments.length) - 1; at >= 0; at -= 1) {
    const moment = viewed.moments[at];
    if (moment !== undefined && stopsAt(walk, moment)) {
      return { run, moment: at };
    }
    // The moment is passed over; the lines that led to it may not be.
    // biome-ignore lint/performance/noAwaitInLoops: the nearest place wins, so one is asked at a time.
    const last = (await stepsStopped(viewed, at, walk)).at(-1);
    if (last !== undefined) {
      return { run, moment: at, step: last };
    }
  }
  return undefined;
}

/** The place after `position`; undefined past the last, which is the present. */
export async function placeAfter(
  viewed: Walked,
  { run, moment, step }: Position,
  walk: Walk,
): Promise<Position | undefined> {
  const { moments } = viewed;
  // Standing on a step, what is left of its own moment comes first: the lines after it, then it.
  for (let at = step === undefined ? moment + 1 : moment; at < moments.length; at += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: the nearest place wins, so one is asked at a time.
    const stops = await stepsStopped(viewed, at, walk);
    const next = stops.find((stop) => at !== moment || step === undefined || stop > step);
    if (next !== undefined) {
      return { run, moment: at, step: next };
    }
    const reached = moments[at];
    if (reached !== undefined && stopsAt(walk, reached)) {
      return { run, moment: at };
    }
  }
  return undefined;
}
