/**
 * What is awaited, said one way: what a start or a context waits on (`WaitShown`), what a
 * moment of it awaited or was answered by (page-events.ts), and what a future held in a variable
 * is of (record-protocol.ts), so a page shows them alike and goes from any to the same context,
 * call or panel. Types, but for the one reading of the call something awaited is on.
 */

import type { Site } from '../../runtime/observer/sites.ts';
import type { JobNamed, RanBy } from './ran-by.ts';

/** A union by kind: no field is optional that its kind always has. */
export type Awaited =
  /**
   * A timer, due at `until`: `timer` is the id of the future it fills in the run that made it, as
   * an external call's is, which tells two timers of one instant apart.
   */
  | { readonly kind: 'timer'; readonly timer: number; readonly until: number }
  /** A context: its end, or a call into it. */
  | { readonly kind: 'instance'; readonly instance: string }
  /**
   * An external call, its own (`call`) or a delegated job's (`job`): `call` where one is open, and
   * the stand-in whose module implements it, the panel it belongs to. A job's result is awaited
   * before any call of it is open, and of a job that calls nothing: `job` says which, by its
   * context and number, every attempt of it one job to what awaits it.
   */
  | { readonly kind: 'call'; readonly call?: number; readonly standIn?: string }
  | {
      readonly kind: 'job';
      readonly job?: Pick<JobNamed, 'context' | 'number'>;
      readonly call?: number;
      readonly standIn?: string;
    }
  | { readonly kind: 'other' };

/** The external call `awaited` is on, where it is on one that is open: its own, or its job's. */
export const callAwaited = (awaited: Awaited): number | undefined =>
  awaited.kind === 'call' || awaited.kind === 'job' ? awaited.call : undefined;

/** Where a context or a start waits. */
export type WaitShown = Awaited & {
  /** When the session first heard of it. */
  readonly since: number;
  readonly site: Site | undefined;
  readonly waypoint: string | undefined;
  /**
   * The frame it stands in, in its start's or context's statement record: `variables` of that
   * frame is the wait's stack as it stands, whatever steps the record dropped. A number, never a
   * step: a step is the window's, and leaves it while the wait stands.
   */
  readonly frame?: number;
};

/** An instant some timer of a run is due at: what fires, every timer of that run due by then together. */
export interface TimerNamed {
  readonly of: RanBy;
  readonly at: number;
}

/**
 * A timer something awaits, by the future it fills in its run (awaited.ts `Awaited.timer`): what
 * is shown, two of one instant being two.
 */
export interface TimerWaiting extends TimerNamed {
  readonly timer: number;
}
