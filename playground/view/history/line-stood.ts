/**
 * The line a place of the history stands on (docs/arch/playground.md, The record), the one home
 * of the rule: **a moment stands on the line its site names, the line that really ran,** the
 * person's or a library's. A stream stops some steps after that line, its calls returned by then
 * and what they ran recorded after it (`main` returning from the line that called a library), so
 * its stack and values are read where the line began.
 *
 * The steps are asked as a place is resolved, never kept: a record drops its oldest, and a
 * stretch whose steps are gone stands at its moment's own step.
 */

import type { Site, Viewed } from '@istalang/ista/playground';
import { type Line, linesOf, type StepsRead } from './steps-read.ts';
import { type Moment, stepsLeadingTo, stepsOwned, stretchesOf } from './stretches.ts';

/** A place in the history: a moment, or a step among those it owns. */
export interface Place {
  readonly moment: number;
  readonly step?: number;
}

type Moments = Pick<Viewed, 'moments'>;

const isSameLine = (one: Site, other: Site | undefined): boolean =>
  one.module === other?.module && one.line === other.line;

/** Of `lines`, those a stream ran up to where it stopped, the one `moment` says it stopped on. */
export const lineStoppedOn = (lines: readonly Line[], { site }: Moment): Line | undefined =>
  site === undefined ? lines.at(-1) : lines.findLast((line) => isSameLine(line.site, site));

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
  const near = lineStoppedOn(linesOf(await read(moment.stream, from, step)), moment);
  if (near !== undefined || from === 0) {
    return near?.step ?? step;
  }
  // A wait may stand on a line of an earlier stretch, a `select`'s timer waited for again.
  return lineStoppedOn(linesOf(await read(moment.stream, 0, step)), moment)?.step ?? step;
}

/**
 * The lines the moment numbered `number` owns that are places before it, by their steps; `isStop`
 * says which lines are places at all. **No line is a place twice running:** what one line runs
 * over and over (a block called for each item, a loop written on it) is one place, where it was
 * last begun, and none where the moment itself stands on that line next.
 */
export async function placesBefore(
  { moments }: Moments,
  number: number,
  read: StepsRead,
  isStop: (line: Line) => boolean,
): Promise<readonly number[]> {
  const moment = moments[number];
  const owned = stepsOwned(stretchesOf(moments), number);
  if (moment === undefined || owned === undefined) {
    return [];
  }
  const lines = linesOf(await read(moment.stream, owned.from, owned.to));
  const next = lineStoppedOn(lines, moment)?.site;
  return lines
    .filter(isStop)
    .filter(
      ({ site }, at, stops) =>
        !isSameLine(site, at + 1 < stops.length ? stops[at + 1]?.site : next),
    )
    .map(({ step }) => step);
}
