/**
 * What steps a stream holds no more did to its calls (docs/arch/playground.md, The record).
 *
 * **Steps dropped from between two held leave what they did, never themselves** (`CallsLost`):
 *   for each frame they touched, the call that began it, the statement it last stood at and each
 * variable as last written, kept as the events that said so; a frame that began and ended among
 * them leaves nothing. So it grows with the calls running, never with the steps dropped, and it
 * is read back as events (`lostEvents`): that is how it is applied to the calls, taken into
 * another, and read for what a statement wrote.
 * **A call left by its caller among them is its caller's caller's** (calls-held.ts says why), so
 * the call kept names a frame that is still there: the caller's own, where that began among them
 * too, and else the caller is read as ended after every call, for the calls held to hand its
 * callees on.
 * Rejected: the calls as they stood after the dropped steps, whole, beside each gap: a copy of
 * every frame per gap, where a library calling the author's code back in a loop makes a gap per
 * step held.
 */

import type { Following, RecordEventOf, StepEvent, Written } from './calls-held.ts';

/** What dropped steps did to one frame (the banner). */
interface FrameLost {
  /** The call that began it, where it began among them. */
  call: RecordEventOf<'call'> | undefined;
  /** How many calls kept here name it as their parent. */
  callees: number;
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
  callees: 0,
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
    case 'call':
      lost.set(frame, touched({ call: event }));
      counted(lost, event.parent, 1);
      return;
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
        lost.set(frame, touched({ ended: true, callees: held?.callees ?? 0 }));
      } else {
        lost.delete(frame);
        counted(lost, held.call.parent, -1);
        handedOn(lost, held, held.call);
      }
  }
}

/** The frame `parent` of `lost` has `change` more calls naming it. */
function counted(lost: CallsLost, parent: number | undefined, change: number): void {
  const held = parent === undefined ? undefined : lost.get(parent);
  if (held !== undefined) {
    held.callees += change;
  }
}

/** The calls kept in `lost` that `ended` made, begun by `call`, are its caller's now. */
function handedOn(lost: CallsLost, ended: FrameLost, call: RecordEventOf<'call'>): void {
  if (ended.callees === 0) {
    return;
  }
  const { parent } = call;
  for (const held of lost.values()) {
    if (held.call?.parent === call.frame) {
      // Where the ended caller's code wrote it (`at`) is no place in the code of the one it is
      // handed to, which a frame would else be read as standing on.
      const { parent: _, at: __, ...own } = held.call;
      held.call = parent === undefined ? own : { ...own, parent };
      counted(lost, parent, 1);
    }
  }
}

/**
 * `lost` as events that do what the dropped steps did. A frame that ended among them reads as
 * unwound: how it ended, and with what, left with its step; and after every call, some of which
 * it made (the banner).
 */
export function* lostEvents(lost: CallsLost | undefined): Generator<StepEvent | Following> {
  const held = [...(lost ?? [])];
  for (const [, { call, statement, sets, ended }] of held) {
    if (!ended) {
      yield* call === undefined ? [] : [call];
      yield* statement === undefined ? [] : [statement];
      yield* sets.values();
    }
  }
  for (const [frame, { ended }] of held) {
    if (ended) {
      yield { kind: 'unwound', frame };
    }
  }
}

/** A copy of `lost` its holder may change. */
export const copiedLost = (lost: CallsLost): CallsLost =>
  new Map([...lost].map(([frame, held]) => [frame, { ...held, sets: new Map(held.sets) }]));
