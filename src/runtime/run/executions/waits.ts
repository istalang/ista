/**
 * Where a run's calls wait (`Wait`), read off its parked calls when a host asks:
 * an instance's as it commits, a live run's as the world ran it (host/binding.ts `HostReports`).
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
 * - Asked through `Run.waits`, the run's own answer, never read off its parts by a host.
 */

import { parkOf } from '../../../definition/run/run-frames.ts';
import { frameOf } from '../../../definition/run/run-tables.ts';
import type { Site } from '../../instance-state.ts';
import { isWritten } from '../compiled/traces/code-owners.ts';
import type { Execution, Frame } from '../objects/execution.ts';
import { Future } from '../objects/future.ts';
import type { Run } from '../run.ts';

/**
 * Where a call of the program's own code waits, its author's or a library's, or one of the std
 * that it led to,
 * and on what: a timer, another instance (its end, or a call into it), a host's answer to an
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
   * (compiled/recording/events.ts): what leads from a wait to its stack there.
   */
  readonly frame?: number;
} & (
  | { readonly kind: 'timer'; readonly until: bigint }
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

/** Where each call of `run` waits that the program's own code led to, in the order they were made. */
export function waitsOf(run: Run): readonly Wait[] {
  return run.executions.parked().flatMap((parked) => {
    const causes = causesOf(run, parked);
    const chain = [parked.frame, ...run.executions.awaitersOf(parked)];
    const own = chain.find((each) => isWritten(run.tables, each.function));
    if (causes.length === 0 || own === undefined) {
      return [];
    }
    const site = run.traces.siteOf(chain);
    const waypoint = waypointOf(run, parked.frame);
    const frame = run.recorder.toldFrame(own.execution.object);
    const place = { site, waypoint, ...(frame === undefined ? {} : { frame }) };
    return causes.map((cause) => ({ ...place, ...cause }));
  });
}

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
    return { kind: 'timer', until };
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
