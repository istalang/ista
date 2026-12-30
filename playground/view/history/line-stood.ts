/**
 * The line a place of the history stands on (docs/arch/playground.md, The record), the one home
 * of the rule: **a moment stands for the last line before it.** A stream stops some steps after
 * its line, its calls returned by then, so its stack and values are read where that line began,
 * and the line is no place of the walk beside its moment: never the same line twice.
 *
 * The steps are asked as a place is resolved, never kept: a record drops its oldest, and a
 * stretch whose steps are gone stands at its moment's own step.
 */

import type { Viewed } from '@istalang/ista/playground';
import { isStop, type StepsRead } from './steps-read.ts';
import { type Steps, stepsLeadingTo, stepsOwned, stretchesOf } from './stretches.ts';

/** A place in the history: a moment, or a step among those it owns. */
export interface Place {
  readonly moment: number;
  readonly step?: number;
}

type Moments = Pick<Viewed, 'moments'>;

/**
 * The steps leading to where `moment` stands: its own, else those of the moment of its stream
 * before it that it stands at the step of, as what was answered stands where its stream stopped.
 */
function stepsStoodOn(moments: Moments['moments'], moment: number): Steps | undefined {
  const stretches = stretchesOf(moments);
  const { stream, step } = moments[moment] ?? {};
  const stood = moments
    .slice(0, moment + 1)
    .findLast(
      (each) =>
        each?.stream === stream &&
        each.step === step &&
        stepsLeadingTo(stretches, each.moment) !== undefined,
    );
  return stood && stepsLeadingTo(stretches, stood.moment);
}

/** The steps of the lines its stream ran, in its stretch, up to `place`. */
async function linesUpTo(
  { moments }: Moments,
  { moment, step }: Place,
  read: StepsRead,
): Promise<readonly number[]> {
  const leading = stepsStoodOn(moments, moment);
  const stream = moments[moment]?.stream;
  if (leading === undefined || stream === undefined) {
    return [];
  }
  const steps = await read(stream, leading.from, step ?? leading.to);
  return steps.filter(isStop).map((each) => each.step);
}

/** The step of the line `place` stands on; where its record holds none, the step of the place. */
export async function lineStepOf(
  viewed: Moments,
  place: Place,
  read: StepsRead,
): Promise<number | undefined> {
  const lines = await linesUpTo(viewed, place, read);
  return lines.at(-1) ?? place.step ?? viewed.moments[place.moment]?.step;
}

/** The steps before the moment `moment` that are places of their own: its lines but the one it stands for. */
export async function placesBefore(
  viewed: Moments,
  moment: number,
  read: StepsRead,
): Promise<readonly number[]> {
  if (stepsOwned(stretchesOf(viewed.moments), moment) === undefined) {
    return [];
  }
  return (await linesUpTo(viewed, { moment }, read)).slice(0, -1);
}
