/**
 * What is awaited, said one way: what a start or a context waits on (`WaitShown`), what a
 * moment of it awaited or was answered by (page-events.ts), and what a future held in a variable
 * is of (record-protocol.ts), so a page shows them alike and goes from any to the same context,
 * call or panel.
 */

import type { Site } from '../../runtime/instance-state.ts';

export interface Awaited {
  readonly kind: 'timer' | 'instance' | 'call' | 'job' | 'other';
  /** A timer's due time. */
  readonly until?: number;
  /** The context awaited: its end, or a call into it. */
  readonly instance?: string;
  /** The external call awaited, where one is open: its own, or a delegated job's. */
  readonly call?: number;
  /** The stand-in whose module implements that call: the panel it belongs to. */
  readonly standIn?: string;
}

/** When and at which statement a timer was made. */
export interface TimerSet {
  readonly at: number;
  readonly site: Site | undefined;
}

/** Where a context or a start waits. */
export interface WaitShown extends Awaited {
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
  /**
   * Of a wait on a timer, where the timer was made, where the statement record told: seldom the
   * line that waits for it. On the wait, so it is known of a timer long gone off too.
   */
  readonly set?: TimerSet;
}
