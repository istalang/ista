/**
 * What the runtime tells a host, as a runner tells its session (protocol/runner-told.ts): the
 * same facts, a program's value as its canonical JSON text, since a message between threads and a
 * page's JSON carry no value of the runtime's.
 */

import { decodeJson, encodeJson } from '../../definition/formats/codec.ts';
import type { LiveEnd } from '../../definition/run/live-ends.ts';
import { failureMessage } from '../../foundation/language/failures/failure-messages.ts';
import type { Commit, Maker } from '../../runtime/host/binding.ts';
import type { HostCall } from '../../runtime/host/boundary/host-natives.ts';
import type { WaitingTimer } from '../../runtime/host/driving/world-timers.ts';
import type { Answer, LogRecord } from '../../runtime/instance-state.ts';
import type { JobLink } from '../../runtime/natives/instance-capabilities.ts';
import type { Wait } from '../../runtime/run/executions/waits.ts';
import type { RanBy, TimerNamed } from '../protocol/ran-by.ts';
import type { ContextState, LogTold, StartEnd, Told, WaitTold } from '../protocol/runner-told.ts';

/**
 * `value` as a page reads it: plain JSON, a whole number a number. A stand-in holds the program's
 * values as its externs get them, an `Int` a bigint, which no page's transport carries.
 */
export const forPage = (value: unknown): unknown =>
  value === undefined ? undefined : decodeJson(encodeJson(value), undefined, 'plain');

/** `record` as told, logged by `by`: a start's come apart from a context's, so the runner knows which. */
export const logTold = ({ level, message, fields, site }: LogRecord, by: RanBy): LogTold => ({
  by,
  level,
  message,
  fields: encodeJson(fields ?? null),
  site,
});

/** What made a context, as told: the runtime's live run is a start here. */
export const makerTold = (maker: Maker | undefined): RanBy | undefined =>
  maker && ('live' in maker ? { start: maker.live } : { context: maker.instance });

/** The run a host's call was made in: a start's live one, or a context's. */
const runOf = (call: Pick<HostCall, 'instance' | 'effect'>): RanBy =>
  // Only an instance's call has an effect key (host-natives.ts `HostCall.effect`).
  call.effect === undefined ? { start: call.instance } : { context: call.instance };

/** Who made a host's call: the context whose job its live code runs, else the run it was made in. */
export const callerOf = (call: Pick<HostCall, 'instance' | 'effect'>, job?: JobLink): RanBy =>
  job === undefined ? runOf(call) : { context: job.instance };

export const waitTold = (wait: Wait): WaitTold =>
  wait.kind === 'timer' ? { ...wait, until: Number(wait.until) } : wait;

/** A timer waiting, as told, and as the runtime fires it. */
export const timerTold = ({ instance, live, at }: WaitingTimer): TimerNamed => ({
  of: live ? { start: instance } : { context: instance },
  at: Number(at),
});

export const timerFired = ({ of, at }: TimerNamed): WaitingTimer => ({
  instance: 'start' in of ? of.start : of.context,
  live: 'start' in of,
  at: BigInt(at),
});

export function startEnd(end: LiveEnd): StartEnd {
  switch (end.kind) {
    case 'finished':
      return { kind: 'finished', json: end.encoded?.text };
    case 'failed':
      return { kind: 'failed', message: failureMessage(end.failure), trace: end.failure.trace };
    default:
      return end;
  }
}

export function contextState(state: Commit['state']): ContextState {
  if (state.kind !== 'finished') {
    return state;
  }
  return {
    kind: 'finished',
    json: state.encoded === undefined ? undefined : encodeJson(state.encoded),
  };
}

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
