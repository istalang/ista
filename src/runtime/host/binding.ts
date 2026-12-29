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
import type { LogRecord } from '../instance-state.ts';
import type { Natives } from '../natives/index.ts';
import type { Recording } from '../run/compiled/recording/recording.ts';
import type { HolderTestMode } from '../run/holders/lifetimes/index.ts';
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
  /** Called as a run of its prints a trace (run/compiled/traces.ts), for who asks what a run read. */
  readonly traced?: () => void;
  /**
   * The stream a run of `instance` tells its record into, where the program is a recording build
   * and somebody listens: one per instance and kind of run, its durable runs or its live one, the
   * same one each time it is asked for (run/compiled/recording/recording.ts). A snapshot read in a
   * world apart is no run of the instance's, and tells nothing.
   */
  readonly recording?: (instance: {
    readonly name: string;
    readonly durable: boolean;
  }) => Recording | undefined;
  readonly holderTestMode?: HolderTestMode;
}

/** What a host hears of the instances it doesn't advance itself: their log records and panics. */
export interface HostReports {
  readonly logs: (records: readonly LogRecord[]) => void;
  readonly panicked: (instance: string, panic: ReportedPanic) => void;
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
