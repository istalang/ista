/**
 * A record being kept: the streams a recording build's runs tell into (recording.ts), and who
 * listens to each.
 *
 * - **A host binds one** (`HostBinding.recording`), so the streams live as long as what it bound
 *   them to: an instance's durable runs follow each other across the worlds of one runtime, into
 *   one stream, and a host that wants a record begun afresh binds a new one.
 * - Rejected: the host binding its listening function alone, the streams kept by that function's
 *   identity, where a host giving two runtimes one function went on in the first's counts and
 *   frames. Rejected too: each world keeping its own, which a host's calls, a world each, would
 *   begin anew at every call.
 */

import { memo } from '../../../../foundation/structures/memo/index.ts';
import type { RecordEvent } from './events.ts';
import { Recording } from './recording.ts';

/** One stream: an instance's durable runs, or its live one. */
export interface RecordStream {
  readonly name: string;
  readonly durable: boolean;
}

/**
 * Who listens to each stream: asked once per stream, with the stream; no listener, no record of
 * it.
 */
export type Listening = (stream: RecordStream) => ((event: RecordEvent) => void) | undefined;

/** The streams of one record, each asked of `listening` once. */
export class Recordings {
  readonly #listening: Listening;
  readonly #streams = new Map<string, Recording | undefined>();

  constructor(listening: Listening) {
    this.#listening = listening;
  }

  /** The recording of `stream`; none where nobody listens to it. */
  of({ name, durable }: RecordStream): Recording | undefined {
    return memo(this.#streams, `${durable ? 'durable' : 'live'} ${name}`, () => {
      const listener = this.#listening({ name, durable });
      return listener === undefined ? undefined : new Recording(listener, durable);
    });
  }
}
