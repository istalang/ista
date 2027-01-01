/**
 * The calls of a stream as they stand at some step (docs/arch/playground.md, The record).
 *
 * - **One function applies what a run told to the calls** (`applied`): a step's event and what
 *   followed it alike, so the state at a step is those applied in the order told.
 * - **A frame whose caller ended hangs under the nearest caller still running,** so a stack is
 *   whole down to what was started at every step. A caller ends before what it called wherever
 *   it gave a future on without awaiting it (the block that begins a context, at its first
 *   wait), and where a run is stopped, each call by itself in no order of who called whom. The
 *   run telling a callee's end before its caller's was rejected: it mends the second alone, a
 *   caller that returned first having really done so. Each frame counts the running ones it
 *   called (`callees`), so only an end that leaves some looks for them.
 */

import type { RecordEvent, Shown } from '../../runtime/observer/record.ts';
import { callersOf } from './callers.ts';

export type RecordEventOf<Kind extends RecordEvent['kind']> = Extract<
  RecordEvent,
  { readonly kind: Kind }
>;

/** An event that is a step. */
export type StepEvent = RecordEventOf<'call' | 'statement' | 'return' | 'unwound'>;

/** What is told between two steps. */
export type Following = RecordEventOf<'set' | 'of'>;

/** A variable written, as told. */
export type Written = RecordEventOf<'set'>;

/** A call running, as it stands at some step. */
export interface FrameHeld {
  readonly frame: number;
  readonly function: number;
  /** The frame that called it; once that one ended, the nearest that called that one and still runs. */
  parent: number | undefined;
  /** What it was given; none for a frame told late, when that may have changed. */
  readonly inputs: readonly Shown[] | undefined;
  /** How many running frames it is the parent of. */
  callees: number;
  /** The instruction of the statement it stands at; none before its first. */
  at: number | undefined;
  /** The instruction of the last call its code wrote since that statement began; none before one. */
  wrote: number | undefined;
  /** What each variable holds, by its position among its function's. */
  readonly variables: Map<number, Shown>;
}

/** The calls running, by frame: each its holder's own, changed as events are applied. */
export type Frames = Map<number, FrameHeld>;

/** A copy of `frames` its holder may change. */
export const copied = (frames: Frames): Frames =>
  new Map(
    [...frames].map(([frame, held]) => [frame, { ...held, variables: new Map(held.variables) }]),
  );

/** Applies `event` to `frames`; a frame it ends stays where `ending` says so. */
export function applied(
  frames: Frames,
  event: StepEvent | Following,
  ending: 'leaves' | 'stays' = 'leaves',
): void {
  switch (event.kind) {
    case 'call': {
      const { frame, function: called, parent, inputs } = event;
      const caller = parent === undefined ? undefined : frames.get(parent);
      if (caller !== undefined) {
        caller.callees += 1;
        caller.wrote = event.at ?? caller.wrote;
      }
      frames.set(frame, {
        frame,
        function: called,
        parent,
        inputs,
        callees: 0,
        at: undefined,
        wrote: undefined,
        variables: new Map(),
      });
      return;
    }
    case 'statement': {
      const held = frames.get(event.frame);
      if (held !== undefined) {
        held.at = event.at;
        held.wrote = undefined;
      }
      return;
    }
    case 'set':
      frames.get(event.frame)?.variables.set(event.variable, event.value);
      return;
    case 'of':
      return;
    default:
      if (ending === 'leaves') {
        left(frames, event.frame);
      }
  }
}

/** The frame `frame` runs no more: what it called and still runs is its caller's now (the banner). */
function left(frames: Frames, frame: number): void {
  const ended = frames.get(frame);
  if (ended === undefined) {
    return;
  }
  frames.delete(frame);
  const caller = ended.parent === undefined ? undefined : frames.get(ended.parent);
  if (caller !== undefined) {
    caller.callees -= 1;
  }
  if (ended.callees === 0) {
    return;
  }
  for (const held of frames.values()) {
    if (held.parent === frame) {
      held.parent = ended.parent;
      if (caller !== undefined) {
        caller.callees += 1;
      }
    }
  }
}

/**
 * `frame` of `frames`, then each that called it, each its holder's own; none where `frames`
 * holds no such frame.
 */
export function chainFrom(frames: Frames, frame: number): readonly FrameHeld[] | undefined {
  const stack: FrameHeld[] = [];
  for (const each of [frame, ...callersOf(frame, (at) => frames.get(at)?.parent)]) {
    const held = frames.get(each);
    if (held === undefined) {
      break;
    }
    stack.push({ ...held, variables: new Map(held.variables) });
  }
  return stack.length === 0 ? undefined : stack;
}
