/**
 * What steps a stream holds no more did to its calls (docs/arch/playground.md, The record).
 *
 * **Steps dropped from between two held leave what they did, never themselves** (`CallsLost`):
 *   for each frame they touched, the call that began it, the statement it last stood at and each
 * variable as last written, kept as the events that said so; a frame that began and ended among
 * them leaves nothing. So it grows with the calls running, never with the steps dropped, and it
 * is read back as events (`lostEvents`): that is how it is applied to the calls, taken into
 * another, and read for what a statement wrote.
 * Rejected: the calls as they stood after the dropped steps, whole, beside each gap: a copy of
 * every frame per gap, where a library calling the author's code back in a loop makes a gap per
 * step held.
 */

import type { Following, RecordEventOf, StepEvent, Written } from './calls-held.ts';

/** What dropped steps did to one frame (the banner). */
interface FrameLost {
  /** The call that began it, where it began among them: without what it was given. */
  readonly call: RecordEventOf<'call'> | undefined;
  readonly statement: RecordEventOf<'statement'> | undefined;
  /** By variable, in the order last written. */
  readonly sets: Map<number, Written>;
  /** Whether it ended among them, having begun before them. */
  readonly ended: boolean;
}

/** What steps dropped from between two held did to the calls, by frame. */
export type CallsLost = Map<number, FrameLost>;

const touched = (given: Partial<FrameLost>): FrameLost => ({
  call: undefined,
  statement: undefined,
  sets: new Map(),
  ended: false,
  ...given,
});

/** Takes `event`, the next told of the steps dropped, into `lost`. */
export function lose(lost: CallsLost, event: StepEvent | Following): void {
  const { frame } = event;
  const held = lost.get(frame);
  switch (event.kind) {
    case 'call': {
      const { inputs: _, ...call } = event;
      lost.set(frame, touched({ call }));
      return;
    }
    case 'statement':
      lost.set(frame, { ...(held ?? touched({})), statement: event });
      return;
    case 'set': {
      const written = held ?? touched({});
      written.sets.delete(event.variable);
      written.sets.set(event.variable, event);
      lost.set(frame, written);
      return;
    }
    case 'of':
      return;
    default:
      if (held?.call === undefined) {
        lost.set(frame, touched({ ended: true }));
      } else {
        lost.delete(frame);
      }
  }
}

/**
 * `lost` as events that do what the dropped steps did. A frame that ended among them reads as
 * unwound: how it ended, and with what, left with its step.
 */
export function* lostEvents(lost: CallsLost | undefined): Generator<StepEvent | Following> {
  for (const [frame, { call, statement, sets, ended }] of lost ?? []) {
    if (ended) {
      yield { kind: 'unwound', frame };
    } else {
      yield* call === undefined ? [] : [call];
      yield* statement === undefined ? [] : [statement];
      yield* sets.values();
    }
  }
}

/** A copy of `lost` its holder may change. */
export const copiedLost = (lost: CallsLost): CallsLost =>
  new Map([...lost].map(([frame, held]) => [frame, { ...held, sets: new Map(held.sets) }]));
