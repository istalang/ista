/**
 * Where each step of a debugger lands in one stream's record (docs/arch/playground.md, Stepping):
 * the one home of the rule, for what already ran and for what a step lets run alike.
 *
 * - **A step goes from stand to stand** (stands.ts): a statement, or a call its author wrote,
 *   stood on in the frame that wrote it. So a line's statements and the calls of one are stepped
 *   one by one, in the order they ran.
 * - **Over, back and out go by the frame stood in and its callers,** so what a stand calls is run
 *   whole, a block handed to a call with it: `xs.map { … }` is one step, however many items. From a frame of code shown (protocol/seen/paths-shown.ts) a caller not shown is passed:
 *   a block of the person's that a library called is left for the line of theirs that called the
 *   library.
 * - **Callers are read off the calls told,** never off the stack alone, which loses the callers of
 *   what a function handed on once that function returned. A frame that ended before the one it
 *   called is no caller to go out to: it gave another's future back without waiting for it, as the
 *   block that begins a context does at the context's first wait. Out goes past it, to whoever
 *   waits. Where nobody does, over from its own line goes on into what it handed on.
 * - **A stand is landed on only where its path is shown:** what a stand shown calls in a path
 *   hidden is run whole. Stood in code not shown (a breakpoint there, a place looked at), every
 *   way goes to the next stand shown wherever it runs, and back to the one before: no frame of
 *   the code stood in is one to go on in.
 * - **Into goes by all a frame leads to** as well: the first stand begun under it, so a block
 *   shown that code not shown calls is entered all the same, and a call stood on is entered where
 *   its code is shown. With none to enter it is the next stand, as over.
 * - **Out lands as the call ends,** on the stand that made it (stands.ts), the call's work done.
 * - **Back, in one stream, is the stand before** in the frame stood in, or in a caller's from a
 *   frame's first; stood past a stand, what it called having stood since (where its call
 *   returned, or a stop after it), that stand about to run. Where a step over really comes
 *   from is not said here: the session finds it by stepping over (session/run/stepping/places-stepped.ts),
 *   and asks this only where no step over comes.
 * - **No step forward stays on its place:** what a frame begins over and over with nothing else
 *   of its own between (a loop's header whose body is empty, or is another frame's) is one
 *   place to go over (history/places.ts keeps it one place, where it began).
 * - **Back into, in one stream, is the last stand of what a stand called** (`lastCalledBy`): of
 *   the frames its frame waits for, as out goes to the one that waits, so out from there comes
 *   back to the stand. Never a frame deeper: that one returned to its own caller, not here.
 * - **A wait is no stop of its own:** the line awaited on is, before and after.
 * - None where the record holds no such line, yet or any more.
 */

import type { StepWay } from '../../protocol/page-commands.ts';
import { isFunctionShown, type PathsShown } from '../../protocol/seen/paths-shown.ts';
import { type CallsTold, callsIn, type FrameOf } from './calls-told.ts';
import { isSameSpot } from './spots.ts';
import { type Stand, type StepOutline, standsShown } from './stands.ts';

/** Where a stream is stood in, among its steps. */
export interface StoodOn {
  /** The stand stood on; none where it has begun none. */
  readonly stand: Stand | undefined;
  /** The last step that ran by then: what is after it is still to come. */
  readonly after: number;
  /** The stack of the frame stood in, innermost first: a call stood on has not begun. */
  readonly stack: readonly FrameOf[];
}

/**
 * Whether `caller` is a frame a step from `own` goes on in: one of code `paths` shows, or any from
 * one of code not shown. A frame whose call is held no more is nobody's known: no step goes on in
 * it, and none is said to come from code not shown.
 */
function counts(
  own: number,
  caller: number,
  { functionOf }: CallsTold,
  paths: PathsShown,
): boolean {
  const [from, into] = [functionOf(own), functionOf(caller)];
  return (
    (into !== undefined && isFunctionShown(paths, into)) ||
    (from !== undefined && !isFunctionShown(paths, from))
  );
}

/** The frame waiting for `own` and what it waits for, the last to end between them; none where none does. */
export function waitedBy(
  own: number,
  calls: CallsTold,
  paths: PathsShown,
): { readonly caller: number; readonly called: number } | undefined {
  let called = own;
  for (const frame of calls.callersOf(own)) {
    // One that ended first waits for nothing.
    if (calls.endOf(frame) >= calls.endOf(called)) {
      if (counts(own, frame, calls, paths)) {
        return { caller: frame, called };
      }
      called = frame;
    }
  }
  return undefined;
}

/** The frames of `stack` some line waits for, by the steps held of its stream and the `paths` shown. */
export function framesWaitedFor(
  stack: readonly FrameOf[],
  steps: readonly StepOutline[],
  paths: PathsShown,
): ReadonlySet<number> {
  const calls = callsIn(steps, stack);
  return new Set(
    stack.map(({ frame }) => frame).filter((frame) => waitedBy(frame, calls, paths) !== undefined),
  );
}

/** Whether `one` and `other` are one spot of one frame: the same begun again. */
export const isBegunAgain = (one: Stand, other: Stand | undefined): boolean =>
  one.frame === other?.frame && isSameSpot(one.site, other.site);

/**
 * The step back lands on from `standing`, among `stands`, in `frames`, the frame stood in and its
 * callers that count: the stand before, where a function's first line is come to from.
 */
function back(
  stands: readonly Stand[],
  { stand: stood, after }: StoodOn,
  frames: ReadonlySet<number>,
): number | undefined {
  // Stood past its stand, what it called having stood since (a call that returned, a stop after
  // one): that stand, about to run, is the place before.
  const isPast =
    stood !== undefined && stands.some(({ step }) => step > stood.step && step <= after);
  const before = stands.filter(({ step, frame }) => step < (stood?.step ?? 0) && frames.has(frame));
  return (isPast ? stood : before.findLast((stand) => !isBegunAgain(stand, stood)))?.step;
}

/** The stand shown before `stand` of its frame, the line its function ran before: none at its first. */
export const standBeforeIn = (
  steps: readonly StepOutline[],
  stand: Stand,
  paths: PathsShown,
): Stand | undefined =>
  standsShown(steps, paths).findLast(
    ({ step, frame }) => frame === stand.frame && step < stand.step,
  );

/**
 * The last stand shown of what returned to the stand `standing` is on by the step `to`: a frame
 * that ended after the stand began, by then, and that its frame waits for, whenever it was begun
 * (a call that gave a future back is awaited by a later line). None where none of code shown did,
 * or what it called goes on still.
 */
export function lastCalledBy(
  steps: readonly StepOutline[],
  { stand, stack }: StoodOn,
  to: number,
  paths: PathsShown,
): number | undefined {
  if (stand === undefined) {
    return undefined;
  }
  const calls = callsIn(steps, stack);
  const isBack = (frame: number): boolean => {
    const end = calls.endOf(frame);
    return end > stand.step && end <= to && waitedBy(frame, calls, paths)?.caller === stand.frame;
  };
  // Of those a line had back one after another, the one that ended last, not the one stood in last.
  const had = standsShown(steps, paths).filter(({ step, frame }) => step <= to && isBack(frame));
  const last = had.reduce((end, { frame }) => Math.max(end, calls.endOf(frame)), -1);
  return had.findLast(({ frame }) => calls.endOf(frame) === last)?.step;
}

/** A way of stepping the rule of one stream says alone; back into is said over the run's streams. */
export type WayInStream = Exclude<StepWay, 'backInto'>;

/** The step `way` lands on from `standing`, among `steps`, by the `paths` shown; none where none is held. */
export function stepLanded(
  steps: readonly StepOutline[],
  standing: StoodOn,
  way: WayInStream,
  paths: PathsShown,
): number | undefined {
  const [stoodIn] = standing.stack;
  const stands = standsShown(steps, paths);
  const next = stands.filter(({ step }) => step > standing.after);
  const isStoodOn = (stand: Stand) => isBegunAgain(stand, standing.stand);
  // Nothing begun yet: the first stand there is to stand on.
  if (stoodIn === undefined) {
    return way === 'back' ? undefined : next[0]?.step;
  }
  // Stood in code not shown: whatever the way, the next stand shown, and back the one before.
  if (!isFunctionShown(paths, stoodIn.function)) {
    const before = stands.findLast(({ step }) => step <= standing.after);
    return (way === 'back' ? before : next[0])?.step;
  }
  const own = stoodIn.frame;
  const calls = callsIn(steps, standing.stack);
  const callers = [...calls.callersOf(own)].filter((frame) => counts(own, frame, calls, paths));
  if (way === 'back') {
    return back(stands, standing, new Set([own, ...callers]));
  }
  const waited = waitedBy(own, calls, paths);
  // Where nobody waits for it, what it handed on is all that goes on: no call to run whole.
  const handedOn = (waited === undefined ? calls.calledIn(own) : []).filter(
    (frame) => calls.endOf(frame) > calls.endOf(own),
  );
  const isOwn = new Set([own, ...callers, ...handedOn]);
  const over = () => next.find((stand) => isOwn.has(stand.frame) && !isStoodOn(stand))?.step;
  if (way === 'over') {
    return over();
  }
  if (way === 'out') {
    const ended = steps.find(
      ({ step, frame, kind }) =>
        step > standing.after &&
        frame === waited?.called &&
        (kind === 'return' || kind === 'unwound'),
    );
    // Called by no stand, or left with nothing returned to one: the next stand is all there is.
    return waited === undefined || ended?.kind === 'unwound' ? over() : ended?.step;
  }
  return next.find(
    (stand) =>
      !isStoodOn(stand) &&
      (isOwn.has(stand.frame) ||
        [...calls.callersOf(stand.frame)].some((frame) => isOwn.has(frame))),
  )?.step;
}
