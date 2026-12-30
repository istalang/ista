/**
 * The stack the debugger shows: the frames the record holds, and the one looked at.
 *
 * What stands is read by the frame its wait stands in, never by a step: a step leaves the record's
 * window while the wait stands, and the frame does not (docs/arch/playground.md, The record).
 * Looking back, what is selected is read where it stood at the position (`stoodThen`), at the
 * line it stood on.
 */

import {
  type RanBy,
  type Standing,
  sameRan,
  streamOf,
  type VariablesAnswer,
  type Viewed,
} from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import type { BaseSession } from '../../view/base-session.ts';
import type { Looked } from '../../view/history/position.ts';
import { isStop, type StepsRead, stepsRead } from '../../view/history/steps-read.ts';
import { type Stretch, stretchesOf } from '../../view/history/stretches.ts';

/** Where a stack is read in a stream: at a step of it, or in a frame as it stands. */
export type StackPlace = { readonly at: number } | { readonly frame: number };

/**
 * Where the stack of what stands as `standing` is read: the frame of its first wait that names
 * one, else the last step `last` its record holds.
 */
export function standingPlace(
  standing: Pick<Standing, 'waits'> | undefined,
  last: number | undefined,
): StackPlace | undefined {
  const frame = standing?.waits.find((wait) => wait.frame !== undefined)?.frame;
  if (frame !== undefined) {
    return { frame };
  }
  return last === undefined ? undefined : { at: last };
}

/**
 * Where `ran` stood as `looked` was: the step looked at where it is its own, else the step of its
 * last moment by then. `began` says whether it had begun at all.
 */
export function stoodThen(
  viewed: Pick<Viewed, 'moments'>,
  looked: Looked,
  ran: RanBy,
): { readonly began: boolean; readonly step: number | undefined } {
  if (sameRan(ran, looked.ran)) {
    return { began: true, step: looked.step };
  }
  const stream = streamOf(ran);
  const last = viewed.moments
    .slice(0, looked.moment.moment + 1)
    .findLast((moment) => moment?.stream === stream);
  return { began: last !== undefined, step: last?.step };
}

/** The first step of the stretch of `stream` that its step `step` is of. */
function stretchStart(stretches: readonly Stretch[], stream: string, step: number): number {
  const stops = stretches.flatMap((stretch) => {
    const stopped = stretch.stream === stream ? stretch.stop?.step : undefined;
    return stopped !== undefined && stopped < step ? [stopped] : [];
  });
  return stops.length === 0 ? 0 : Math.max(...stops) + 1;
}

/**
 * The step of the line `stream` stood on at its step `step`: the last stop of the walk at or
 * before it in its stretch, else `step` itself. A stream stops some steps after its line, its
 * calls returned by then, so its stack and values are read where the line began.
 */
export async function lineStepAt(
  { moments }: Pick<Viewed, 'moments'>,
  stream: string,
  step: number,
  read: StepsRead,
): Promise<number> {
  const steps = await read(stream, stretchStart(stretchesOf(moments), stream, step), step);
  return steps.findLast(isStop)?.step ?? step;
}

/**
 * Where the stack of `ran` is read as it stood at its step `step`, looking back: at the line it
 * stood on then. Undefined while that is asked, or where `step` is none.
 */
export function useStoodPlace(
  { command, viewed }: Pick<BaseSession, 'command' | 'viewed'>,
  ran: RanBy,
  step: number | undefined,
): StackPlace | undefined {
  const stream = streamOf(ran);
  const key = step === undefined ? undefined : `${viewed.run?.run}:${stream}:line:${step}`;
  const at = useAsked(key, async () =>
    step === undefined ? undefined : await lineStepAt(viewed, stream, step, stepsRead(command)),
  );
  return at === undefined ? undefined : { at };
}

/** The stack of `ran` at `place`; undefined while asked, or where no record holds it. */
export function useStack(
  { command, viewed }: Pick<BaseSession, 'command' | 'viewed'>,
  ran: RanBy | undefined,
  place: StackPlace | undefined,
): VariablesAnswer | undefined {
  const run = viewed.run?.run;
  const key =
    ran === undefined || place === undefined
      ? undefined
      : `${run}:${streamOf(ran)}:${JSON.stringify(place)}`;
  return useAsked(key, async () => {
    if (ran === undefined || place === undefined) {
      return;
    }
    const answer = await command({ kind: 'variables', stream: streamOf(ran), ...place });
    return answer.kind === 'done' ? answer.result : undefined;
  });
}

/** The frame whose values are shown: the innermost of the person's own code, else the innermost. */
export function shownFrame(
  stack: VariablesAnswer | undefined,
): VariablesAnswer['stack'][number] | undefined {
  return stack?.stack.find(({ library }) => !library) ?? stack?.stack[0];
}
