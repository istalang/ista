/**
 * What is awaited, said one way: what a start or a context waits on (page-events.ts `WaitShown`)
 * and what a future held in a variable is of (record-protocol.ts), so a page shows both alike and
 * goes from either to the same context, call or panel.
 */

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
