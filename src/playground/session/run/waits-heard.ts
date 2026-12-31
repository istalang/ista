/**
 * The waits of a start, a context or a job as its session keeps them heard, and as a page is told
 * them (starts-and-contexts.ts keeps them; docs/arch/playground.md, The run).
 *
 * - **A wait carries no time** as the runtime tells it, so it is stamped when first heard, and
 *   keeps that time while the same wait is told again.
 * - **A wait told `other` and then with its cause, from the same frame at the same line, is one
 *   wait:** a live run is told waiting before the context it called into is known.
 * - **A wait on a call** names the call it is on and the stand-in whose module implements it,
 *   which is the panel it belongs to. A wait on a delegated job is on the call that job's live
 *   code made last (calls.ts `madeByJob`).
 * - **A crash fails what it came into where that waited** (`waitFailedAt`): the job at its wait on
 *   the call, the context at its wait on the job, the start at its wait on that context, else the
 *   wait it stood on (../../history/waits-stood.ts).
 */

import type { WaitCause } from '../../../runtime/observer/waits.ts';
import { waitStoodOn } from '../../history/waits-stood.ts';
import { type Awaited, callAwaited, type WaitShown } from '../../protocol/awaited.ts';
import { contextOf, type RanBy, sameRan } from '../../protocol/ran-by.ts';
import type { WaitTold } from '../../protocol/runner/runner-told.ts';
import type { TimeTold } from '../../protocol/values/time-told.ts';
import type { Calls, Crashed } from './calls.ts';
import type { WaitHeard } from './moments.ts';

const sameCause = (first: WaitTold, second: WaitTold) =>
  JSON.stringify(first) === JSON.stringify(second);

const placeOf = ({ site, waypoint, frame }: WaitTold) => JSON.stringify([site, waypoint, frame]);

/** Whether `told` is the wait `heard`, its cause known since (the banner). */
const isKnownBetter = (heard: WaitTold, told: WaitTold) =>
  heard.kind === 'other' && placeOf(heard) === placeOf(told);

/**
 * `waits` as heard at `since`: each that stood `before` is the wait it was, keeping when it first
 * was, its cause as told now.
 */
export function heardNow(
  before: readonly WaitHeard[],
  waits: readonly WaitTold[],
  since: number,
): readonly WaitHeard[] {
  return waits.map((wait) => {
    const stood = before.find(
      (heard) => sameCause(heard.wait, wait) || isKnownBetter(heard.wait, wait),
    );
    if (stood === undefined) {
      return { wait, since };
    }
    stood.wait = wait;
    return stood;
  });
}

interface Seams {
  readonly calls: Calls;
  /** The stand-in whose module implements the extern `key`, if one does. */
  readonly standInOf: (key: string) => string | undefined;
}

/** The call a wait of `by` by `cause` is on: the one filling the future awaited, or its job's last. */
function callOf(by: RanBy, cause: TimeTold<WaitCause> & { kind: 'call' | 'job' }, calls: Calls) {
  if (cause.kind === 'call') {
    return calls.filling(by, cause.future);
  }
  // A start delegates no job.
  const context = contextOf(by);
  return context === undefined ? undefined : calls.madeByJob(context, cause.job);
}

/** What `by` awaits by `cause`, as a page is told it: a wait's, or a future's a variable holds. */
export function awaitedBy(
  by: RanBy,
  cause: TimeTold<WaitCause>,
  { calls, standInOf }: Seams,
): Awaited {
  switch (cause.kind) {
    case 'timer':
      return { kind: 'timer', timer: cause.future, until: cause.until };
    case 'instance':
      return { kind: 'instance', instance: cause.instance };
    case 'call':
    case 'job': {
      const call = callOf(by, cause, calls);
      const standIn = call === undefined ? undefined : standInOf(call.key);
      const context = cause.kind === 'job' ? contextOf(by) : undefined;
      return {
        kind: cause.kind,
        ...(context === undefined || cause.kind !== 'job'
          ? {}
          : { job: { context, number: cause.job } }),
        ...(call === undefined ? {} : { call: call.call }),
        ...(standIn === undefined ? {} : { standIn }),
      };
    }
    default:
      return { kind: 'other' };
  }
}

/** The wait `heard`, which is on `awaited`, as a page is told it. */
export const waitShown = (awaited: Awaited, { wait, since }: WaitHeard): WaitShown => ({
  ...awaited,
  since,
  site: wait.site,
  waypoint: wait.waypoint,
  ...(wait.frame === undefined ? {} : { frame: wait.frame }),
});

/**
 * The wait among `heard`, those `by` stood on, that `crashed` came into: the one on the call it
 * was let through to, else on the job that made that call, else on that job's context, else
 * the one it stood on, since what failed as it waited failed where it stood.
 */
export function waitFailedAt(
  by: RanBy,
  heard: readonly WaitHeard[],
  { call, by: made }: Crashed,
  awaited: (wait: WaitTold) => Awaited,
): WaitTold | undefined {
  const context = contextOf(made);
  const job = 'job' in made && sameRan(by, { context: made.job.context }) ? made.job : undefined;
  const waits = heard.map(({ wait }) => wait);
  return (
    waits.find((wait) => callAwaited(awaited(wait)) === call) ??
    waits.find((wait) => wait.kind === 'job' && wait.job === job?.number) ??
    waits.find((wait) => wait.kind === 'instance' && wait.instance === context) ??
    waitStoodOn(waits)
  );
}
