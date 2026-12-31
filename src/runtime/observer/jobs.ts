/** The jobs instances delegate (§14), and what ties each to the live code that runs it. */

import type { Site } from './sites.ts';

/**
 * A delegated job (§14), by its stable key: the instance that delegated it and its number there.
 * It ties what the job does as live code, in the run serving it, to the `delegate` that asked and
 * to the wait on its result (run/executions/waits.ts).
 */
export interface JobLink {
  readonly instance: string;
  readonly job: number;
}

/** A job an instance delegated in a segment it committed, and where its `delegate` stood. */
export interface Delegation extends JobLink {
  readonly site: Site | undefined;
  /** Where the author's code stood that led to it (`HostCall.authorSite`). */
  readonly authorSite: Site | undefined;
}
