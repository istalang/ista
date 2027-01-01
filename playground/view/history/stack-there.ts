/**
 * The stack of what is selected at the place looked at, read one way for the debugger, which shows
 * it, and the timeline, whose step out goes by it, so it is asked of the session once: as it stands
 * by the frame it waits in, never by a step, which leaves the record's window while the wait stands;
 * and looking back by the line it stood on.
 */

import {
  lastMomentOf,
  type PathsShown,
  type Place,
  type RanBy,
  resultOf,
  type Site,
  type Standing,
  standStoodOn,
  streamOf,
  type VariablesAnswer,
  type Viewed,
  waitStoodOn,
} from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import { standingOf } from '../../kit/words/names.ts';
import type { BaseSession } from '../base-session.ts';
import { askedOnce } from './asked-once.ts';
import { lineStepOf } from './line-stood.ts';
import { NO_RECORD, READING, recordOf, STEPS_GONE, wasTold } from './record-of.ts';
import { type StepsRead, stepsLooked } from './steps-read.ts';

/**
 * Where a stack is read in a stream: at a step of it, or in a frame as it stands. At a step that
 * ended a frame, the stand of its caller `caller` is stood on: the stack is the caller's, read where
 * that stand began if the step's holds the caller no more (it waited while what it called ran on).
 * At a call stood on, about to be made, the stack is its caller's too: the frame it began is not
 * there yet.
 */
export type StackPlace =
  | {
      readonly at: number;
      readonly caller?: { readonly frame: number; readonly step: number };
    }
  | { readonly frame: number };

/**
 * Where the stack of `ran` is read as it stood at `place`, looking back: at the line it stood on
 * then (line-stood.ts), `at` none where the record holds no such line. Undefined while that is
 * asked, or with no place.
 */
function useStoodPlace(
  session: Pick<BaseSession, 'command' | 'now'>,
  ran: RanBy | undefined,
  place: Place | undefined,
): { readonly at: StackPlace | undefined } | undefined {
  const { now } = session;
  return useAsked(
    place === undefined || ran === undefined
      ? undefined
      : {
          key: `${now.run?.run}:${streamOf(ran)}:line:${place.moment}:${place.step}`,
          ask: async () => ({ at: await stoodPlace(now, ran, place, stepsLooked(session)) }),
        },
  );
}

export async function stoodPlace(
  now: Pick<Viewed, 'moments'>,
  ran: RanBy,
  place: Place,
  read: StepsRead,
): Promise<StackPlace | undefined> {
  const at = await lineStepOf(now, place, read);
  if (at === undefined) {
    return undefined;
  }
  const [step] = await read(streamOf(ran), at, at);
  if (step?.kind === 'call' && step.site !== undefined && step.parent !== undefined) {
    return { at, caller: { frame: step.parent, step: at } };
  }
  if (step?.kind !== 'return') {
    return { at };
  }
  const line = standStoodOn(await read(streamOf(ran), 0, at));
  return line === undefined ? { at } : { at, caller: line };
}

/**
 * Where the stack of what stands as `standing` is read: the frame it failed in, where its error
 * names one, else the frame of the wait it stands on, else the last step `last` its record holds.
 */
export function standingPlace(
  standing: Pick<Standing, 'waits' | 'error'> | undefined,
  last: number | undefined,
): StackPlace | undefined {
  const frame = standing?.error?.frame ?? waitStoodOn(standing?.waits ?? [])?.frame;
  if (frame !== undefined) {
    return { frame };
  }
  return last === undefined ? undefined : { at: last };
}

/**
 * A stack read of a record, innermost first, and the line `ran` is shown to stand on as it is, which
 * may not be the innermost frame's: what the std does stands at the line that called it.
 */
export interface StackShown extends Pick<VariablesAnswer, 'stack'> {
  readonly at?: Site | undefined;
}

/** The stack of `ran` at `place`: undefined while it is asked, with no frame where no record holds it. */
function useStack(
  session: Pick<BaseSession, 'command' | 'now'>,
  ran: RanBy | undefined,
  place: StackPlace | undefined,
  paths: PathsShown,
): StackShown | undefined {
  return useAsked(
    ran === undefined || place === undefined
      ? undefined
      : {
          key: `${session.now.run?.run}:${streamOf(ran)}:${JSON.stringify([place, paths])}`,
          ask: async () => ({ stack: await stackAt(session, ran, place, paths) }),
        },
  );
}

/** Reads the stack of a stream where asked, by the paths a page shows. */
type StackRead = (
  asked: { readonly at: number } | { readonly frame: number },
) => Promise<StackShown['stack']>;

/** The stack at `place`, by `read`: at a caller's stand, its own frames, read where it began if the step's holds it no more. */
export async function stackOfPlace(
  read: StackRead,
  place: StackPlace,
): Promise<StackShown['stack']> {
  if ('frame' in place) {
    return await read({ frame: place.frame });
  }
  const { at, caller } = place;
  const stack = await read({ at });
  if (caller === undefined) {
    return stack;
  }
  const from = stack.findIndex(({ frame }) => frame === caller.frame);
  return from < 0 ? await read({ at: caller.step }) : stack.slice(from);
}

function stackAt(
  session: Pick<BaseSession, 'command' | 'now'>,
  ran: RanBy,
  place: StackPlace,
  paths: PathsShown,
): Promise<StackShown['stack']> {
  const stream = streamOf(ran);
  return stackOfPlace(
    async (asked) =>
      resultOf(await askedOnce(session, { kind: 'variables', stream, paths, ...asked }))?.stack ??
      [],
    place,
  );
}

/**
 * What is said where the record holds no stack at `place`: a step it passed was dropped, one it has
 * not reached is to come.
 */
function noStackWords(record: ReturnType<typeof recordOf>, place: StackPlace | undefined): string {
  const isGone = place !== undefined && 'at' in place && wasTold(record, place.at);
  return isGone ? STEPS_GONE : NO_RECORD;
}

/**
 * The stack of `ran` as it stands, or looking back, as it stood at the place of `then`; and what is
 * said with none to show. Which of its frames a line waits for is said by the `paths` shown.
 */
export function useStackThere(
  session: Pick<BaseSession, 'command' | 'now'>,
  ran: RanBy | undefined,
  then: { readonly place: Place | undefined } | undefined,
  paths: PathsShown,
): { readonly stack: StackShown | undefined; readonly none: string } {
  const { now } = session;
  const record = ran && recordOf(now, ran);
  const stood = useStoodPlace(session, ran, then?.place);
  const standing = ran && standingPlace(standingOf(ran, now), record?.last);
  const place = then === undefined ? standing : stood?.at;
  const read = useStack(session, ran, place, paths);
  // Looking back, the stack is read where the line stood on began.
  const stands = then === undefined && ran ? lastMomentOf(now.moments, streamOf(ran)) : undefined;
  const stack = read && { ...read, at: stands?.site };
  const isAsked =
    place === undefined ? then?.place !== undefined && stood === undefined : stack === undefined;
  return { stack, none: isAsked ? READING : noStackWords(record, place) };
}
