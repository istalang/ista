/**
 * The code as the page looks at it (docs/arch/playground.md, The record): the marks on its lines
 * and the line stood on, following the position (view/history/position.ts). Read once by the
 * frame and given to all that shows it: the page's editor or the files read only, and the timeline.
 *
 * The steps leading to the place are asked of the record, held no longer than it stands so:
 * every one its stream's record still holds, so the lines marked as run, and the values written
 * beside them, are all of what that stream did up to there, across its waits.
 * Rejected: the steps of the place's own stretch alone, which asks less: a value is recorded on
 * the statement that wrote it, so `const id = await …` would lose `id` once its wait was answered.
 */

import {
  lineStoodOn,
  type RecordedStep,
  runThere,
  type Site,
  standingLine,
  streamOf,
} from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { futureWords } from '../../view/awaited/awaited.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { type Looked, lookedAt } from '../../view/history/position.ts';
import { stepsLooked } from '../../view/history/steps-read.ts';
import { type CodeMarks, lookedMarks, standingMarks, withLink } from './line-marks.ts';

export interface CodeLooked {
  readonly marks: CodeMarks;
  /** The line stood on: at the place looked at, or as the program stands at the present. */
  readonly at: Site | undefined;
  /** Whether that line is known, or still asked of the record. */
  readonly isRead: boolean;
  /** Whether the lines are of a build older than the code, so they may have moved. */
  readonly old: boolean;
}

/** The steps of its stream leading to what `looked` stands on, that one the last; none at the present. */
function useLookedSteps(
  session: Pick<BaseSession, 'command' | 'now'>,
  looked: Looked | undefined,
): readonly RecordedStep[] | undefined {
  const { step } = looked ?? {};
  const stream = looked && streamOf(looked.ran);
  const key =
    stream === undefined || step === undefined
      ? undefined
      : `${session.now.run?.run}:${stream}:${step}`;
  // From the first step there ever was: the record gives those it holds, which may have gaps.
  return useAsked(key, async () =>
    stream === undefined || step === undefined
      ? undefined
      : await stepsLooked(session)(stream, 0, step),
  );
}

/** The code as `session`'s page looks at it now. */
export function useCodeLooked(session: Pick<BaseSession, 'command' | 'now'>): CodeLooked {
  const { now } = session;
  const { position } = now;
  const looked = lookedAt(now);
  const steps = useLookedSteps(session, looked);
  const old = mayHaveMoved(now);
  if (looked === undefined) {
    const at = standingLine(now);
    return { marks: standingMarks(now, at), at, isRead: true, old };
  }
  const ran = steps ?? [];
  // A step stands on its line, or where it ended a call on its caller's; a moment says its own, whatever its record still holds.
  const said = position?.step === undefined ? looked.moment.site : undefined;
  const at = said ?? lineStoodOn(ran)?.site;
  const marks = lookedMarks(ran, at, futureWords(runThere(now)));
  const isRead = position?.step === undefined || steps !== undefined;
  return { marks: withLink(marks, now.source), at, isRead, old };
}
