/**
 * What a host that watches a run hears of it (host/binding/index.ts `HostBinding.observer`): a
 * playground's runner, or whatever shows a person where a program stands. Any other host gives
 * none, and a run then collects nothing for one.
 *
 * - **This folder is the whole of what a host may hear:** types, and the pure functions that build or
 *   read them. It names no run, no frame of one and none of its tables, so the run's insides change
 *   without a host's.
 * - **An observer hears a run whole:** every member is required, so no reader asks which part is
 *   there, and nothing beside it says what to tell. With one, a log record and a delegation say
 *   where they stand, which reads a stack each time.
 */

import type { InstanceState } from '../instance-state.ts';
import type { CallRan } from './calls-ran.ts';
import type { Delegation } from './jobs.ts';
import type { RecordEvent } from './record.ts';
import type { RunNamed } from './runs.ts';
import type { Wait } from './waits.ts';

export interface RunObserver {
  /**
   * An instance committed (§14): a segment, told before what it did leaves it, or the panic that
   * failed one, heard by a call or not (`HostReports.panicked` tells only one no call heard).
   */
  readonly committed: (commit: Commit) => void;
  /**
   * Where a live run's calls wait now, told each time that changed as the world ran it: a live
   * run commits nothing, so this is all a host hears of where its code stands.
   */
  readonly waiting: (run: RunNamed, waits: readonly Wait[]) => void;
  /**
   * An instance delegated a job (§14), told as the segment that did commits. With `HostCall.job`
   * it is the job link: what a job does as live code, tied to the `delegate` that asked for it.
   */
  readonly delegated: (delegation: Delegation) => void;
  /**
   * Who listens to the stream of the record (record.ts) a run of a recording build tells, an
   * instance's durable runs' or a live run's: asked once a stream; no listener, no record of it.
   */
  readonly recording: (of: RunNamed) => ((event: RecordEvent) => void) | undefined;
}

/** A commit of an instance (§14), as an observer hears of it. */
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
   * What the calls into it did in the segment, in order (calls-ran.ts),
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
