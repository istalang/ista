/**
 * What the runtime tells a host, as a runner tells its session (protocol/runner/runner-told.ts):
 * the same facts, a program's value as its canonical JSON text, since a message between threads and
 * a page's JSON carry no value of the runtime's.
 */

import { decodeJson, encodeJson } from '../../definition/formats/codec.ts';
import type { LiveEnd } from '../../definition/run/live-ends.ts';
import { failureMessage } from '../../foundation/language/failures/failure-messages.ts';
import type { Commit } from '../../runtime/host/binding.ts';
import type { HostCall } from '../../runtime/host/boundary/host-natives.ts';
import type { WaitingTimer } from '../../runtime/host/driving/world-timers.ts';
import type { Answer, LogRecord, RunNamed } from '../../runtime/instance-state.ts';
import type { JobLink } from '../../runtime/natives/instance-capabilities.ts';
import type { Shown } from '../../runtime/run/compiled/recording/events.ts';
import { type RanBy, sameRan, type TimerNamed } from '../protocol/ran-by.ts';
import type { ContextState, LogTold, StartEnd, Told } from '../protocol/runner/runner-told.ts';

/**
 * `value` as a page reads it: plain JSON, a whole number a number. A stand-in holds the program's
 * values as its externs get them, an `Int` a bigint, which no page's transport carries.
 */
export const forPage = (value: unknown): unknown =>
  value === undefined ? undefined : decodeJson(encodeJson(value), undefined, 'plain');

/** `record` as told, logged by `by`: a start's come apart from a context's, so the runner knows which. */
export const logTold = (
  { level, message, fields, site, recorded }: LogRecord,
  by: RanBy,
): LogTold => ({
  by,
  level,
  message,
  fields: encodeJson(fields ?? null),
  site,
  recorded: recorded !== undefined && sameRan(ranBy(recorded.of), by) ? recorded.events : undefined,
});

/** A run as the runtime names it, as told: its live run is a start here, an instance a context. */
export function ranBy({ kind, name }: RunNamed): RanBy {
  return kind === 'live' ? { start: name } : { context: name };
}

/** Who made a host's call: the context whose job its live code runs, else the run it was made in. */
export const callerOf = (call: Pick<HostCall, 'by'>, job?: JobLink): RanBy =>
  job === undefined ? ranBy(call.by) : { context: job.instance };

/** A timer waiting, as told, and as the runtime fires it. */
export const timerTold = ({ of, at }: WaitingTimer): TimerNamed => ({
  of: ranBy(of),
  at: Number(at),
});

export const timerFired = ({ of, at }: TimerNamed): WaitingTimer => ({
  of: 'start' in of ? { kind: 'live', name: of.start } : { kind: 'instance', name: of.context },
  at: BigInt(at),
});

/** How a start ended, as told: what it gave is `returned`, as its record shows a value. */
export function startEnd(end: LiveEnd, returned: Shown | undefined): StartEnd {
  switch (end.kind) {
    case 'finished':
      return { kind: 'finished', value: returned };
    case 'failed':
      return { kind: 'failed', message: failureMessage(end.failure), trace: end.failure.trace };
    default:
      return end;
  }
}

export const contextState = (state: Commit['state']): ContextState =>
  state.kind === 'finished' ? { kind: 'finished' } : state;

/** How a call into a context ended. */
export function callEnd(answer: Answer): Extract<Told, { kind: 'returned' }>['end'] {
  switch (answer.kind) {
    case 'returned':
      return { kind: 'returned', json: encodeJson(answer.value ?? null) };
    case 'panicked':
      return { kind: 'panicked', message: answer.message };
    default:
      return { kind: 'unanswered' };
  }
}
