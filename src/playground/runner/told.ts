/**
 * What the runtime tells a host, as a runner tells its session (protocol/runner/runner-told.ts):
 * the same facts, a program's value as its canonical JSON text, since a message between threads and
 * a page's JSON carry no value of the runtime's.
 */

import { decodeJson, encodeJson } from '../../definition/formats/codec.ts';
import type { LiveEnd } from '../../definition/run/live-ends.ts';
import { failureMessage } from '../../foundation/language/failures/failure-messages.ts';
import type { RunFailure } from '../../foundation/language/failures/run-failure.ts';
import type { HostCall } from '../../runtime/host/boundary/host-natives.ts';
import type { Answer, LogRecord } from '../../runtime/instance-state.ts';
import type { Commit, JobLife } from '../../runtime/observer/observer.ts';
import type { Shown } from '../../runtime/observer/record.ts';
import type { JobRan, Ran, RunNamed } from '../../runtime/observer/runs.ts';
import { traceLines } from '../../runtime/observer/traces.ts';
import type { TimersFired } from '../../runtime/observer/waits.ts';
import type { TimerNamed } from '../protocol/awaited.ts';
import type { JobNamed, RanBy } from '../protocol/ran-by.ts';
import type {
  ContextState,
  Failure,
  LogTold,
  StartEnd,
  Told,
} from '../protocol/runner/runner-told.ts';

/**
 * `value` as a page reads it: plain JSON, a whole number a number. A stand-in holds the program's
 * values as its externs get them, an `Int` a bigint, which no page's transport carries.
 */
export const forPage = (value: unknown): unknown =>
  value === undefined ? undefined : decodeJson(encodeJson(value), undefined, 'plain');

/** `record` as told. */
export const logTold = ({
  by,
  job,
  level,
  message,
  fields,
  site,
  recorded,
}: LogRecord): LogTold => ({
  by: whoRan(by, job),
  level,
  message,
  fields: encodeJson(fields ?? null),
  site,
  recorded,
});

/** A job's attempt as the runtime names it, as told. */
export const jobNamed = ({ instance, job, attempt }: JobRan): JobNamed => ({
  context: instance,
  number: job,
  attempt,
});

/**
 * Whose code ran something, as the runtime names it, as told: a live run is a start here, an
 * instance a context, a job's attempt a job.
 */
export function ranBy(ran: Ran): RanBy {
  if (ran.kind === 'job') {
    return { job: jobNamed(ran) };
  }
  return ran.kind === 'live' ? { start: ran.name } : { context: ran.name };
}

/** Whose code did what the run `by` is told to have done: the job its live code ran, where it ran one. */
const whoRan = (by: RunNamed, job: JobRan | undefined): RanBy => ranBy(job ?? by);

/** Who made a host's call. */
export const callerOf = (call: Pick<HostCall, 'by' | 'job'>): RanBy => whoRan(call.by, call.job());

/** `of` as the runtime names it: what `ranBy` told so. */
function ranNamed(of: RanBy): Ran {
  if ('job' in of) {
    const { context, number, attempt } = of.job;
    return { kind: 'job', instance: context, job: number, attempt };
  }
  return 'start' in of ? { kind: 'live', name: of.start } : { kind: 'instance', name: of.context };
}

/** The timers the session names, as the runtime fires them. */
export const timerFired = ({ of, at }: TimerNamed): TimersFired => ({
  of: ranNamed(of),
  at: BigInt(at),
});

/** How a run failed, as told: its message and its trace's lines. */
const failureTold = (failure: RunFailure): Failure => ({
  message: failureMessage(failure),
  trace: traceLines(failure.trace),
});

/** A job's life in the run serving it, as told (runtime `JobLife`). */
export function jobLife(life: JobLife): Extract<Told, { kind: 'served' }>['life'] {
  if (life.kind === 'began') {
    return { kind: 'began', by: life.by.name };
  }
  const { how } = life;
  return {
    kind: 'ended',
    how: typeof how === 'string' ? how : { failed: failureTold(how.failed) },
  };
}

/** How a start ended, as told: what it gave is `returned`, as its record shows a value. */
export function startEnd(end: LiveEnd, returned: Shown | undefined): StartEnd {
  switch (end.kind) {
    case 'finished':
      return { kind: 'finished', value: returned };
    case 'failed':
      return { kind: 'failed', ...failureTold(end.failure) };
    default:
      return end;
  }
}

export const contextState = (state: Commit['state']): ContextState =>
  'trace' in state ? { ...state, trace: traceLines(state.trace) } : { kind: state.kind };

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
