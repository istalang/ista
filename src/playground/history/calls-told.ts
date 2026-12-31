/**
 * Who called whom in a stream, read off the steps held of it: the one reading of its calls, for
 * where a step lands (stepping.ts) and the line a call that ended leaves stood on (lines.ts).
 */

import { callersOf } from '../record/callers.ts';
import type { StepOutline } from './lines.ts';

/** A frame of a stack, innermost first, with the function called by its name, which begins with its module's path. */
export interface FrameOf {
  readonly frame: number;
  readonly function: string;
}

/** What the steps held of a stream tell of its calls. */
export interface CallsTold {
  /** The frame each frame was called in. */
  readonly parents: ReadonlyMap<number, number | undefined>;
  /** The function each frame is a call of, by its name. */
  readonly functions: ReadonlyMap<number, string>;
  /** The frames that led to `frame`, the nearest first. */
  readonly callersOf: (frame: number) => Iterable<number>;
  /** The step each frame ended at; after every step for one that has not. */
  readonly endOf: (frame: number) => number;
}

/** Where a caller neither running nor held ended: before every step held. */
const BEFORE_ALL = Number.NEGATIVE_INFINITY;

/**
 * The calls `steps` tell, with those `stack` holds of frames whose calls were dropped.
 *
 * - **A call held says who made it,** also one that ended since: a step back still lands on the
 *   line of a caller that returned first (stepping.ts).
 * - **Where the calls held of a running frame's callers run out,** at one whose own call was
 *   dropped, the chain goes on at the caller the stack hangs that frame under: the callers between
 *   ended, or the stack would hold them. Rejected: the stack's caller for every frame it holds,
 *   which forgets a caller that ended while its lines are still held.
 */
export function callsIn(steps: readonly StepOutline[], stack: readonly FrameOf[] = []): CallsTold {
  const calls = steps.flatMap((step) => (step.kind === 'call' ? [step] : []));
  const ends = new Map(
    steps.flatMap(({ kind, frame, step }) =>
      kind === 'return' || kind === 'unwound' ? [[frame, step]] : [],
    ),
  );
  const told = new Map(calls.map(({ frame, parent }) => [frame, parent] as const));
  const parents = new Map(told);
  const running = new Set(stack.map(({ frame }) => frame));
  for (const [at, { frame }] of stack.entries()) {
    // The last of its callers told, up to one still running: most often the first.
    let last = frame;
    for (const caller of callersOf(frame, (of) => told.get(of))) {
      last = caller;
      if (running.has(caller)) {
        break;
      }
    }
    // Told up to a caller still running, or to what was started: the chain is whole.
    const isWhole = (last !== frame && running.has(last)) || told.has(last);
    if (!isWhole) {
      parents.set(last, stack[at + 1]?.frame);
      if (last !== frame && !ends.has(last)) {
        ends.set(last, BEFORE_ALL);
      }
    }
  }
  return {
    parents,
    functions: new Map([...stack, ...calls].map((each) => [each.frame, each.function])),
    callersOf: (frame) => callersOf(frame, (at) => parents.get(at)),
    endOf: (frame) => ends.get(frame) ?? Number.POSITIVE_INFINITY,
  };
}
