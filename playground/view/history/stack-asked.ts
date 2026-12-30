/**
 * The stack at the place stood on, of the frames the record holds: for the debugger, and for what
 * can be stepped from there.
 *
 * Looking back, what is selected is read where it stood at the position (`stoodThen`), at the
 * line it stood on.
 */

import {
  lineStoodOn,
  type Place,
  type RanBy,
  sameRan,
  streamOf,
  type VariablesAnswer,
  type Viewed,
} from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import type { BaseSession } from '../base-session.ts';
import { lineStepOf } from './line-stood.ts';
import type { Looked } from './position.ts';
import { type StepsRead, stepsRead } from './steps-read.ts';

/**
 * Where a stack is read in a stream: at a step of it, or in a frame as it stands. At a step that
 * ended the frame `ended`, its caller's line is stood on: the stack is the caller's, read where
 * that line began if the step's holds the caller no more (it waited while what it called ran on).
 */
export type StackPlace =
  | {
      readonly at: number;
      readonly ended?: {
        readonly frame: number;
        readonly caller: { readonly frame: number; readonly step: number };
      };
    }
  | { readonly frame: number };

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
 * then (line-stood.ts). Undefined while that is asked, or with no place.
 */
export function useStoodPlace(
  { command, viewed }: Pick<BaseSession, 'command' | 'viewed'>,
  ran: RanBy | undefined,
  place: Place | undefined,
): StackPlace | undefined {
  const key =
    place === undefined || ran === undefined
      ? undefined
      : `${viewed.run?.run}:${streamOf(ran)}:line:${place.moment}:${place.step}`;
  return useAsked(key, async () =>
    place === undefined || ran === undefined
      ? undefined
      : await stoodPlace(viewed, ran, place, stepsRead(command)),
  );
}

async function stoodPlace(
  viewed: Pick<Viewed, 'moments'>,
  ran: RanBy,
  place: Place,
  read: StepsRead,
): Promise<StackPlace | undefined> {
  const at = await lineStepOf(viewed, place, read);
  if (at === undefined) {
    return undefined;
  }
  const [step] = await read(streamOf(ran), at, at);
  if (step?.kind !== 'return') {
    return { at };
  }
  const line = lineStoodOn(await read(streamOf(ran), 0, at));
  return line === undefined ? { at } : { at, ended: { frame: step.frame, caller: line } };
}

/** A stack read of a record, innermost first. */
export type StackShown = Pick<VariablesAnswer, 'stack'>;

/** The stack of `ran` at `place`: undefined while it is asked, with no frame where no record holds it. */
export function useStack(
  { command, viewed }: Pick<BaseSession, 'command' | 'viewed'>,
  ran: RanBy | undefined,
  place: StackPlace | undefined,
): StackShown | undefined {
  const run = viewed.run?.run;
  const key =
    ran === undefined || place === undefined
      ? undefined
      : `${run}:${streamOf(ran)}:${JSON.stringify(place)}`;
  return useAsked(key, async () => {
    if (ran === undefined || place === undefined) {
      return;
    }
    const read = async (asked: { readonly at: number } | { readonly frame: number }) => {
      const answer = await command({ kind: 'variables', stream: streamOf(ran), ...asked });
      return answer.kind === 'done' ? answer.result.stack : [];
    };
    if ('frame' in place) {
      return { stack: await read({ frame: place.frame }) };
    }
    const { at, ended } = place;
    const stack = await read({ at });
    if (ended === undefined) {
      return { stack };
    }
    const from = stack.findIndex(({ frame }) => frame === ended.caller.frame);
    return { stack: from < 0 ? await read({ at: ended.caller.step }) : stack.slice(from) };
  });
}
