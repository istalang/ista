/**
 * One step as a stream holds it (stream-steps.ts): the event that is the step, what was told
 * after it until the next, and what the steps dropped from between it and the next one held did.
 */

import { applied, type Following, type Frames, type StepEvent } from './calls-held.ts';
import { type CallsLost, copiedLost, lostEvents } from './calls-lost.ts';

/** Where an event stands among all its stream was told, `restored` ones counted. */
export interface ToldAt<Event> {
  readonly event: Event;
  readonly at: number;
}

/** What the steps dropped from between a step and the next one held did, up to the event `through`. */
interface Lost {
  readonly calls: CallsLost;
  through: number;
}

export interface Step extends ToldAt<StepEvent> {
  readonly step: number;
  readonly following: ToldAt<Following>[];
  lost: Lost | undefined;
}

/** A copy of `step` its holder may change. */
export const copiedStep = (step: Step): Step => ({
  ...step,
  following: [...step.following],
  lost: step.lost && { ...step.lost, calls: copiedLost(step.lost.calls) },
});

/** What was told from `step` to the next one held, itself left out: what followed it, then what dropped steps did. */
export function* toldAfter({ following, lost }: Step): Generator<StepEvent | Following> {
  for (const { event } of following) {
    yield event;
  }
  yield* lostEvents(lost?.calls);
}

/**
 * `frames`, the calls as `from` began, as they stand as `to` begins, `steps` being the steps held
 * after `from` (all of them with none): each applied with what was told after it. A frame `to`
 * ends stays; with no `to`, how they stand after them all.
 */
export function advanced(
  frames: Frames,
  from: Step | undefined,
  steps: Iterable<Step>,
  to: Step | undefined,
): void {
  if (from !== undefined) {
    if (from === to) {
      return;
    }
    // Its own event is applied already, but for the frame it ends.
    if (from.event.kind === 'return' || from.event.kind === 'unwound') {
      applied(frames, from.event);
    }
    for (const event of toldAfter(from)) {
      applied(frames, event);
    }
  }
  for (const step of steps) {
    applied(frames, step.event, step === to ? 'stays' : 'leaves');
    if (step === to) {
      return;
    }
    for (const event of toldAfter(step)) {
      applied(frames, event);
    }
  }
}
