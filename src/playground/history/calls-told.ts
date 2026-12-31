/**
 * Who called whom in a stream, read off the steps held of it: the one reading of its calls, for
 * where a step lands (stepping.ts) and the line a call that ended leaves stood on (lines.ts).
 */

import type { CodeOwner } from '../../foundation/language/names/code-owner.ts';
import { callersOf } from '../record/callers.ts';
import type { StepOutline } from './lines.ts';

/** A frame of a stack, innermost first, with whose the function called is. */
export interface FrameOf {
  readonly frame: number;
  readonly whose: CodeOwner;
}

/** What the steps held of a stream tell of its calls. */
export interface CallsTold {
  /** The frame each frame was called in. */
  readonly parents: ReadonlyMap<number, number | undefined>;
  readonly whose: ReadonlyMap<number, CodeOwner>;
  /** The frames that led to `frame`, the nearest first. */
  readonly callersOf: (frame: number) => Iterable<number>;
  /** The step each frame ended at; after every step for one that has not. */
  readonly endOf: (frame: number) => number;
}

/** The calls `steps` tell, with those `stack` holds of frames whose calls were dropped. */
export function callsIn(steps: readonly StepOutline[], stack: readonly FrameOf[] = []): CallsTold {
  const calls = steps.flatMap((step) => (step.kind === 'call' ? [step] : []));
  const ends = new Map(
    steps.flatMap(({ kind, frame, step }) =>
      kind === 'return' || kind === 'unwound' ? [[frame, step]] : [],
    ),
  );
  const parents = new Map<number, number | undefined>([
    ...stack.map(({ frame }, at) => [frame, stack[at + 1]?.frame] as const),
    ...calls.map(({ frame, parent }) => [frame, parent] as const),
  ]);
  return {
    parents,
    whose: new Map([...stack, ...calls].map(({ frame, whose }) => [frame, whose])),
    callersOf: (frame) => callersOf(frame, (at) => parents.get(at)),
    endOf: (frame) => ends.get(frame) ?? Number.POSITIVE_INFINITY,
  };
}
