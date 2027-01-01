/**
 * The one run of a session as it stands (session.ts), and the runner it is on: none yet, live,
 * or ended, each state holding only what it can have; and how a page is told of it.
 */

import type { BuildShown } from '../protocol/build-shown.ts';
import type { EventOf, RunEnd } from '../protocol/page-events.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import type { Calls } from './run/calls.ts';
import type { StartsAndContexts } from './run/starts-and-contexts.ts';
import type { RunnerLink } from './runner-link.ts';

/**
 * The run as it stands. Before the first start it has a runner once a build is taken, loaded and
 * showing its stand-ins; an ended one has none, its runner killed as it ended.
 */
export type Run =
  | { readonly life: 'none'; readonly runner: RunnerLink | undefined }
  | {
      readonly life: 'live';
      readonly runner: RunnerLink;
      /** How many starts it took, which names each but `main`. */
      starts: number;
      /** Whether its runner serves the contexts, no start running. */
      isServing: boolean;
    }
  | { readonly life: 'ended'; readonly end: RunEnd };

/** The live run serving a run's contexts while no start does, as its runner names it (a turn's `serve`). */
export const servingName = 'playground';

/** What of a run says what a live run's failure is to it. */
interface FailedIn {
  readonly standing: Pick<StartsAndContexts, 'isMain' | 'jobFailedIn'>;
  readonly calls: Pick<Calls, 'crashedBy'>;
}

/**
 * How the failure of the live run `name` ends its run; none where the run goes on. `main`'s ends
 * it, and so does that of the run serving the contexts, which nothing runs the jobs of any more.
 * It is the panic of the job that failed in it, where one did: a job's panic fails the run serving
 * it, which never called what panicked. Else `main`'s own; in the serving run, whose loop is the
 * std's, the toolchain's bug. Not where a crash let through did it, which ends the run as itself.
 */
export function endedByFailure(
  name: string,
  message: string,
  { standing, calls }: FailedIn,
): RunEnd | undefined {
  const isMain = standing.isMain(name);
  if (calls.crashedBy !== undefined || !(isMain || name === servingName)) {
    return undefined;
  }
  const by = standing.jobFailedIn(name) ?? (isMain ? { start: name } : undefined);
  return by === undefined ? { how: 'failed', message } : { how: 'panicked', by, message };
}

/** The runner `run` is on, while it has one. */
export const runnerOf = (run: Run): RunnerLink | undefined =>
  run.life === 'ended' ? undefined : run.runner;

/** What of a run its state does not say. */
interface AroundRun extends Pick<EventOf<'run'>, 'run' | 'paused'> {
  /** The build it runs. */
  readonly taken: Pick<BuildShown, 'number' | 'interface'> | undefined;
  /** What its runner found as it loaded: what refuses every start, and who implements an extern. */
  readonly loaded: Extract<Told, { kind: 'loaded' }> | undefined;
}

/** `run` as a page reads it. */
export function runShown(run: Run, { taken, loaded, ...around }: AroundRun): EventOf<'run'> {
  const { unanswered = [], refusals = [] } = loaded ?? {};
  const isRefused = unanswered.length + refusals.length > 0;
  const busySince = runnerOf(run)?.busySince;
  const leftToPerson =
    loaded &&
    taken?.interface.externs
      .filter(({ key, async: waits }) => waits && loaded.implementers[key] === undefined)
      .map(({ key }) => key);
  return {
    kind: 'run',
    life: run.life,
    ...around,
    build: taken?.number,
    ...(run.life === 'ended' ? { end: run.end } : {}),
    ...(isRefused ? { refused: { unanswered, refusals } } : {}),
    ...(leftToPerson === undefined ? {} : { leftToPerson }),
    ...(busySince === undefined ? {} : { busySince }),
  };
}
