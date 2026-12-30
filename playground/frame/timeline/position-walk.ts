/**
 * Back and Forward over the run's history (../../view/history/position.ts): a step at a time through the steps a
 * stop owns, then on to the next moment or back to the one before, whatever stream it is of.
 *
 * - **A place is a moment, or a line before it that is not the one it stands for**
 *   (../../view/history/line-stood.ts): a stretch whose steps are gone is walked by its moments.
 * - Forward past the last moment gives none, which is the present.
 */

import type { Viewed } from '@istalang/ista/playground';
import { placesBefore } from '../../view/history/line-stood.ts';
import type { Position } from '../../view/history/position.ts';
import type { StepsRead } from '../../view/history/steps-read.ts';
import { stepsOwned, stretchesOf } from '../../view/history/stretches.ts';

/** Whether Back leads anywhere from `position`. */
export function canGoBack(
  viewed: Pick<Viewed, 'moments'>,
  position: Position | undefined,
): boolean {
  if (position === undefined) {
    return viewed.moments.length > 0;
  }
  return (
    position.moment > 0 ||
    position.step !== undefined ||
    stepsOwned(stretchesOf(viewed.moments), position.moment) !== undefined
  );
}

/** The place before `position`, or before the present; undefined where there is none. */
export async function placeBefore(
  viewed: Pick<Viewed, 'moments' | 'run'>,
  position: Position | undefined,
  read: StepsRead,
): Promise<Position | undefined> {
  const run = viewed.run?.run;
  const last = viewed.moments.length - 1;
  if (run === undefined || last < 0) {
    return undefined;
  }
  if (position === undefined) {
    return { run, moment: last };
  }
  const stops = await placesBefore(viewed, position.moment, read);
  const { step } = position;
  const before = stops.findLast((stop) => step === undefined || stop < step);
  if (before !== undefined) {
    return { run, moment: position.moment, step: before };
  }
  return position.moment > 0 ? { run, moment: position.moment - 1 } : undefined;
}

/** The place after `position`; undefined past the last, which is the present. */
export async function placeAfter(
  viewed: Pick<Viewed, 'moments' | 'run'>,
  position: Position,
  read: StepsRead,
): Promise<Position | undefined> {
  const { run, moment, step } = position;
  if (step !== undefined) {
    const stops = await placesBefore(viewed, moment, read);
    const after = stops.find((stop) => stop > step);
    return after === undefined ? { run, moment } : { run, moment, step: after };
  }
  const next = moment + 1;
  if (viewed.moments[next] === undefined) {
    return undefined;
  }
  const [first] = await placesBefore(viewed, next, read);
  return first === undefined ? { run, moment: next } : { run, moment: next, step: first };
}
