/**
 * Whether a run goes on or is held (docs/arch/playground.md, Stepping): the one reading of a run's
 * pace, for the session's view and every page. Only a live run has one: before a first start and
 * once it is over, it neither plays nor is paused, whatever was chosen for the next.
 */

/**
 * What a run does with a timer its clock reached: nothing once it is over (`never`), holds it
 * while paused (`held`), else lets it go off as it comes (`atOnce`).
 */
export type TimersPass = 'never' | 'held' | 'atOnce';

/** What of a view says its run's pace. */
interface Paced {
  readonly run: { readonly life: string; readonly paused: boolean } | undefined;
}

/** Whether the run goes on: answers and due timers pass as they come. */
export const isPlaying = ({ run }: Paced): boolean => run?.life === 'live' && !run.paused;

/** Whether the run is held: nothing passes until it is stepped or played. */
export const isPaused = ({ run }: Paced): boolean => run?.life === 'live' && run.paused;

/** How the timers of the run of `viewed` pass now; of a place gone by nothing kept tells, so `atOnce`. */
export function timersPass(viewed: Paced): TimersPass {
  if (viewed.run?.life === 'ended') {
    return 'never';
  }
  return isPaused(viewed) ? 'held' : 'atOnce';
}
