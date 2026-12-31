/**
 * What a world gives each run it makes (run/externs.ts `RunSeams`) of its host's binding: its
 * budget, who asks what it read, and, where the run is its instance's own, who watches it.
 */

import type { Natives } from '../../natives/index.ts';
import type { RunSeams } from '../../run/externs.ts';
import type { World } from '../../run/instances/world.ts';
import type { HostBinding } from '../binding.ts';
import type { Recordings } from '../entries/recordings.ts';
import type { WorldProgram } from './program.ts';

/** What a run is made with that its world doesn't hold alike for each. */
export type RunMade = Pick<RunSeams, 'instance' | 'clock' | 'seed' | 'log'>;

/** What a world's runs share. */
export interface SharedByRuns {
  readonly binding: HostBinding;
  /** The std's natives, with the host's externs bound to its extern declarations. */
  readonly natives: Natives;
  /** The streams its recording builds' runs tell, where the host watches. */
  readonly recordings: Recordings | undefined;
}

/**
 * The seams of a run of `program` in `world`, `made` as it says; `isApart` where it is a reading of
 * a snapshot in a world of its own, which is no run of the instance's, so nobody hears of it.
 */
export function runSeams(
  { binding, natives, recordings }: SharedByRuns,
  { tables, hash }: WorldProgram,
  made: RunMade,
  { world, isApart }: { readonly world: World; readonly isApart: boolean },
): RunSeams {
  return {
    ...made,
    natives,
    world,
    version: hash,
    holderTestMode: binding.holderTestMode,
    fuel: binding.budget?.fuel,
    buildTime: binding.buildTime,
    traced: binding.traced,
    ...(isApart
      ? {}
      : {
          observer: binding.observer,
          recording: recordings?.of(made.instance.named, tables),
          jobRecording: (job) => recordings?.of(job, tables),
        }),
  };
}
