/**
 * A record being kept: the streams a recording build's runs tell into
 * (../../run/compiled/recording/recording.ts), and who listens to each.
 *
 * - **A runtime keeps one** (host/entries/entry-worlds.ts), made as it is bound to an observer
 *   (observer/observer.ts `RunObserver.recording`): an instance's durable runs follow each other
 *   across the worlds of one runtime, into one stream, and a job's attempt is served in whichever
 *   world its live run is. A record begun afresh is a new runtime's.
 * - Rejected: the streams kept by the observer's identity, where a host giving two runtimes one
 *   went on in the first's counts and frames. Rejected too: each world keeping its own, which a
 *   host's calls, a world each, would begin anew at every call.
 */

import type { RunTables } from '../../../definition/run/run-tables.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { RunObserver } from '../../observer/observer.ts';
import { type Ran, ranKey } from '../../observer/runs.ts';
import { Recording } from '../../run/compiled/recording/recording.ts';

/** The streams of one record, each asked of `listening` once. */
export class Recordings {
  readonly #listening: RunObserver['recording'];
  readonly #streams = new Map<string, Recording | undefined>();

  constructor(listening: RunObserver['recording']) {
    this.#listening = listening;
  }

  /** The recording of the stream `run`, of the program `tables`, tells; none where it tells none. */
  of(run: Ran, tables: Pick<RunTables, 'recording'>): Recording | undefined {
    // Only a recording build's code tells a record.
    if (tables.recording !== true) {
      return undefined;
    }
    return memo(this.#streams, ranKey(run), () => {
      const listener = this.#listening(run);
      return listener === undefined ? undefined : new Recording(listener, run.kind === 'instance');
    });
  }
}
