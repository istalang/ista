/**
 * The one run of a session as it stands (session.ts), and the runner it is on: none yet, live,
 * or ended, each state holding only what it can have.
 */

import type { RunEnd } from '../protocol/page-events.ts';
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
      /** The call a crash was let through to, which ends the run once the program has it. */
      crashed: number | undefined;
    }
  | { readonly life: 'ended'; readonly end: RunEnd };

/** The runner `run` is on, while it has one. */
export const runnerOf = (run: Run): Runner | undefined =>
  run.life === 'ended' ? undefined : run.runner;
