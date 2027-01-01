/**
 * The code as the page looks at it (docs/arch/playground.md, The record): the marks on its lines
 * and the line stood on, following the position (view/history/position.ts). Read once by the
 * frame and given to all that shows it: the page's editor, and the timeline.
 *
 * **The line stood on is never of a path the filter hides,** looking back or at the present: a
 * moment that stopped inside one (a wait, a return, a failure) stands on the shown line that
 * called it, and on none where no shown line did (`linesStoppedOn`, the one rule, which the
 * session's places go by too). Only such a stop's line is asked of the record at the present,
 * once for each stop: what plays tells its record on, and would send the whole of it each time.
 *
 * The steps leading to the place are asked of the record, held no longer than it stands so:
 * every one its stream's record still holds, so the lines marked as run, and the values written
 * beside them, are all of what that stream did up to there, across its waits.
 * The marks are the same object while nothing they are read off changed: the view is another at every
 * event, a clock's among them, and shares each part the event left alone (`useMarks`). So what draws
 * them draws them again only once they are others, comparing nothing they hold.
 * Rejected: the steps of the place's own stretch alone, which asks less: a value is recorded on
 * the statement that wrote it, so `const id = await …` would lose `id` once its wait was answered.
 */

import {
  isPathShown,
  linesStoppedOn,
  type PathsShown,
  type RecordedStep,
  runThere,
  type Site,
  siteStoodOn,
  standingStop,
  type Viewed,
} from '@istalang/ista/playground';
import { useMemo } from 'react';
import { useAsked } from '../../kit/session/use-asked.ts';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { futureWords } from '../../view/awaited/awaited.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { type Looked, lookedAt } from '../../view/history/position.ts';
import { stepsLooked } from '../../view/history/steps-read.ts';
import { type CodeMarks, lookedMarks, standingMarks, withLink } from './line-marks.ts';

const noSteps: readonly RecordedStep[] = [];

export interface CodeLooked {
  readonly marks: CodeMarks;
  /** The line stood on: at the place looked at, or as the program stands at the present. */
  readonly at: Site | undefined;
  /** Whether that line is known, or still asked of the record. */
  readonly isRead: boolean;
  /** Whether the lines are of a build older than the code, so they may have moved. */
  readonly old: boolean;
}

/** The steps of `read.stream` up to its step `read.step`, that one the last; undefined while asked, and with none to read. */
function useStepsTo(
  session: Pick<BaseSession, 'command' | 'now'>,
  read: { readonly stream: string; readonly step: number | undefined } | undefined,
): readonly RecordedStep[] | undefined {
  const { stream, step } = read ?? { stream: undefined, step: undefined };
  // From the first step there ever was: the record gives those it holds, which may have gaps.
  return useAsked(
    stream === undefined || step === undefined
      ? undefined
      : {
          key: `${session.now.run?.run}:${stream}:${step}`,
          ask: () => stepsLooked(session)(stream, 0, step),
        },
  );
}

/** The marks of what the page looks at in `now`, on the line `at`: the same object while what they are read off is. */
function useMarks(now: Viewed, ran: readonly RecordedStep[], at: Site | undefined): CodeMarks {
  const { starts, contexts, jobs, moments, selection, build, source } = now;
  const standing = useMemo(
    () => standingMarks({ starts, contexts, jobs, moments, selection, build, source }, at),
    [starts, contexts, jobs, moments, selection, build, source, at],
  );
  const { calls, contexts: stood, jobs: jobsThen, clock } = runThere(now);
  const replayed = useMemo(
    () =>
      withLink(
        lookedMarks(ran, at, futureWords({ calls, contexts: stood, jobs: jobsThen, clock })),
        source,
      ),
    [ran, at, calls, stood, jobsThen, clock, source],
  );
  return lookedAt(now) === undefined ? standing : replayed;
}

/** The code as `session`'s page looks at it now. */
export function useCodeLooked(
  session: Pick<BaseSession, 'command' | 'now'>,
  paths: PathsShown,
): CodeLooked {
  const { now } = session;
  const looked = lookedAt(now);
  // A moment looked at stands where it stopped, as the present does; a step on its words, or where it ended a call on its caller's.
  const isStep = looked !== undefined && now.position?.step !== undefined;
  const stop = looked === undefined ? standingStop(now) : looked.moment;
  const isOwn = !isStep && (stop === undefined || isSiteShown(stop.site, paths));
  // The present says its own line without its record, which a program that plays tells on and on.
  const back = looked && { stream: looked.moment.stream, step: looked.step };
  const steps = useStepsTo(session, back ?? (isOwn ? undefined : stop));
  const ran = steps ?? noSteps;
  const at = isStep ? siteStoodOn(ran) : stop && lineStoppedOn(ran, stop, paths);
  const marks = useMarks(now, looked === undefined ? noSteps : ran, at);
  return { marks, at, isRead: isOwn || steps !== undefined, old: mayHaveMoved(now) };
}

/** Whether a stop whose code stood at `site` says its own line: one of a path shown, or none at all. */
const isSiteShown = (site: Site | undefined, paths: PathsShown): boolean =>
  site === undefined || isPathShown(paths, site.module);

/**
 * The line the moment `stop` stands on by the `paths` shown (`linesStoppedOn`), `ran` the steps
 * leading to it: its own whatever its record still holds, and of a hidden path the shown line
 * that called it, which only the record says.
 */
const lineStoppedOn = (
  ran: readonly RecordedStep[],
  stop: Looked['moment'],
  paths: PathsShown,
): Site | undefined =>
  isSiteShown(stop.site, paths) ? stop.site : linesStoppedOn(ran, paths)(stop);
