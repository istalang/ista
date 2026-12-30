/**
 * The code as the page looks at it (docs/arch/playground.md, The record): the marks on its lines
 * and the line stood on, following the position (view/history/position.ts). One reading for the page's
 * editor, the files read only and the debugger's lines, so all three show the same place.
 *
 * The steps leading to the place are asked of the record as it moves, never kept by the page:
 * every one its stream's record still holds, so the lines marked as run, and the values written
 * beside them, are all of what that stream did up to there, across its waits.
 * Rejected: the steps of the place's own stretch alone, which asks less: a value is recorded on
 * the statement that wrote it, so `const id = await …` would lose `id` once its wait was answered.
 */

import { type RecordedStep, type Site, streamOf } from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { futureWords } from '../awaited/awaited.ts';
import type { BaseSession } from '../base-session.ts';
import { type CodeMarks, lookedMarks, standingMarks } from './line-marks.ts';
import { type Looked, lookedAt, usePosition } from './position.ts';
import { recordOf } from './record-of.ts';
import { linesOf, stepsRead } from './steps-read.ts';

export interface CodeLooked {
  readonly marks: CodeMarks;
  /** The line stood on, looking at what already ran; none for the present. */
  readonly at: Site | undefined;
  /** Whether the lines are of a build older than the code, so they may have moved. */
  readonly old: boolean;
}

/** The steps of its stream leading to what `looked` stands on, that one the last; none at the present. */
function useLookedSteps(
  { command, viewed }: Pick<BaseSession, 'command' | 'viewed'>,
  looked: Looked | undefined,
): readonly RecordedStep[] | undefined {
  const { step } = looked ?? {};
  const from = looked && recordOf(viewed, looked.ran)?.first;
  const stream = looked && streamOf(looked.ran);
  const key =
    stream === undefined || step === undefined || from === undefined
      ? undefined
      : `${viewed.run?.run}:${stream}:${from}:${step}`;
  return useAsked(key, async () =>
    stream === undefined || step === undefined || from === undefined
      ? undefined
      : await stepsRead(command)(stream, from, step),
  );
}

/** The code as `session`'s page looks at it now. */
export function useCodeLooked(session: Pick<BaseSession, 'command' | 'viewed'>): CodeLooked {
  const { viewed } = session;
  const position = usePosition(viewed);
  const looked = lookedAt(viewed, position);
  const steps = useLookedSteps(session, looked);
  const old = mayHaveMoved(viewed);
  if (looked === undefined) {
    return { marks: standingMarks(viewed), at: undefined, old };
  }
  const ran = steps ?? [];
  return {
    marks: lookedMarks(ran, futureWords(viewed)),
    // The last line read is the one stood on; a moment whose lines the record dropped says its own.
    at:
      linesOf(ran).at(-1)?.site ?? (position?.step === undefined ? looked.moment.site : undefined),
    old,
  };
}
