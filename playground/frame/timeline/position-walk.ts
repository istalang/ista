/**
 * Back and Forward over the run's history (../../view/history/position.ts): a step at a time through the steps a
 * stop owns, then on to the next moment or back to the one before, whatever stream it is of.
 *
 * - **A stop of the walk is a line of the person's code** (`isStop`).
 * - **A moment stands for the last line before it,** which is no place of its own: the line a
 *   stream awaited on and the await are shown as one, never the same line twice.
 * - **The steps are asked as the walk reaches them,** never kept: a record drops its oldest, and
 *   a stretch whose steps are gone is walked by its moments alone.
 * - Forward past the last moment gives none, which is the present.
 */

import type { Viewed } from '@istalang/ista/playground';
import type { Position } from '../../view/history/position.ts';
import { isStop, type StepsRead } from '../../view/history/steps-read.ts';
import { stepsOwned, stretchesOf } from '../../view/history/stretches.ts';

/** The stops among the steps the moment `moment` owns, but the last, which the moment stands for. */
async function stopsBefore(
  { moments }: Pick<Viewed, 'moments'>,
  moment: number,
  read: StepsRead,
): Promise<readonly number[]> {
  const owned = stepsOwned(stretchesOf(moments), moment);
  const stream = moments[moment]?.stream;
  if (owned === undefined || stream === undefined) {
    return [];
  }
  const steps = await read(stream, owned.from, owned.to);
  return steps
    .filter(isStop)
    .map(({ step }) => step)
    .slice(0, -1);
}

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
  const stops = await stopsBefore(viewed, position.moment, read);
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
    const stops = await stopsBefore(viewed, moment, read);
    const after = stops.find((stop) => stop > step);
    return after === undefined ? { run, moment } : { run, moment, step: after };
  }
  const next = moment + 1;
  if (viewed.moments[next] === undefined) {
    return undefined;
  }
  const [first] = await stopsBefore(viewed, next, read);
  return first === undefined ? { run, moment: next } : { run, moment: next, step: first };
}
