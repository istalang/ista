/**
 * Where each step of a debugger lands in one stream's record (docs/arch/playground.md, Stepping):
 * the one home of the rule, for what already ran and for what a step lets run alike.
 *
 * - **Over, back and out go by the frame stood in and its callers,** so what a line calls is run
 *   whole. From the person's own frame a library's caller is passed: a block of theirs that a
 *   library called is left for the line of theirs that called the library. From a library's
 *   frame, every caller counts.
 * - **A frame that ended before the one it called is no caller** (`left`): it gave another's future
 *   back without waiting for it, as the block that begins a context does at the context's first
 *   wait, so nothing returns to it, nor through it: the record holds none of its callers once it
 *   ended, so what it called is called by no line, wherever in it one stands. Over from its own line goes on into what it called.
 * - **Into goes by all a frame leads to** as well: the first line begun under it, a library's only
 *   where asked (`libraries`) or stood in, so a block of the person's that a library calls is
 *   entered all the same. With none to enter it is the next line, as over.
 * - **Out lands as the call ends,** on the line that made it (lines.ts), the call's work done.
 * - **No step stays on its line:** what one line runs over and over (a loop written on it, a
 *   block called for each item) is one line to go over, and one to come back to, where it began.
 * - **A wait is no stop of its own:** the line awaited on is, before and after.
 * - None where the record holds no such line, yet or any more.
 */

import type { CodeOwner } from '../../foundation/language/names/code-owner.ts';
import { isSameLine, type LineOf, linesOf, type StepOutline } from './lines.ts';

/** The ways of stepping that stay in a stream. */
export type StepWay = 'back' | 'over' | 'into' | 'out';

/** A frame of a stack, innermost first, with whose the function called is. */
export interface FrameOf {
  readonly frame: number;
  readonly whose: CodeOwner;
  /** It ended before the frame it called did: nothing returns to it (the banner). */
  readonly left?: true;
}

/** Where each frame of `steps` ended, by the step that ended it. */
const endsOf = (steps: readonly StepOutline[]): ReadonlyMap<number, number> =>
  new Map(
    steps.flatMap(({ kind, frame, step }) =>
      kind === 'return' || kind === 'unwound' ? [[frame, step]] : [],
    ),
  );

/** `stack` with each frame `left` that is, as `steps`, all that are held of its stream, tell. */
export function withLeft<Frame extends FrameOf>(
  stack: readonly Frame[],
  steps: readonly StepOutline[],
): readonly Frame[] {
  const ends = endsOf(steps);
  // The latest end of a frame and all it leads to; none yet is after every step.
  let latest = 0;
  return stack.map((frame) => {
    const end = ends.get(frame.frame) ?? Number.POSITIVE_INFINITY;
    const isLeft = end < latest;
    latest = Math.max(latest, end);
    return isLeft ? { ...frame, left: true } : frame;
  });
}

/** Where a stream is stood in, among its steps. */
export interface Standing {
  /** The line stood on; none where it has begun none. */
  readonly line: LineOf<StepOutline> | undefined;
  /** The last step that ran by then: what is after it is still to come. */
  readonly after: number;
  /** The stack at that line, innermost first. */
  readonly stack: readonly FrameOf[];
}

/** The frames a step over goes on in: the one stood in, then its callers (the banner). */
function framesGoneOn(stack: readonly FrameOf[]): readonly number[] {
  const [own, ...callers] = stack;
  if (own === undefined) {
    return [];
  }
  const counts = ({ whose }: FrameOf) =>
    whose === 'author' || (own.whose === 'library' && whose === 'library');
  return [own.frame, ...callers.filter(counts).map(({ frame }) => frame)];
}

/** The frame whose line the innermost of `stack` goes out to; none where no line waits for it. */
function callerOf(stack: readonly FrameOf[]): number | undefined {
  const cut = stack.findIndex(({ left }) => left === true);
  const [, caller] = framesGoneOn(cut < 0 ? stack : stack.slice(0, cut));
  return caller;
}

/** Whether the innermost of `stack` was called by a line there is to go back to. */
export const hasCaller = (stack: readonly FrameOf[]): boolean => callerOf(stack) !== undefined;

/** The frames `own` called that went on after it ended (the banner). */
function handedTo(own: number, steps: readonly StepOutline[]): readonly number[] {
  const ends = endsOf(steps);
  const end = ends.get(own);
  return end === undefined
    ? []
    : steps.flatMap((step) =>
        step.kind === 'call' &&
        step.parent === own &&
        (ends.get(step.frame) ?? Number.POSITIVE_INFINITY) > end
          ? [step.frame]
          : [],
      );
}

/** The step out of the innermost of `standing`'s stack, to the line that called it. */
function out(steps: readonly StepOutline[], { stack, after }: Standing, caller: number) {
  // What the caller waits for: the frame stood in, or the library's call that led to it.
  const inside = stack.slice(
    0,
    stack.findIndex(({ frame }) => frame === caller),
  );
  const called = inside.findLast(({ left }) => left !== true);
  return steps.find(
    ({ step, frame, kind }) =>
      step > after && frame === called?.frame && (kind === 'return' || kind === 'unwound'),
  );
}

/** Whether `line` is the one stood on, begun again. */
const isStoodOn = ({ line: stood }: Standing, line: LineOf<StepOutline>): boolean =>
  stood !== undefined && stood.frame === line.frame && isSameLine(line.site, stood.site);

/** Whether the frame `frame` runs under one of `above`, by the calls told. */
function isUnder(
  parents: ReadonlyMap<number, number | undefined>,
  frame: number,
  above: ReadonlySet<number>,
): boolean {
  for (let at: number | undefined = frame; at !== undefined; at = parents.get(at)) {
    if (above.has(at)) {
      return true;
    }
  }
  return false;
}

function back(lines: readonly LineOf<StepOutline>[], standing: Standing): number | undefined {
  const { line: stood } = standing;
  const frames = new Set(framesGoneOn(standing.stack));
  const before = lines.filter(({ step, frame }) => step < (stood?.step ?? 0) && frames.has(frame));
  const last = before.findLastIndex((line) => !isStoodOn(standing, line));
  const landed = before[last];
  if (landed === undefined) {
    return undefined;
  }
  // Where that line was first begun, of the times it ran in a row.
  const other = before
    .slice(0, last)
    .findLastIndex((line) => line.frame !== landed.frame || !isSameLine(line.site, landed.site));
  return before[other + 1]?.step;
}

/** The step `way` lands on from `standing`, among `steps`; none where none is held. */
export function stepLanded(
  steps: readonly StepOutline[],
  standing: Standing,
  way: StepWay,
  libraries: boolean,
): number | undefined {
  const lines = linesOf(steps);
  if (way === 'back') {
    return back(lines, standing);
  }
  const goesOn = framesGoneOn(standing.stack);
  const [own] = goesOn;
  const next = lines.filter(({ step }) => step > standing.after);
  // Nothing begun yet: the first line there is, the person's where they have one.
  if (own === undefined) {
    return (next.find(({ site }) => libraries || site.library !== true) ?? next[0])?.step;
  }
  const isOwn = new Set([...goesOn, ...handedTo(own, steps)]);
  const over = () => next.find((line) => isOwn.has(line.frame) && !isStoodOn(standing, line))?.step;
  if (way === 'over') {
    return over();
  }
  if (way === 'out') {
    const caller = callerOf(standing.stack);
    const ended = caller === undefined ? undefined : out(steps, standing, caller);
    // Called by no line, or left with nothing returned to one: the next line is all there is.
    return caller === undefined || ended?.kind === 'unwound' ? over() : ended?.step;
  }
  const parents = new Map(
    steps.flatMap((step) => (step.kind === 'call' ? [[step.frame, step.parent]] : [])),
  );
  return next.find(
    (line) =>
      !isStoodOn(standing, line) &&
      (isOwn.has(line.frame) ||
        ((libraries || line.site.library !== true) && isUnder(parents, line.frame, isOwn))),
  )?.step;
}
