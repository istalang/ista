/**
 * The one run of a session as it stands (session.ts), and the runner it is on: none yet, live,
 * or ended, each state holding only what it can have; and how a page is told of it.
 */

import type { EventOf, RunEnd } from '../protocol/page-events.ts';
import type { RunnerLink } from './runner-link.ts';

/** A runner as its session holds it: loaded once, which every start waits for. */
export interface Runner {
  readonly link: RunnerLink;
  readonly loaded: Promise<void>;
}

/**
 * The run as it stands. Before the first start it has a runner once a build is taken, loaded and
 * showing its stand-ins; an ended one has none, its runner killed as it ended.
 */
export type Run =
  | { readonly life: 'none'; readonly runner: Runner | undefined }
  | {
      readonly life: 'live';
      readonly runner: Runner;
      /** How many starts it took, which names each but `main`. */
      starts: number;
      /** Whether its runner serves the contexts, no start running. */
      isServing: boolean;
    }
  | { readonly life: 'ended'; readonly end: RunEnd };

/** The runner `run` is on, while it has one. */
export const runnerOf = (run: Run): Runner | undefined =>
  run.life === 'ended' ? undefined : run.runner;

/** What of a run its state does not say. */
interface AroundRun extends Pick<EventOf<'run'>, 'run' | 'paused' | 'build'> {
  /** What its runner found as it loaded that refuses every start. */
  readonly loaded: EventOf<'run'>['refused'];
}

/** `run` as a page reads it. */
export function runShown(run: Run, { loaded, ...around }: AroundRun): EventOf<'run'> {
  const { unanswered = [], refusals = [] } = loaded ?? {};
  const isRefused = unanswered.length + refusals.length > 0;
  const busySince = runnerOf(run)?.link.busySince;
  return {
    kind: 'run',
    life: run.life,
    ...around,
    ...(run.life === 'ended' ? { end: run.end } : {}),
    ...(isRefused ? { refused: { unanswered, refusals } } : {}),
    ...(busySince === undefined ? {} : { busySince }),
  };
}
