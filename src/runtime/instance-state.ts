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

import type { InstanceEnd } from './run/instances/instances.ts';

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

/**
 * Where something happened, as a host shows it: the nearest frame of the program's author's own
 * code that led to it (definition/tables/functions.ts `authored`), so what a library or the std
 * does is shown at the line that called it.
 */
export interface Site {
  /** The function, as a trace names it; the empty text where the build keeps no names. */
  readonly function: string;
  /** `module:line:column`, as a trace names it; the module alone where the build keeps no lines. */
  readonly location: string;
}

/**
 * Where a call of the author's own code waits, or one of a library or the std that it led to,
 * and on what: a timer, another instance (its end, or a call into it), a host's answer to an
 * extern's call, or anything else, such as a value another call of the same instance gives.
 */
export type Wait = {
  /** Where the author's code stands; none where the build keeps no names. */
  readonly site: Site | undefined;
  /** The waypoint it waits at, if its code named one (§18): `job` for a delegated job's result. */
  readonly waypoint: string | undefined;
} & (
  | { readonly kind: 'timer'; readonly until: bigint }
  | { readonly kind: 'instance'; readonly instance: string }
  | { readonly kind: 'call'; readonly extern: string }
  | { readonly kind: 'other' }
);

/** What a wait is on, of what the run itself knows how to time, watch or fill. */
export type WaitCause = Wait extends infer Each
  ? Each extends Wait
    ? Omit<Each, 'site' | 'waypoint'>
    : never
  : never;

/** A segment an instance committed (§14), as a host hears of it (host/binding.ts `HostReports`). */
export interface Commit {
  readonly instance: string;
  /**
   * What made the instance: the instance that spawned it, or whose job called into its context
   * first, else the live run that did; none for one a host's call made or the store gave back.
   */
  readonly parent: string | undefined;
  /**
   * Whether the author's own code ran in the segment, or it ended the instance. Any other is the
   * runtime's bookkeeping: the job loop taking over, taking a job, letting go of one.
   */
  readonly own: boolean;
  readonly state: InstanceState;
  /** Where it waits now (`Wait`), in the order its calls were made. */
  readonly waits: readonly Wait[];
}

/**
 * A delegated job (§14), by its stable key: the instance that delegated it and its number there.
 * It ties what the job does as live code, in the run serving it, to the `delegate` that asked.
 */
export interface JobLink {
  readonly instance: string;
  readonly job: number;
}

/** A job an instance delegated in a segment it committed, and where its `delegate` stood. */
export interface Delegation extends JobLink {
  /** For a host that asks (host/binding.ts `HostBinding.sited`). */
  readonly site: Site | undefined;
}

/** A log record (§19.2 `log`), as a committed segment of `instance` wrote it. */
export interface LogRecord {
  readonly instance: string;
  /** When its segment started, in milliseconds since the Unix epoch, as `now()` read then (§14). */
  readonly time: bigint;
  readonly level: LogLevel;
  readonly message: string;
  /** Its fields as the JSON a host works with (§17.3). */
  readonly fields: unknown;
  /** Where it was logged, for a host that asks (host/binding.ts `HostBinding.sited`). */
  readonly site?: Site | undefined;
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
