/**
 * What the futures of a stream's calls are of, by the frame of each call
 * (docs/arch/playground.md, The record).
 *
 * - **What a future is of outlives its call:** a variable holds the future a library call gave long
 *   after that call ended. Each cause is kept by its frame until every step still held was told
 *   after the frame's end (`heldFrom`): a value told while the call ran takes the cause with it as
 *   its step is dropped (`withKnown`), which it is before then, and one told after the call ended
 *   takes it as it is heard (`withEnded`), the cause being final then.
 * - **Of the causes of calls that ended, the last are kept,** as many as a window holds steps: an
 *   author's line held while a library's calls end by the thousand would keep them all, so past
 *   that many a value of that line reads as a future of nothing known.
 *   Rejected: every cause kept for the stream's life, which grows with the run where the windows
 *   were to bound it.
 */

import { LastKept } from '../../../foundation/structures/collections/last-kept.ts';
import type { Shown } from '../../../runtime/run/compiled/recording/events.ts';
import { withParts } from '../../../runtime/run/compiled/recording/shown-parts.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';
import type { Following, StepEvent } from './calls-held.ts';

/** What a frame's future is of, where that was told, and where the frame's end was, once it ended. */
interface Cause {
  readonly of: WaitCause;
  readonly at: number;
  endedAt: number | undefined;
}

/** The causes kept, by frame: their holder's own. */
export type CausesKept = ReadonlyMap<number, Cause>;

/** `value`, each future in it that names a frame saying what `causeOf` gives for that frame. */
function withCauses(value: Shown, causeOf: (frame: number) => WaitCause | undefined): Shown {
  if (value !== null && typeof value === 'object' && value.kind === 'future') {
    const of = value.of ?? (value.frame === undefined ? undefined : causeOf(value.frame));
    return of === undefined ? value : { ...value, of };
  }
  return withParts(value, (part) => withCauses(part, causeOf));
}

const copied = (causes: CausesKept): Map<number, Cause> =>
  new Map([...causes].map(([frame, cause]) => [frame, { ...cause }]));

export class FutureCauses {
  #causes = new Map<number, Cause>();
  /** Those of frames that ended, in the order they ended. */
  readonly #ended: LastKept<number, Cause>;

  /** Causes of which the last `endedKept` of calls that ended are kept. */
  constructor(endedKept: number) {
    this.#ended = new LastKept(endedKept);
  }

  /** The causes as they stand, whole. */
  get kept(): CausesKept {
    return copied(this.#causes);
  }

  /** Stands as `kept` says: whatever it held is dropped. */
  stands(kept: CausesKept): void {
    this.#causes = copied(kept);
    this.#ended.clear();
    const ended = [...this.#causes]
      .filter(([, cause]) => cause.endedAt !== undefined)
      .sort(([, first], [, second]) => (first.endedAt ?? 0) - (second.endedAt ?? 0));
    for (const [frame, cause] of ended) {
      this.#keepEnded(frame, cause);
    }
  }

  /** What the frame `frame`'s future is of, where its code said. */
  of(frame: number): WaitCause | undefined {
    return this.#causes.get(frame)?.of;
  }

  /** Code of `frame` said, at the event `at`, that its future is of `of`. */
  said(frame: number, of: WaitCause, at: number): void {
    this.#causes.set(frame, { of, at, endedAt: undefined });
  }

  /** The frame `frame` ended at the event `at`. */
  ended(frame: number, at: number): void {
    const cause = this.#causes.get(frame);
    if (cause === undefined) {
      return;
    }
    cause.endedAt = at;
    this.#keepEnded(frame, cause);
  }

  #keepEnded(frame: number, cause: Cause): void {
    const dropped = this.#ended.keep(frame, cause);
    if (dropped !== undefined) {
      this.#causes.delete(dropped[0]);
    }
  }

  /** `event`, each value it tells saying what its futures of calls that ended are of. */
  withEnded<Event extends StepEvent | Following>(event: Event): Event {
    if (
      this.#ended.size === 0 ||
      event.kind === 'of' ||
      event.kind === 'statement' ||
      event.kind === 'unwound'
    ) {
      return event;
    }
    const settled = (value: Shown) => withCauses(value, (frame) => this.#ended.get(frame)?.of);
    if (event.kind === 'call') {
      return { ...event, inputs: event.inputs?.map(settled) };
    }
    return { ...event, value: settled(event.value) };
  }

  /** `event` as it leaves its step: a value written takes with it what its futures are of. */
  withKnown(event: Following): Following {
    return event.kind === 'set' ? { ...event, value: this.known(event.value) } : event;
  }

  /** `value`, each future in it saying what it is of as known now. */
  known(value: Shown): Shown {
    return this.#causes.size > 0 ? withCauses(value, (frame) => this.of(frame)) : value;
  }

  /** Every step held was told at the event `horizon` or after: calls that ended before it are forgotten. */
  heldFrom(horizon: number): void {
    for (const [frame, { endedAt = horizon }] of this.#ended.entries()) {
      if (endedAt >= horizon) {
        return;
      }
      this.#forget(frame);
    }
  }

  /** Only the first `kept` events told stand: what was said since is forgotten, an end since undone. */
  restored(kept: number): void {
    for (const [frame, cause] of this.#causes) {
      if (cause.at >= kept) {
        this.#forget(frame);
      } else if (cause.endedAt !== undefined && cause.endedAt >= kept) {
        cause.endedAt = undefined;
        this.#ended.drop(frame);
      }
    }
  }

  #forget(frame: number): void {
    this.#causes.delete(frame);
    this.#ended.drop(frame);
  }
}
