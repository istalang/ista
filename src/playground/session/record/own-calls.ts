/**
 * The own calls of one stream of the statement record (statement-record.ts): the outermost calls
 * of the person's code running in it, which is what a start or a context is doing, and what each
 * returned. The runtime tells a context whose call returned as waiting on nothing, so the
 * record's `return` is the one telling of it.
 *
 * - **Outermost:** a call of the person's code that no other call of it made: a start's function,
 *   a context's block, and each call into a context after that. A context serves a call while
 *   another of its calls waits, so several may run at once.
 * - **A call that returns the future of an async call it made** (a context's block gives its one
 *   call's) **is that call from then on,** so what it returned is the value awaited through,
 *   never a future. That call has often ended before the block has: its return is kept until then.
 * - **Asked for as the stream next stands** (`take`: a commit, a start's end), which is what a
 *   run read back goes back to, so what a stretch undone told (`restored`) is never told.
 * - A stream told whole (`stands`) says an own call ended where it runs no more, with its value
 *   only while that step is held.
 */

import type { RecordEvent, Shown } from '../../../runtime/run/compiled/recording/events.ts';
import type { StreamSteps } from '../../protocol/record/stream-steps.ts';

/** What became of a stream's own calls since it last stood. */
export interface OwnSince {
  /** Whether a new own call began. */
  readonly began: boolean;
  /** What the one that ended returned; `value` none where the record holds it no more. */
  readonly returned: { readonly value: Shown | undefined } | undefined;
}

/** An own call, by its frame, with the last call it made and what that returned, once it did. */
interface OwnCall {
  readonly frame: number;
  readonly made?: { readonly frame: number; readonly returned?: { readonly value: Shown } };
}

type Called = Extract<RecordEvent, { kind: 'call' }>;

const futureFrame = (value: Shown): number | undefined =>
  value !== null && typeof value === 'object' && value.kind === 'future' ? value.frame : undefined;

export class OwnCalls {
  readonly #stream: StreamSteps;
  #running: readonly OwnCall[] = [];
  #asStood: readonly OwnCall[] = [];
  #since: OwnSince = { began: false, returned: undefined };

  /** Those of `stream`, which is told each event before this is. */
  constructor(stream: StreamSteps) {
    this.#stream = stream;
  }

  heard(event: RecordEvent): void {
    if (event.kind === 'restored') {
      this.#running = this.#asStood;
      this.#since = { began: false, returned: undefined };
    } else if (event.kind === 'call') {
      this.#called(event);
    } else if (event.kind === 'return') {
      this.#returned(event.frame, event.value);
    } else if (event.kind === 'unwound') {
      this.#running = this.#running.filter(({ frame }) => frame !== event.frame);
    }
  }

  /** The stream was told whole: an own call running no more ended, its value read where held. */
  stands(): void {
    const { first, last } = this.#stream.span;
    for (const own of this.#running.filter(
      ({ frame }) => this.#stream.stackOf(frame) === undefined,
    )) {
      const ended = this.#stream
        .read(first, last)
        .findLast(({ event }) => event.kind === 'return' && event.frame === own.frame)?.event;
      this.#ended(own, { value: ended?.kind === 'return' ? ended.value : undefined });
    }
  }

  /** What became of them since this was last asked: the stream stands as it does now. */
  take(): OwnSince {
    const since = this.#since;
    this.#since = { began: false, returned: undefined };
    this.#asStood = this.#running;
    return since;
  }

  #called({ frame, parent, library }: Called): void {
    const callers = this.#stream.stackOf(frame)?.slice(1) ?? [];
    if (!library && callers.every((caller) => caller.library)) {
      this.#running = [...this.#running, { frame }];
      this.#since = { ...this.#since, began: true };
    } else {
      this.#running = this.#running.map((own) =>
        own.frame === parent ? { frame: own.frame, made: { frame } } : own,
      );
    }
  }

  #returned(frame: number, value: Shown): void {
    const own = this.#running.find((each) => each.frame === frame);
    if (own === undefined) {
      this.#running = this.#running.map((each) =>
        each.made?.frame === frame ? { ...each, made: { frame, returned: { value } } } : each,
      );
      return;
    }
    const given = futureFrame(value);
    if (given === undefined) {
      this.#ended(own, { value });
    } else if (this.#stream.stackOf(given) === undefined) {
      // The call whose future it gave ended first: what that returned is what it gave.
      const made = given === own.made?.frame ? own.made.returned : undefined;
      this.#ended(own, { value: made === undefined ? undefined : made.value });
    } else {
      this.#running = this.#running.map((each) => (each === own ? { frame: given } : each));
    }
  }

  #ended(own: OwnCall, returned: NonNullable<OwnSince['returned']>): void {
    this.#running = this.#running.filter((each) => each !== own);
    this.#since = { ...this.#since, returned };
  }
}
