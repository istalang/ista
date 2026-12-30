/**
 * The host binding (ir-first design, decision 10): what a host binds every program it runs to, in
 * one shape for a host's runtime (index.ts), a single start of a program (runtime/program.ts, and
 * `@istalang/ista/live` through it) and a test's world (testing/test-world.ts).
 *
 * - **Per entry.** Each host call that runs code (a start, an activation, a retry, a termination)
 *   gives what it binds of its own in one shape, `HostEntry`: its externs, which the binding never
 *   holds, so a host binds each program's where it runs it (§17.2), and its budget, over the
 *   runtime's field by field (entries/entry-worlds.ts).
 * - **A budget is checked where it is given**, the runtime's and each entry's: a field that isn't a
 *   non-negative safe integer is refused before anything runs, rather than read as unlimited.
 */

import type { Clock } from '../clock.ts';
import type { InstanceState, LogRecord, RunNamed } from '../instance-state.ts';
import type { Natives } from '../natives/index.ts';
import type { Delegation } from '../natives/instance-capabilities.ts';
import type { Recordings } from '../run/compiled/recording/recordings.ts';
import type { Wait } from '../run/executions/waits.ts';
import type { HolderTestMode } from '../run/holders/lifetimes/index.ts';
import type { CallRan } from '../run/instances/invocations.ts';
import type { InstanceStore } from '../store.ts';
import type { HostExterns } from './boundary/host-natives.ts';

/**
 * The natives of the std, its clock, its secret seed,
 * which each instance it makes derives its own from (random-draws.ts `instanceSeed`), the store its
 * instances commit to, what it hears of the instances it doesn't advance itself, and what each step
 * of its programs may spend (`Budget`); what a test asks of its runs' holders (`HolderTestMode`).
 */
export interface HostBinding {
  readonly natives: Natives;
  readonly clock: Clock;
  readonly seed: Uint8Array;
  readonly store: InstanceStore;
  readonly reports?: HostReports;
  readonly budget?: Budget;
  /** Set for a build's side runs, which refuse some calls (run/executions/refused-calls.ts). */
  readonly buildTime?: true;
  /**
   * Called as a run of its prints a trace (run/compiled/traces/traces.ts), for who asks what a run
   * read.
   */
  readonly traced?: () => void;
  /**
   * The record a recording build's runs tell, a stream each: an instance's durable runs, or its
   * live one (run/compiled/recording/recordings.ts). A snapshot read in a world apart is no run of
   * the instance's, and tells nothing.
   */
  readonly recording?: Recordings;
  readonly holderTestMode?: HolderTestMode;
  /**
   * Set by a host that shows where things happen (a playground): each log record and delegation
   * says where the program's own code stood (instance-state.ts `Site`), which reads a stack each time,
   * so no other host pays for it.
   */
  readonly sited?: true;
}

/** A commit of an instance (§14), as a host hears of it (`HostReports.committed`). */
export interface Commit {
  readonly instance: string;
  /**
   * What made the instance: the instance that spawned it, or whose job called into its context
   * first, else the live run that did; none for one a host's call made or the store gave back
   * unspawned.
   */
  readonly parent: RunNamed | undefined;
  /**
   * Whether the program's own work ran in the segment (a call into the instance no job loop made,
   * or code of its packages resumed, its author's or a library's), or the segment ended the
   * instance. Any other is the runtime's bookkeeping: the job loop taking over, taking a job,
   * letting go of one, or a step of the std's alone.
   */
  readonly own: boolean;
  /**
   * Where it stands by this commit. A waiting one says no more here: what it waits on is `waits`'
   * alone to tell, each timer and watched instance once.
   */
  readonly state: Exclude<InstanceState, { kind: 'waiting' }> | { readonly kind: 'waiting' };
  /** Where it waits now, in the order its calls were made. */
  readonly waits: readonly Wait[];
  /**
   * What the calls into it did in the segment, in order (run/instances/invocations.ts `CallRan`),
   * a job loop's left out; of a panicked segment, the calls it began, which never happened (§14)
   * but are what failed.
   */
  readonly calls: readonly CallRan[];
  /**
   * How many calls into it still run as it commits, begun and not returned: with one, an instance
   * `waiting` with no wait runs on under an await of the std's own (a block's of its one call).
   */
  readonly open: number;
}

/** What a host hears of the instances it doesn't advance itself: their log records and panics. */
export interface HostReports {
  readonly logs: (records: readonly LogRecord[]) => void;
  readonly panicked: (instance: string, panic: ReportedPanic) => void;
  /**
   * An instance committed (§14): a segment, told before what it did leaves it, or the panic that
   * failed one, heard by a call or not (`panicked` tells only one no call heard).
   */
  readonly committed?: (commit: Commit) => void;
  /**
   * Where a live run's calls wait now, told each time that changed as the world ran it: a live
   * run commits nothing, so this is all a host hears of where its code stands.
   */
  readonly waiting?: (instance: string, waits: readonly Wait[]) => void;
  /**
   * An instance delegated a job (§14), told as the segment that did commits. With `HostCall.job`
   * it is the job link: what a job does as live code, tied to the `delegate` that asked for it.
   */
  readonly delegated?: (delegation: Delegation) => void;
}

/** What a host hears of a panic no call heard. */
export interface ReportedPanic {
  readonly message: string;
  readonly trace: string;
}

/**
 * What each step of a host's programs may spend (§14, *Budgets*), so code a host's users write can't
 * stall it; an absent field is unlimited.
 *
 * - **Fuel, not time.** It counts the Definition's events (run/executions/fuel.ts), which every
 *   backend counts alike, so a step over budget panics at the same point on every run and retry; a
 *   wall-clock deadline would let a retry pass or fail differently.
 * - **A step** is a segment of an instance, from what wakes it to its commit, or a live run's stretch
 *   from being driven to having nothing ready.
 * - **The snapshot cap** bounds what a commit persists, in UTF-8 bytes of the snapshot's text.
 * - Heap limits stay the host's (a worker's limits), which the run maps to a panic as engine limits
 *   already are (natives/panic.ts).
 */
export interface Budget {
  /** The fuel units a step may spend. */
  readonly fuel?: number;
  /** The UTF-8 bytes a committed snapshot may take. */
  readonly snapshotBytes?: number;
}

/** What a host gives each call of its that runs code, beside the runtime's binding. */
export interface HostEntry {
  /** The externs it binds the program's to (§17.2); none by default. */
  readonly externs?: HostExterns;
  /** What each step it runs may spend, over the runtime's budget field by field. */
  readonly budget?: Budget;
}
