/**
 * The one run of a session as it stands (session.ts), and the runner it is on: none yet, live,
 * or ended, each state holding only what it can have; and how a page is told of it.
 */

import type { BuildShown } from '../protocol/build-shown.ts';
import type { EventOf, RunEnd } from '../protocol/page-events.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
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

/**
 * How the failure of the live run `name` ends its run; none where the run goes on. `main`'s ends
 * it as its panic, and so does the one serving the contexts, as the panic of the job that failed
 * it: nothing runs their jobs any more. A panic of no job's is the serving loop's own, the
 * toolchain's bug.
 */
export function endedByFailure(
  name: string,
  message: string,
  standing: Pick<StartsAndContexts, 'isMain' | 'jobFailedIn'>,
): RunEnd | undefined {
  if (standing.isMain(name)) {
    return { how: 'panicked', by: { start: name }, message };
  }
  if (name !== servingName) {
    return undefined;
  }
  const by = standing.jobFailedIn(name);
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
