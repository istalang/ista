/**
 * Where a call waits and on what, as a commit, a live run and the record tell it. A run reads it off
 * its parked calls (run/executions/waits.ts).
 */

import type { Ran, RunNamed } from './runs.ts';
import type { Site } from './sites.ts';

/**
 * Where a call of the program's own code waits, its author's or a library's, or one of the std
 * that it led to, and on what: a timer, another instance (its end, or a call into it), a host's answer to an
 * extern's call, the result of a job it delegated (§14), by the job's number in its instance, or
 * anything else, such as a value another call of the same instance gives.
 */
export type Wait = {
  /** Where the program's own code stands, a library's line too; none where the build keeps no names. */
  readonly site: Site | undefined;
  /** The waypoint it waits at, if its code named one (§18). */
  readonly waypoint: string | undefined;
  /**
   * The frame of that call in its run's record, where the run tells one
   * (record.ts): what leads from a wait to its stack there.
   */
  readonly frame?: number;
} /**
 * When it is due, and the id of the future it fills in its run: what tells two timers of one
 * instant apart.
 */ & (
  | { readonly kind: 'timer'; readonly until: bigint; readonly future: number }
  | { readonly kind: 'instance'; readonly instance: string }
  /**
   * The extern by its key, as a host binds it (`HostExterns`), the same in every build, and the
   * call by the id of the future it fills in its run, which its extern is told (`HostCall.future`).
   */
  | { readonly kind: 'call'; readonly extern: string; readonly future: number }
  | { readonly kind: 'job'; readonly job: number }
  | { readonly kind: 'other' }
);

/** What a wait is on. */
export type WaitCause = Wait extends infer Each
  ? Each extends Wait
    ? Omit<Each, 'site' | 'waypoint' | 'frame'>
    : never
  : never;

/** A run waiting on a timer, and when its earliest timer is due. */
export interface WaitingTimer {
  readonly of: RunNamed;
  readonly at: bigint;
}

/**
 * The timers a host fires: those due by `at` of the run it names, or of the live run serving the
 * job it names, whose live code awaits them.
 */
export interface TimersFired {
  readonly of: Ran;
  readonly at: bigint;
}
