/**
 * Where a run's calls wait (instance-state.ts `Wait`), read off its parked calls when a host asks:
 * an instance's as it commits, a live run's as the world ran it (host/binding.ts `HostReports`).
 *
 * - **A wait is a parked call's, on something no call of the run gives.** A call awaiting another
 *   call's future only stands in that one's chain, which gives the wait its place: the nearest
 *   frame of the author's own code, the call waiting first, then those awaiting it.
 * - **Only what the author's code led to.** A wait with no frame of the author's in its chain is
 *   the runtime's own (a job loop's, in the run serving it or in the instance it calls into), and
 *   is left out, told by the Definition's mark, so a release build's are left out alike.
 * - **What it is on** is asked of what owns each kind of future: the run's timers, its end
 *   watches, and what live code alone awaits, a host's filling and a call into a context
 *   (`Future.outside`), neither ever in a snapshot.
 * - Asked through `Run.waits`, the run's own answer, never read off its parts by a host. Anything else is `other`, once per call.
 */

import { parkOf } from '../../../definition/run/run-frames.ts';
import { frameOf } from '../../../definition/run/run-tables.ts';
import type { Wait, WaitCause } from '../../instance-state.ts';
import type { Execution, Frame } from '../objects/execution.ts';
import { Future } from '../objects/future.ts';
import type { Run } from '../run.ts';

/** Where each call of `run` waits that the author's code led to, in the order they were made. */
export function waitsOf(run: Run): readonly Wait[] {
  return run.executions.parked().flatMap((parked) => {
    const causes = causesOf(run, parked);
    const chain = [parked.frame, ...run.executions.awaitersOf(parked)];
    if (causes.length === 0 || !chain.some((frame) => isAuthored(run, frame))) {
      return [];
    }
    const site = run.traces.authoredOf(chain);
    const waypoint = waypointOf(run, parked.frame);
    return causes.map((cause) => ({ site, waypoint, ...cause }));
  });
}

/** What `parked` waits on that no call of its run gives: each known cause, or `other` once. */
function causesOf(run: Run, parked: Execution): readonly WaitCause[] {
  const outside = parked.awaiting.filter(
    (awaited): awaited is Future & typeof awaited =>
      awaited instanceof Future && awaited.execution === undefined,
  );
  const known = outside.flatMap((future) => causeOf(run, future) ?? []);
  return known.length === 0 && outside.length > 0 ? [{ kind: 'other' }] : known;
}

function causeOf(run: Run, future: Future): WaitCause | undefined {
  const until = run.timers.dueOf(future);
  if (until !== undefined) {
    return { kind: 'timer', until };
  }
  const instance = run.endWatches.watched(future);
  return instance === undefined ? future.outside : { kind: 'instance', instance };
}

function isAuthored(run: Run, frame: Frame): boolean {
  const entry = run.tables.functions[frame.function];
  return entry?.kind === 'code' && entry.authored === true;
}

/** The waypoint `frame` stands at, if its code named the wait (§18). */
function waypointOf(run: Run, frame: Frame): string | undefined {
  const shape = frameOf(run.tables, frame.function);
  return shape === undefined || frame.parkedAt === undefined
    ? undefined
    : parkOf(shape, frame.parkedAt)?.waypoint;
}
