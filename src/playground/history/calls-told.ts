/**
 * Who called whom in a stream, read off the steps held of it: the one reading of its calls, for
 * where a step lands (stepping.ts) and the line a call that ended leaves stood on (lines.ts).
 */

import type { CodeOwner } from '../../foundation/language/names/code-owner.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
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

/** Where a caller neither running nor held ended: before every step held. */
const BEFORE_ALL = Number.NEGATIVE_INFINITY;

/** What steps alone tell of their calls: who made each, whose it is, and the step each ended at. */
interface Told {
  readonly told: ReadonlyMap<number, number | undefined>;
  readonly whose: ReadonlyMap<number, CodeOwner>;
  readonly ends: ReadonlyMap<number, number>;
}

const tolds = new WeakMap<readonly StepOutline[], Told>();

/**
 * The calls `steps` tell, read once for the array: a stream that waits is asked a stack at every
 * place looked at, of tens of thousands of steps that are the same ones (statement-record.ts,
 * `outline`).
 */
const toldIn = (steps: readonly StepOutline[]): Told =>
  memo(tolds, steps, () => {
    const calls = steps.flatMap((step) => (step.kind === 'call' ? [step] : []));
    return {
      told: new Map(calls.map(({ frame, parent }) => [frame, parent] as const)),
      whose: new Map(calls.map(({ frame, whose }) => [frame, whose])),
      ends: new Map(
        steps.flatMap(({ kind, frame, step }) =>
          kind === 'return' || kind === 'unwound' ? [[frame, step]] : [],
        ),
      ),
    };
  });

/**
 * What `stack` adds to the calls `held` tells: the caller each chain that runs out is hung under,
 * and the callers that ended before every step held. None where every chain is whole, which most are.
 */
function hungBy(
  stack: readonly FrameOf[],
  { told, ends }: Told,
): {
  readonly hung: ReadonlyMap<number, number | undefined>;
  readonly endedBefore: ReadonlySet<number>;
} {
  const hung = new Map<number, number | undefined>();
  const endedBefore = new Set<number>();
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
      hung.set(last, stack[at + 1]?.frame);
      if (last !== frame && !ends.has(last)) {
        endedBefore.add(last);
      }
    }
  }
  return { hung, endedBefore };
}

/**
 * The calls `steps` tell, with those `stack` holds of frames whose calls were dropped, laid over
 * them: nothing told is copied where the stack adds nothing.
 *
 * - **A call held says who made it,** also one that ended since: a step back still lands on the
 *   line of a caller that returned first (stepping.ts).
 * - **Where the calls held of a running frame's callers run out,** at one whose own call was
 *   dropped, the chain goes on at the caller the stack hangs that frame under: the callers between
 *   ended, or the stack would hold them. Rejected: the stack's caller for every frame it holds,
 *   which forgets a caller that ended while its lines are still held.
 */
export function callsIn(steps: readonly StepOutline[], stack: readonly FrameOf[] = []): CallsTold {
  const held = toldIn(steps);
  const { hung, endedBefore } = hungBy(stack, held);
  const parents = hung.size === 0 ? held.told : new Map([...held.told, ...hung]);
  const stood = stack.filter(({ frame }) => !held.whose.has(frame));
  return {
    parents,
    whose:
      stood.length === 0
        ? held.whose
        : new Map([...stood.map(({ frame, whose }) => [frame, whose] as const), ...held.whose]),
    callersOf: (frame) => callersOf(frame, (at) => parents.get(at)),
    endOf: (frame) =>
      held.ends.get(frame) ?? (endedBefore.has(frame) ? BEFORE_ALL : Number.POSITIVE_INFINITY),
  };
}
