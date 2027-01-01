/**
 * Who called whom in a stream, read off the steps held of it: the one reading of its calls, for
 * where a step lands (stepping.ts) and the stand a call that ended leaves stood on (stands.ts).
 */

import { memo } from '../../../foundation/structures/memo/index.ts';
import { callersOf } from '../../record/callers.ts';
import type { StepOutline } from './stands.ts';

/** A frame of a stack, innermost first, with the function called by its name, which begins with its module's path. */
export interface FrameOf {
  readonly frame: number;
  readonly function: string;
}

/** What the steps held of a stream tell of its calls. */
export interface CallsTold {
  /** The frames called in `frame`, in the order told. */
  readonly calledIn: (frame: number) => readonly number[];
  /** The function `frame` is a call of, by its name; none for a frame nothing held tells. */
  readonly functionOf: (frame: number) => string | undefined;
  /** The frames that led to `frame`, the nearest first. */
  readonly callersOf: (frame: number) => Iterable<number>;
  /** The step each frame ended at; after every step for one that has not. */
  readonly endOf: (frame: number) => number;
}

/** The calls as the steps alone tell them, each by its frame. */
interface CallsRead {
  readonly parents: ReadonlyMap<number, number | undefined>;
  readonly functions: ReadonlyMap<number, string>;
  readonly ends: ReadonlyMap<number, number>;
}

/** By the steps, which never change: a stack at each place of a drag asks of the same tens of thousands. */
const callsOf = new WeakMap<readonly StepOutline[], CallsRead>();

function callsRead(steps: readonly StepOutline[]): CallsRead {
  const parents = new Map<number, number | undefined>();
  const functions = new Map<number, string>();
  const ends = new Map<number, number>();
  for (const step of steps) {
    if (step.kind === 'call') {
      parents.set(step.frame, step.parent);
      functions.set(step.frame, step.function);
    } else if (step.kind !== 'statement') {
      ends.set(step.frame, step.step);
    }
  }
  return { parents, functions, ends };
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
  const told = memo(callsOf, steps, () => callsRead(steps));
  /** What the stack adds, laid over what the steps tell: who called a frame, and when it ended. */
  const parents = new Map<number, number | undefined>();
  const ends = new Map<number, number>();
  const running = new Map(stack.map((each) => [each.frame, each.function]));
  for (const [at, { frame }] of stack.entries()) {
    // The last of its callers told, up to one still running: most often the first.
    let last = frame;
    for (const caller of callersOf(frame, (of) => told.parents.get(of))) {
      last = caller;
      if (running.has(caller)) {
        break;
      }
    }
    // Told up to a caller still running, or to what was started: the chain is whole.
    const isWhole = (last !== frame && running.has(last)) || told.parents.has(last);
    if (!isWhole) {
      parents.set(last, stack[at + 1]?.frame);
      if (last !== frame && !told.ends.has(last)) {
        ends.set(last, BEFORE_ALL);
      }
    }
  }
  const parentOf = (frame: number) =>
    parents.has(frame) ? parents.get(frame) : told.parents.get(frame);
  return {
    // One laid over the steps is told by none of them.
    calledIn: (frame) =>
      [...parents, ...told.parents].flatMap(([called, parent]) =>
        parent === frame ? [called] : [],
      ),
    functionOf: (frame) => told.functions.get(frame) ?? running.get(frame),
    callersOf: (frame) => callersOf(frame, parentOf),
    endOf: (frame) => ends.get(frame) ?? told.ends.get(frame) ?? Number.POSITIVE_INFINITY,
  };
}
