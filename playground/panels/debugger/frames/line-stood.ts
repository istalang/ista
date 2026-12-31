/**
 * The line a place of the history stands on (docs/arch/playground.md, The record), the one home
 * of the rule for a page: **a moment stands on the line its site names, the line that really ran,** the
 * person's or a library's. A stream stops some steps after that line, its calls returned by then
 * and what they ran recorded after it (`main` returning from the line that called a library), so
 * its stack and values are read where the line began.
 *
 * The steps are asked as a place is resolved, never kept: a record drops its oldest, and a
 * stretch whose steps are gone stands at its moment's own step.
 */

import {
  lineStoppedOn,
  linesOf,
  type Place,
  stepsLeadingTo,
  stretchesOf,
  type Viewed,
} from '@istalang/ista/playground';
import type { StepsRead } from '../../../view/history/steps-read.ts';

type Moments = Pick<Viewed, 'moments'>;

/** The step of the line `place` stands on; where its record holds none, the step of the place. */
export async function lineStepOf(
  { moments }: Moments,
  place: Place,
  read: StepsRead,
): Promise<number | undefined> {
  const moment = moments[place.moment];
  const step = place.step ?? moment?.step;
  // A step the walk stops at is a line's own.
  if (moment === undefined || step === undefined || place.step !== undefined) {
    return step;
  }
  const from = stepsLeadingTo(stretchesOf(moments), place.moment)?.from ?? 0;
  const near = lineStoppedOn(linesOf(await read(moment.stream, from, step)), moment.site);
  if (near !== undefined || from === 0) {
    return near?.step ?? step;
  }
  // A wait may stand on a line of an earlier stretch, a `select`'s timer waited for again.
  return lineStoppedOn(linesOf(await read(moment.stream, 0, step)), moment.site)?.step ?? step;
}
