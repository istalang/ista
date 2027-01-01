/**
 * The steps a stream holds, read a stretch at a time (stream-steps.ts `read`): each with the
 * function its frame is a call of, and each statement with what it wrote and when it was over.
 *
 * - **A statement's writes are its frame's, from it to that frame's next statement or end,**
 *   calls it made between them included: a call's result is written after the call returned
 *   (`const id = await …`, once answered), many steps on.
 * - **So a statement says the step that ended it** (`over`): until a page stands there, the
 *   statement had not written all it is read with. The page finding that from the shape of the
 *   steps was rejected: a second rule of what a statement is, in the reader least able to keep it.
 * - **A statement ended by a step dropped** is over from the number after the step held before
 *   that one: the dropped step's own number is gone, and no step held stands between the two.
 */

import type { Following, Frames, StepEvent, Written } from './calls-held.ts';
import { type Step, toldAfter } from './step-held.ts';

/**
 * A step as read: its number, the function its frame is a call of (none for a frame whose call
 * the stream lost), the function whose code wrote it where it is a call written (`writtenIn`, its
 * caller's), what the statement it is wrote, in the order written, and the step that ended that
 * statement: the next of its frame, a statement or its end; none while it is open.
 */
export interface StepRead {
  readonly step: number;
  readonly event: StepEvent;
  readonly function: number | undefined;
  readonly writtenIn: number | undefined;
  readonly changed: readonly Written[];
  readonly over: number | undefined;
}

/** A statement being read, open until its frame's next step. */
interface Open {
  readonly step: number;
  readonly event: StepEvent;
  readonly function: number | undefined;
  readonly writtenIn: number | undefined;
  readonly changed: Written[];
  over: number | undefined;
}

/** What a read knows of the frames as it goes through the steps. */
interface Known {
  /** By frame: the function it is a call of. */
  readonly called: Map<number, number>;
  /** By frame: the statement read that it stands at, which its writes are of. */
  readonly open: Map<number, Open>;
}

/** `known` once `event` was told, at the step `at` or among those dropped before it. */
function noted({ called, open }: Known, event: StepEvent | Following, at: number): void {
  if (event.kind === 'call') {
    called.set(event.frame, event.function);
  } else if (event.kind === 'set') {
    open.get(event.frame)?.changed.push(event);
  } else if (event.kind !== 'of') {
    const ended = open.get(event.frame);
    if (ended !== undefined) {
      ended.over = at;
      open.delete(event.frame);
    }
  }
}

/** The function whose code wrote the call `event` tells, by what is `known` of its caller; none for any other event. */
const writtenIn = ({ called }: Known, event: Step['event']): number | undefined =>
  event.kind === 'call' && event.at !== undefined && event.parent !== undefined
    ? called.get(event.parent)
    : undefined;

/**
 * Of `steps`, a stream's in the order told, whose calls stood as `before` says before them, those
 * numbered `from` to `to`, both among them (the banner).
 */
export function stepsRead(
  steps: Iterable<Step>,
  before: Frames,
  from: number,
  to: number,
): readonly StepRead[] {
  const read: Open[] = [];
  const known: Known = {
    called: new Map([...before].map(([frame, held]) => [frame, held.function])),
    open: new Map(),
  };
  for (const held of steps) {
    const { step, event } = held;
    if (step > to && known.open.size === 0) {
      break;
    }
    noted(known, event, step);
    if (step >= from && step <= to) {
      const called = known.called.get(event.frame);
      const begun: Open = {
        step,
        event,
        function: called,
        writtenIn: writtenIn(known, event),
        changed: [],
        over: undefined,
      };
      read.push(begun);
      if (event.kind === 'statement') {
        known.open.set(event.frame, begun);
      }
    }
    for (const after of toldAfter(held)) {
      noted(known, after, step + 1);
    }
  }
  return read;
}
