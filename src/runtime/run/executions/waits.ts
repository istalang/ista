/**
 * Where a run's calls wait (`Wait`), read off its parked calls when a host asks:
 * an instance's as it commits, a live run's as the world ran it (observer/observer.ts).
 *
 * - **A wait is a parked call's, on something no call of the run gives.** A call awaiting another
 *   call's future only stands in that one's chain, which gives the wait its place: the nearest
 *   frame of the program's own code, its author's or a library's, the call waiting first, then
 *   those awaiting it.
 * - **Only what the program's own packages led to.** A wait with no written frame in its chain is
 *   the runtime's own (a job loop's, in the run serving it or in the instance it calls into), and
 *   is left out, told by the Definition's mark (`written`), so a release build's are left out
 *   alike. A library's own is told whether or not its author's code called it: a context may run
 *   a library's function with none of the author's in it.
 * - **What it is on** is asked of what owns each kind of wait: the call that delegated a job
 *   (`Execution.awaitsJob`), then of what owns each kind of future: the run's timers, its end
 *   watches, and what live code alone awaits, a host's filling and a call into a context
 *   (`Future.outside`), neither ever in a snapshot.
 *   Anything else is `other`, once per call.
 * - **A wait is the job's whose live code waits** (`WaitOf.job`): the job its call runs, or a call
 *   awaiting it does, so a run serving jobs tells its own waits and each
 *   job's apart (observer/runs.ts `JobRan`). A job's is told with no written frame left in its
 *   chain too, at no line: what it delegated gave back a future and returned, and the job waits
 *   on it all the same. Its wait on its own instance from no written frame is the runtime's, the
 *   reply that ends it, and left out as the job loop's are.
 * - Asked through `Run.waits` and `Run.waitsByJob`, the run's own answers, never read off its
 *   parts by a host.
 */

import { parkOf } from '../../../definition/run/run-frames.ts';
import { frameOf } from '../../../definition/run/run-tables.ts';
import type { JobRan } from '../../observer/runs.ts';
import type { Wait, WaitCause } from '../../observer/waits.ts';
import { isWritten } from '../compiled/traces/code-owners.ts';
import type { Execution, Frame } from '../objects/execution.ts';
import { Future } from '../objects/future.ts';
import type { Run } from '../run.ts';

/** A wait, and the job whose live code it is; none for one of the run's own code. */
export interface WaitOf {
  readonly wait: Wait;
  readonly job: JobRan | undefined;
}

/** Where each call of `run` waits that the program's own code led to, in the order they were made. */
export const waitsOf = (run: Run): readonly Wait[] => waitsWithJobs(run).map(({ wait }) => wait);

/** `waitsOf`, each wait with the job it is of (the banner). */
export function waitsWithJobs(run: Run): readonly WaitOf[] {
  return run.executions.parked().flatMap((parked) => {
    const causes = causesOf(run, parked);
    const chain = [parked.frame, ...run.executions.awaitersOf(parked)];
    const own = chain.find((each) => isWritten(run.tables, each.function));
    const job = chain.find((each) => each.execution.job !== undefined)?.execution.job;
    const told = own === undefined ? causes.filter((cause) => isOfJob(cause, job)) : causes;
    if (told.length === 0) {
      return [];
    }
    const site = run.traces.siteOf(chain);
    const waypoint = waypointOf(run, parked.frame);
    const frame = own && run.recorder?.toldFrame(own.execution.object);
    const place = { site, waypoint, ...(frame === undefined ? {} : { frame }) };
    return told.map((cause) => ({ wait: { ...place, ...cause }, job }));
  });
}

/** Whether `cause`, of a wait with no written frame in its chain, is what `job` delegated awaits (the banner). */
const isOfJob = (cause: WaitCause, job: JobRan | undefined): boolean =>
  job !== undefined && !(cause.kind === 'instance' && cause.instance === job.instance);

/** What `parked` waits on that no call of its run gives: each known cause, or `other` once. */
function causesOf(run: Run, parked: Execution): readonly WaitCause[] {
  if (parked.awaitsJob !== undefined) {
    return [{ kind: 'job', job: parked.awaitsJob }];
  }
  const outside = parked.awaiting.filter(
    (awaited): awaited is Future & typeof awaited =>
      awaited instanceof Future && awaited.execution === undefined,
  );
  const known = outside.flatMap((future) => causeOf(run, future) ?? []);
  return known.length === 0 && outside.length > 0 ? [{ kind: 'other' }] : known;
}

/** What `future` is of, where something of `run` owns it: a timer, an end watch, what is outside it. */
export function causeOf(run: Run, future: Future): WaitCause | undefined {
  const until = run.timers.dueOf(future);
  if (until !== undefined) {
    return { kind: 'timer', until, future: future.object };
  }
  const instance = run.endWatches.watched(future);
  return instance === undefined ? future.outside : { kind: 'instance', instance };
}

/** The waypoint `frame` stands at, if its code named the wait (§18). */
function waypointOf(run: Run, frame: Frame): string | undefined {
  const shape = frameOf(run.tables, frame.function);
  return shape === undefined || frame.parkedAt === undefined
    ? undefined
    : parkOf(shape, frame.parkedAt)?.waypoint;
}
