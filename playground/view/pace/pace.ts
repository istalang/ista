/**
 * The pace of a run, read once for the timeline and the debugger: whether it plays or can be set, and the
 * word a paused one goes by. Each place says the rest in its own words.
 *
 * Before a first start the pace is set in the debugger's Pause box alone, as the canvas has it:
 * the timeline's Play and steps wait for a run.
 */

import type { Viewed } from '@istalang/ista/playground';

/** Whether the run goes on: answers and due timers pass as they come. */
export const isPlaying = ({ run }: Pick<Viewed, 'run'>): boolean =>
  run?.life === 'live' && !run.paused;

/**
 * Whether pausing at every await can be chosen: a build is taken and nothing refuses its start,
 * before a first start and once a run is over too, where it is how the next run begins (the drawing, NextDebug: its stopped scene keeps it).
 */
export const canChoosePause = ({ run, build }: Pick<Viewed, 'run' | 'build'>): boolean =>
  build?.taken !== undefined && run !== undefined && run.refused === undefined;

/** A run that lets nothing pass, in the word every place says it by. */
export const PAUSED = 'Paused';

/**
 * Whether a timer the clock reached is held: nothing passes, which only a paused run says, of the
 * present. Playing, it is about to go off; of a place gone by nothing kept tells which it was.
 */
export const holdsDue = ({ run }: Pick<Viewed, 'run'>): boolean =>
  run?.life === 'live' && run.paused;
