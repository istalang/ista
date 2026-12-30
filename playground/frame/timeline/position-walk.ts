/**
 * The run's history a place at a time, whatever stream each is of: what the timeline's line is
 * moved over by the keyboard (seek.ts), as a drag of it is.
 *
 * - **A place is a moment, or a line of the person's before it** that is not the one it stands on
 *   (../../view/history/line-stood.ts): a stretch whose steps are gone is walked by its moments.
 * - **What stands in a library is passed over,** its lines and the moments standing on them: a
 *   library's line is stepped into, never come to by going along the run.
 * - **That something began is no place:** it stands on no line, and its first line is the next.
 * - Past the last moment is none.
 */

import type { Moment, Place, Position, Viewed } from '@istalang/ista/playground';
import { placesBefore } from '../../view/history/line-stood.ts';
import type { StepsRead } from '../../view/history/steps-read.ts';

/** Whether a walk stops at `moment`. */
const isStop = ({ what, site }: Moment): boolean => what.kind !== 'began' && site?.library !== true;

type Walked = Pick<Viewed, 'moments' | 'run'>;

/** The place before `position`; the present is the last moment's. Undefined where there is none. */
export async function placeBefore(
  viewed: Walked,
  position: Position | undefined,
  read: StepsRead,
): Promise<Position | undefined> {
  const run = viewed.run?.run;
  if (run === undefined) {
    return undefined;
  }
  const { moment: from, step }: Place = position ?? { moment: viewed.moments.length - 1 };
  const stops = await placesBefore(viewed, from, read);
  const before = stops.findLast((stop) => step === undefined || stop < step);
  if (before !== undefined) {
    return { run, moment: from, step: before };
  }
  for (let at = from - 1; at >= 0; at -= 1) {
    const moment = viewed.moments[at];
    if (moment !== undefined && isStop(moment)) {
      return { run, moment: at };
    }
    // The moment is passed over; the lines that led to it may not be.
    // biome-ignore lint/performance/noAwaitInLoops: the nearest place wins, so one is asked at a time.
    const last = (await placesBefore(viewed, at, read)).at(-1);
    if (last !== undefined) {
      return { run, moment: at, step: last };
    }
  }
  return undefined;
}

/** The first place there is; none where nobody ran a line. */
export const firstPlace = (viewed: Walked, read: StepsRead): Promise<Position | undefined> =>
  placeAfter(viewed, { run: viewed.run?.run ?? 0, moment: -1 }, read);

/** The place after `position`; undefined past the last moment. */
export async function placeAfter(
  viewed: Walked,
  { run, moment, step }: Position,
  read: StepsRead,
): Promise<Position | undefined> {
  const { moments } = viewed;
  // Standing on a step, what is left of its own moment comes first: the lines after it, then it.
  for (let at = step === undefined ? moment + 1 : moment; at < moments.length; at += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: the nearest place wins, so one is asked at a time.
    const stops = await placesBefore(viewed, at, read);
    const next = stops.find((stop) => at !== moment || step === undefined || stop > step);
    if (next !== undefined) {
      return { run, moment: at, step: next };
    }
    const reached = moments[at];
    if (reached !== undefined && isStop(reached)) {
      return { run, moment: at };
    }
  }
  return undefined;
}
