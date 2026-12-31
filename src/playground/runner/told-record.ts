/**
 * The statement record of a runner's runs, as it tells its session (protocol/runner/runner-told.ts
 * `recorded`, `recordStands`): every stream listened to, its events gathered and told in
 * stretches.
 *
 * - **Gathered, not told one by one:** a run tells an event a statement, and a message a statement
 *   would cost more than the statement. A stretch is told before anything else the runner tells
 *   (`flush`), so what a commit or a wait says is of a record its session heard.
 * - **A run cannot outrun its reader:** an endless loop tells millions of events a second and
 *   never returns to its runner's loop, so nothing can be heard from the session meanwhile, and
 *   whatever is posted queues on the other side without bound: a session behind a flood answered
 *   no stop, and a page rendered at each stretch died. So a stream is told by itself at most once
 *   in `between`, and what gathers meanwhile is bounded: past the person's window's worth the events are let
 *   go, and the stream is told as it stands instead (`StreamSteps.state`), which the runner keeps
 *   beside for that. What is posted is then bounded in rate and in size, whatever the run does.
 *   Rejected: the loop waiting for its reader (`Atomics.wait`), which needs shared memory a page
 *   of anyone's is not given; and letting go with no state kept, which loses what the variables
 *   held, the one thing a person stopping a loop came to read.
 * - **A stream's first stretch is told at once,** so what a context runs, said by its first calls
 *   (session/record/statement-record.ts), is heard as events however the run goes on.
 * - **A stream is a start's, a context's or a job's:** a live run's own is its start's, an
 *   instance's durable runs' its context's, and what a job's live code runs the job's
 *   (runtime/observer/runs.ts).
 */

import type { RunObserver } from '../../runtime/observer/observer.ts';
import type { RecordEvent } from '../../runtime/observer/record.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import { type IsLibrary, type StepsKept, StreamSteps } from '../record/stream-steps.ts';
import { ranBy } from './told.ts';

/** How many events of one stream are gathered before its telling is considered. */
const stretch = 512;

/** The milliseconds between two tellings of one stream by itself. */
const between = 250;

export interface ToldRecord {
  /** Who listens to each stream of a record a runtime is bound to (runtime `RunObserver.recording`). */
  readonly recording: RunObserver['recording'];
  /** Tells what was gathered, each stream's in the order it began. */
  readonly flush: () => void;
}

export interface ToldRecordSeams {
  readonly send: (told: Told) => void;
  /** How many steps of a stream its session keeps: what the runner keeps of it too. */
  readonly stepsKept: StepsKept;
  /** Which functions of the build it runs are a library's. */
  readonly isLibrary: IsLibrary;
  /** The machine's time, in milliseconds from any instant; the platform's unless said. */
  readonly now?: () => number;
}

/** One stream as its runner holds it between two tellings. */
interface Gathered {
  readonly of: RanBy;
  /** The stream as it stands, whatever was told of it. */
  readonly steps: StreamSteps;
  /** What was told since the last telling; empty once it `overran`. */
  events: RecordEvent[];
  /** How many events were told since the clock was last read. */
  unread: number;
  /** Whether more gathered than is kept, so the stream is told as it stands. */
  overran: boolean;
  toldAt: number;
}

/** The record of a runner's runs, told through `seams.send`. */
export function toldRecord({
  send,
  stepsKept,
  isLibrary,
  now = () => performance.now(),
}: ToldRecordSeams): ToldRecord {
  const streams: Gathered[] = [];
  const tell = (stream: Gathered) => {
    const { of, events, overran, steps } = stream;
    if (overran) {
      send({ kind: 'recordStands', of, state: steps.state });
    } else if (events.length > 0) {
      send({ kind: 'recorded', of, events });
    }
    stream.events = [];
    stream.overran = false;
    stream.unread = 0;
    stream.toldAt = now();
  };
  const heard = (stream: Gathered, event: RecordEvent) => {
    stream.steps.heard(event);
    if (!stream.overran) {
      stream.events.push(event);
    }
    stream.unread += 1;
    if (stream.unread < stretch) {
      return;
    }
    stream.unread = 0;
    if (now() - stream.toldAt >= between) {
      tell(stream);
    } else if (stream.events.length > stepsKept.authors) {
      stream.events = [];
      stream.overran = true;
    }
  };
  return {
    recording: (run) => {
      const stream: Gathered = {
        of: ranBy(run),
        steps: new StreamSteps(stepsKept, isLibrary),
        events: [],
        unread: 0,
        overran: false,
        toldAt: Number.NEGATIVE_INFINITY,
      };
      streams.push(stream);
      return (event) => heard(stream, event);
    },
    flush: () => {
      for (const stream of streams) {
        tell(stream);
      }
    },
  };
}
