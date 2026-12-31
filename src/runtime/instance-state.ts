/**
 * Where an instance stands (§17.1): what a host needs to decide what to do next. A waiting instance
 * names when its earliest timer is due, so the host knows when to wake it, an instance waiting on
 * nothing the runtime can time naming no time, and the instances whose end it waits for, so the
 * host wakes it once one of them has ended. A ready instance was spawned and hasn't run yet, so
 * the host wakes it now. A finished instance has its outcome, the value its function returned, and
 * that outcome as `Json` when its type has a codec writing it, which is what a host reads (§17.4).
 *
 * It is derived from the instance as it stood at its last commit (host/entries/standing.ts
 * `stateOf`): its committed status, and the timers and end watches of its resident run, read
 * between segments, when the run holds what that commit wrote; so what a host is told is what a
 * restarted runtime would tell it. Advancing an instance also says what a snapshot doesn't tell
 * (`Advanced`): which instances it spawned, which the host runs too, and the log records its
 * committed segments wrote (§19.2 `log`), which no snapshot keeps.
 */

import type { Value } from '../definition/values/values.ts';
import type { JobRan, RunNamed } from './observer/runs.ts';
import type { Site } from './observer/sites.ts';

export type InstanceState =
  | { readonly kind: 'ready' }
  | {
      readonly kind: 'waiting';
      readonly until: bigint | undefined;
      readonly watching: readonly string[];
    }
  | InstanceEnd
  | { readonly kind: 'terminated'; readonly message: string; readonly trace: string };

/** A finished instance's state: its outcome, and that outcome's JSON when a codec writes it. */
export type Finished = Extract<InstanceState, { kind: 'finished' }>;

/** The level of a log record (§19.2 `log`): its `log.Level` variant, as a host reads it. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** A log record (§19.2 `log`), as a committed segment of an instance, or a live run, wrote it. */
export interface LogRecord {
  /** The run that wrote it: the instance, or the live run. */
  readonly by: RunNamed;
  /** The delegated job whose live code wrote it, in a live run serving one (§14, `JobRan`). */
  readonly job?: JobRan;
  /** When its segment started, in milliseconds since the Unix epoch, as `now()` read then (§14). */
  readonly time: bigint;
  readonly level: LogLevel;
  readonly message: string;
  /** Its fields as the JSON a host works with (§17.3). */
  readonly fields: unknown;
  /** Where it was logged, told an observer (observer/observer.ts). */
  readonly site?: Site | undefined;
  /**
   * How many events the record of what wrote it had been told as it was logged, its run's or its
   * job's, where one is kept of it.
   */
  readonly recorded?: number;
}

/** How a new instance runs: options it keeps for its whole life (§18). */
export interface StartOptions {
  /** Every segment runs twice, the first run discarded, before it commits. */
  readonly crashEveryAwait?: boolean;
}

/** How an instance an instance spawns runs: a host's options, and those only the runtime sets. */
export interface SpawnOptions extends StartOptions {
  /** A panic terminates the instance at once, as `runtime.isolate` starts it (§17.1). */
  readonly terminatesOnPanic?: boolean;
}

/**
 * What advancing an instance did: where it stands now, the instances it spawned and the log
 * records its committed segments wrote, in order (§17.3).
 */
export interface Advanced {
  readonly state: InstanceState;
  readonly spawned: readonly string[];
  readonly logs: readonly LogRecord[];
}

/**
 * How a host's call into an instance ended (§17.3), by the host's id of the call: what it gave, as
 * the JSON a host works with; the instance's panic; or unanswered, the instance having ended first.
 */
export type Answer = { readonly call: string } & (
  | { readonly kind: 'returned'; readonly value: unknown }
  | { readonly kind: 'panicked'; readonly message: string; readonly trace: string }
  | { readonly kind: 'unanswered' }
);

/** Where one execution waits: its waypoint, if the program named it, and its source location. */
export interface WaitingPoint {
  readonly waypoint: string | undefined;
  /** `module:line:column`, as a trace names it. */
  readonly location: string;
}

/** Where a committed instance stands and where each of its executions waits (§17.1, §18). */
export interface Inspection {
  readonly state: InstanceState;
  /** Every execution's wait, in the order the executions were created. */
  readonly waitingAt: readonly WaitingPoint[];
}

/**
 * How an instance ended: with what it gave, and that outcome's JSON as a host reads it
 * (`plainOfJson`) when a codec writes it, or with the panic that ended it. The run tells it, a
 * snapshot's status keeps it and a host reads it, each as this one shape.
 */
export type InstanceEnd =
  | { readonly kind: 'finished'; readonly outcome: Value; readonly encoded?: unknown }
  | { readonly kind: 'panicked'; readonly message: string; readonly trace: string };
