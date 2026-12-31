/**
 * The code as the page looks at it (docs/arch/playground.md, The record): the marks on its lines
 * and the line stood on, following the position (view/history/position.ts). Read once by the
 * frame and given to all that shows it: the page's editor or the files read only, and the timeline.
 *
 * The steps leading to the place are asked of the record, held no longer than it stands so:
 * every one its stream's record still holds, so the lines marked as run, and the values written
 * beside them, are all of what that stream did up to there, across its waits.
 * The marks are the same object while nothing they are read off changed: the view is another at every
 * event, a clock's among them, and shares each part the event left alone (`useDerived`). So what draws
 * them draws them again only once they are others, comparing nothing they hold.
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
import { useRef } from 'react';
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

/** What `derive` gives, derived again once one of `parts`, all that it reads, is another. */
function useDerived<Value>(parts: readonly unknown[], derive: () => Value): Value {
  const held = useRef<{ readonly parts: readonly unknown[]; readonly value: Value } | undefined>(
    undefined,
  );
  const { current } = held;
  if (current !== undefined && parts.every((part, at) => Object.is(part, current.parts[at]))) {
    return current.value;
  }
  const value = derive();
  held.current = { parts, value };
  return value;
}

/** The steps of its stream leading to what `looked` stands on, that one the last; none at the present. */
function useLookedSteps(
  session: Pick<BaseSession, 'command' | 'now'>,
  looked: Looked | undefined,
): readonly RecordedStep[] | undefined {
  const { step } = looked ?? {};
  const stream = looked && streamOf(looked.ran);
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

/** The code as `session`'s page looks at it now: its marks the same while nothing they say changed. */
export function useCodeLooked(session: Pick<BaseSession, 'command' | 'now'>): CodeLooked {
  const { now } = session;
  const { position, moments, run, build, starts, contexts, calls, selection, source } = now;
  const looked = lookedAt(now);
  const steps = useLookedSteps(session, looked);
  // A step stands on its line, or where it ended a call on its caller's; a moment says its own, whatever its record still holds.
  const said = position?.step === undefined ? looked?.moment.site : undefined;
  const ran = steps ?? noSteps;
  const at = looked === undefined ? standingLine(now) : (said ?? lineStoodOn(ran)?.site);
  const marks = useDerived(
    [position, moments, run, build, starts, contexts, calls, selection, source, steps],
    () =>
      looked === undefined
        ? standingMarks(now, at)
        : withLink(lookedMarks(ran, at, futureWords(runThere(now))), source),
  );
  const isRead = position?.step === undefined || steps !== undefined;
  return { marks, at, isRead, old: mayHaveMoved(now) };
}
