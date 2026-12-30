/**
 * The calls of a stream as they stand at some step (docs/arch/playground.md, The record).
 *
 * **One function applies what a run told to the calls** (`applied`): a step's event and what
 * followed it alike, so the state at a step is those applied in the order told.
 */

import type { CodeOwner } from '../../../foundation/language/names/code-owner.ts';
import type { RecordEvent, Shown } from '../../../runtime/run/compiled/recording/events.ts';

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
  readonly parent: number | undefined;
  readonly whose: CodeOwner;
  /** The instruction of the statement it stands at; none before its first. */
  at: number | undefined;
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
      const { frame, function: called, parent, whose } = event;
      frames.set(frame, {
        frame,
        function: called,
        parent,
        whose,
        at: undefined,
        variables: new Map(),
      });
      return;
    }
    case 'statement': {
      const held = frames.get(event.frame);
      if (held !== undefined) {
        held.at = event.at;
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
        frames.delete(event.frame);
      }
  }
}

/** `frame` of `frames`, then each that called it; none where `frames` holds no such frame. */
export function chainFrom(frames: Frames, frame: number): readonly FrameHeld[] | undefined {
  const stack: FrameHeld[] = [];
  let held = frames.get(frame);
  while (held !== undefined && !stack.includes(held)) {
    stack.push(held);
    held = held.parent === undefined ? undefined : frames.get(held.parent);
  }
  return stack.length === 0 ? undefined : stack;
}
