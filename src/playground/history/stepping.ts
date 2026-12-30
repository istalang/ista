/**
 * Where each step of a debugger lands in one stream's record (docs/arch/playground.md, Stepping):
 * the one home of the rule, for what already ran and for what a step lets run alike.
 *
 * - **Over, back and out go by the frame stood in and its callers,** so what a line calls is run
 *   whole. From the person's own frame a library's caller is passed: a block of theirs that a
 *   library called is left for the line of theirs that called the library. From a library's
 *   frame, every caller counts.
 * - **Callers are read off the calls told,** never off the stack alone, which loses the callers of
 *   what a function handed on once that function returned. A frame that ended before the one it
 *   called is no caller to go out to: it gave another's future back without waiting for it, as the
 *   block that begins a context does at the context's first wait. Out goes past it, to whoever
 *   waits. Where nobody does, over from its own line goes on into what it handed on.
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

/** What the steps held of a stream tell of its calls. */
interface Calls {
  /** The frame each frame was called in. */
  readonly parents: ReadonlyMap<number, number | undefined>;
  readonly whose: ReadonlyMap<number, CodeOwner>;
  /** The step each frame ended at; after every step for one that has not. */
  readonly endOf: (frame: number) => number;
}

/** The calls `steps` tell, with those `stack` holds of frames whose calls were dropped. */
function callsIn(steps: readonly StepOutline[], stack: readonly FrameOf[]): Calls {
  const calls = steps.flatMap((step) => (step.kind === 'call' ? [step] : []));
  const ends = new Map(
    steps.flatMap(({ kind, frame, step }) =>
      kind === 'return' || kind === 'unwound' ? [[frame, step]] : [],
    ),
  );
  return {
    parents: new Map<number, number | undefined>([
      ...stack.map(({ frame }, at) => [frame, stack[at + 1]?.frame] as const),
      ...calls.map(({ frame, parent }) => [frame, parent] as const),
    ]),
    whose: new Map([...stack, ...calls].map(({ frame, whose }) => [frame, whose])),
    endOf: (frame) => ends.get(frame) ?? Number.POSITIVE_INFINITY,
  };
}

/** The frames that led to `own`, the nearest first. */
function leadingTo(own: number, { parents }: Calls): readonly number[] {
  const above: number[] = [];
  for (let at = parents.get(own); at !== undefined; at = parents.get(at)) {
    above.push(at);
  }
  return above;
}

/** Whether `caller` is a frame a step from `own` goes on in: the person's, or a library's from a library's. */
const counts = (own: number, caller: number, { whose }: Calls): boolean =>
  whose.get(caller) === 'author' ||
  (whose.get(own) === 'library' && whose.get(caller) === 'library');

/** The frame waiting for `own` and what it waits for, the last to end between them; none where none does. */
function waitedBy(
  own: number,
  calls: Calls,
): { readonly caller: number; readonly called: number } | undefined {
  let called = own;
  for (const frame of leadingTo(own, calls)) {
    // One that ended first waits for nothing.
    if (calls.endOf(frame) >= calls.endOf(called)) {
      if (counts(own, frame, calls)) {
        return { caller: frame, called };
      }
      called = frame;
    }
  }
  return undefined;
}

/** The frames of `stack` some line waits for, by the steps held of its stream. */
export function framesWaitedFor(
  stack: readonly FrameOf[],
  steps: readonly StepOutline[],
): ReadonlySet<number> {
  const calls = callsIn(steps, stack);
  return new Set(
    stack.map(({ frame }) => frame).filter((frame) => waitedBy(frame, calls) !== undefined),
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

function back(
  lines: readonly LineOf<StepOutline>[],
  standing: Standing,
  frames: ReadonlySet<number>,
): number | undefined {
  const { line: stood } = standing;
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
  const next = lines.filter(({ step }) => step > standing.after);
  const [stoodIn] = standing.stack;
  // Nothing begun yet: the first line there is, the person's where they have one.
  if (stoodIn === undefined) {
    const first = next.find(({ site }) => libraries || site.library !== true) ?? next[0];
    return way === 'back' ? undefined : first?.step;
  }
  const own = stoodIn.frame;
  const calls = callsIn(steps, standing.stack);
  const callers = leadingTo(own, calls).filter((frame) => counts(own, frame, calls));
  if (way === 'back') {
    return back(lines, standing, new Set([own, ...callers]));
  }
  const waited = waitedBy(own, calls);
  // Where nobody waits for it, what it handed on is all that goes on: no call to run whole.
  const handedOn = (waited === undefined ? [...calls.parents] : [])
    .filter(([frame, parent]) => parent === own && calls.endOf(frame) > calls.endOf(own))
    .map(([frame]) => frame);
  const isOwn = new Set([own, ...callers, ...handedOn]);
  const over = () => next.find((line) => isOwn.has(line.frame) && !isStoodOn(standing, line))?.step;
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
    // Called by no line, or left with nothing returned to one: the next line is all there is.
    return waited === undefined || ended?.kind === 'unwound' ? over() : ended?.step;
  }
  return next.find(
    (line) =>
      !isStoodOn(standing, line) &&
      (isOwn.has(line.frame) ||
        ((libraries || line.site.library !== true) && isUnder(calls.parents, line.frame, isOwn))),
  )?.step;
}
