/**
 * Which run a host is told of, or names (`RunNamed`), and whose code ran what it is told
 * (`Ran`): a run's own, or a delegated job's.
 *
 * - **A job is told apart from the run serving it:** a job an instance delegates (§14) runs as
 *   live code of whichever live run opened the runtime serving that instance, so by the run alone
 *   a host would read a context's work as its caller's. What that code does, where it waits and
 *   what it logs is the job's (`JobRan`).
 * - **A job runs once per attempt:** one let go of unanswered (its loop taken over, its server's
 *   run ended) is run again under the same number, as another attempt, which is another `JobRan`:
 *   the first one's frames and waits are no part of the second.
 */

import type { JobLink } from './jobs.ts';

/**
 * A run by what it is and its name: an instance, whose durable runs follow each other, or a live
 * run. The one shape wherever a host is told which run, or says which: an instance and a live run
 * may bear one name (a start `main` calling into a context `main`), so a name alone, or a flag
 * beside it, would have each reader work out which.
 */
export interface RunNamed {
  readonly kind: 'instance' | 'live';
  readonly name: string;
}

/**
 * A delegated job as live code runs it: the job (`JobLink`) and which attempt this is, numbered
 * among every attempt its runtime began, of any job, so no two bear one number.
 */
export interface JobRan extends JobLink {
  readonly kind: 'job';
  readonly attempt: number;
}

/** Whose code ran something a host is told: a run's own, or a job's in the run serving it. */
export type Ran = RunNamed | JobRan;

/** A text naming `ran` apart from every other in its runtime. */
export const ranKey = (ran: Ran): string =>
  ran.kind === 'job'
    ? `job ${String(ran.attempt)} ${String(ran.job)} ${ran.instance}`
    : `${ran.kind} ${ran.name}`;
