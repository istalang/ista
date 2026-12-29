/**
 * The statement record of a runner's runs, as it tells its session (protocol/runner-told.ts
 * `recorded`): every stream listened to, its events gathered and told in stretches.
 *
 * - **Gathered, not told one by one:** a run tells an event a statement, and a message a statement
 *   would cost more than the statement. A stretch is told before anything else the runner tells
 *   (`flush`), so what a commit or a wait says is of a record its session heard, and once it holds
 *   `stretch` events, so an endless loop's record reaches the session, which bounds what is kept,
 *   and never grows here.
 * - **A stream is a start's or a context's:** a live run's is its start's, an instance's durable
 *   runs' its context's (runtime/run/compiled/recording/events.ts).
 */

import type { RecordEvent } from '../../runtime/run/compiled/recording/events.ts';
import type { Listening } from '../../runtime/run/compiled/recording/recordings.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import type { Told } from '../protocol/runner-told.ts';

/** How many events of one stream are gathered before they are told. */
const stretch = 512;

export interface ToldRecord {
  /** Who listens to each stream of a record a runtime is bound to (`HostBinding.recording`). */
  readonly listening: Listening;
  /** Tells what was gathered, each stream's in the order it began. */
  readonly flush: () => void;
}

/** The record of a runner's runs, told through `send`. */
export function toldRecord(send: (told: Told) => void): ToldRecord {
  const gathered = new Map<RanBy, RecordEvent[]>();
  const tell = (of: RanBy, events: RecordEvent[]) => {
    if (events.length > 0) {
      send({ kind: 'recorded', of, events: events.splice(0) });
    }
  };
  return {
    listening: ({ name, durable }) => {
      const of: RanBy = durable ? { context: name } : { start: name };
      const events: RecordEvent[] = [];
      gathered.set(of, events);
      return (event) => {
        events.push(event);
        if (events.length >= stretch) {
          tell(of, events);
        }
      };
    },
    flush: () => {
      for (const [of, events] of gathered) {
        tell(of, events);
      }
    },
  };
}
