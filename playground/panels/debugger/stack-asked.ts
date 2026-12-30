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
import { lineStepOf, type Place } from '../../view/history/line-stood.ts';
import type { Looked } from '../../view/history/position.ts';
import { stepsRead } from '../../view/history/steps-read.ts';

/** Where a stack is read in a stream: at a step of it, or in a frame as it stands. */
export type StackPlace = { readonly at: number } | { readonly frame: number };

/**
 * Where the stack of what stands as `standing` is read: the frame it failed in, where its error
 * names one, else the frame of its first wait that names one, else the last step `last` its
 * record holds.
 */
export function standingPlace(
  standing: Pick<Standing, 'waits' | 'error'> | undefined,
  last: number | undefined,
): StackPlace | undefined {
  const frame =
    standing?.error?.frame ?? standing?.waits.find((wait) => wait.frame !== undefined)?.frame;
  if (frame !== undefined) {
    return { frame };
  }
  return last === undefined ? undefined : { at: last };
}

/**
 * Where `ran` stood as `looked` was: the place looked at where it is its own, else its last moment
 * by then. `began` says whether it had begun at all; no place where it stood at no step yet.
 */
export function stoodThen(
  viewed: Pick<Viewed, 'moments'>,
  looked: Looked,
  ran: RanBy,
): { readonly began: boolean; readonly place: Place | undefined } {
  if (sameRan(ran, looked.ran)) {
    return { began: true, place: looked.step === undefined ? undefined : looked.place };
  }
  const stream = streamOf(ran);
  const last = viewed.moments
    .slice(0, looked.moment.moment + 1)
    .findLast((moment) => moment?.stream === stream);
  return {
    began: last !== undefined,
    place: last?.step === undefined ? undefined : { moment: last.moment },
  };
}

/**
 * Where the stack of `ran` is read as it stood at `place`, looking back: at the line it stood on
 * then (../../view/history/line-stood.ts). Undefined while that is asked, or with no place.
 */
export function useStoodPlace(
  { command, now }: Pick<BaseSession, 'command' | 'now'>,
  ran: RanBy,
  place: Place | undefined,
): StackPlace | undefined {
  const key =
    place === undefined
      ? undefined
      : `${now.run?.run}:${streamOf(ran)}:line:${place.moment}:${place.step}`;
  const at = useAsked(key, async () =>
    place === undefined ? undefined : await lineStepOf(now, place, stepsRead(command)),
  );
  return at === undefined ? undefined : { at };
}

/** A stack asked for: what was answered, none where no record holds it, and whether it was yet. */
export interface StackAsked {
  readonly stack: VariablesAnswer | undefined;
  /**
   * Whether the session answered. Until it did nothing is known to be missing: said gone while
   * merely asked, a place's steps read as dropped to anyone who looked in that moment.
   */
  readonly isAnswered: boolean;
}

/** The stack of `ran` at `place`, as far as it was answered. */
export function useStack(
  { command, now }: Pick<BaseSession, 'command' | 'now'>,
  ran: RanBy | undefined,
  place: StackPlace | undefined,
): StackAsked {
  const run = now.run?.run;
  const key =
    ran === undefined || place === undefined
      ? undefined
      : `${run}:${streamOf(ran)}:${JSON.stringify(place)}`;
  const answered = useAsked(key, async () => {
    if (ran === undefined || place === undefined) {
      return;
    }
    const answer = await command({ kind: 'variables', stream: streamOf(ran), ...place });
    return { stack: answer.kind === 'done' ? answer.result : undefined };
  });
  return { stack: answered?.stack, isAnswered: answered !== undefined };
}

/**
 * The frame whose line and values are shown: the innermost standing on a line, a library's too,
 * else the innermost.
 */
export function shownFrame(
  stack: VariablesAnswer | undefined,
): VariablesAnswer['stack'][number] | undefined {
  return stack?.stack.find(({ site }) => site !== undefined) ?? stack?.stack[0];
}
