/**
 * What the runtime tells a host, as a runner tells its session (protocol/runner-told.ts): the
 * same facts, a program's value as its canonical JSON text, since a message between threads and a
 * page's JSON carry no value of the runtime's.
 */

import { decodeJson, encodeJson } from '../../definition/formats/codec.ts';
import type { LiveEnd } from '../../definition/run/live-ends.ts';
import { failureMessage } from '../../foundation/language/failure-messages.ts';
import type { Commit } from '../../runtime/host/binding.ts';
import type { Answer, LogRecord } from '../../runtime/instance-state.ts';
import type { ContextState, LogTold, StartEnd, Told } from '../protocol/runner-told.ts';

/** The arguments a JSON text holds, as a start and a call take them. */
export const argumentsOf = (json: string) =>
  decodeJson(json, undefined, 'exact') as readonly unknown[];

/**
 * `value` as a page reads it: plain JSON, a whole number a number. A stand-in holds the program's
 * values as its externs get them, an `Int` a bigint, which no page's transport carries.
 */
export const forPage = (value: unknown): unknown =>
  value === undefined ? undefined : decodeJson(encodeJson(value), undefined, 'plain');

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const logTold = ({ instance, level, message, fields, site }: LogRecord): LogTold => ({
  instance,
  level,
  message,
  fields: encodeJson(fields ?? null),
  site,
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
