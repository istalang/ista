/**
 * How a run stands, read once for the frame and every panel (the canvas, Words and Messages):
 * whether it is over and how it ended, and what refuses every start. Each place says it in its
 * own words; what is the case is decided here alone.
 */

import type { EventOf, RunEnd, Viewed } from '@istalang/ista/playground';
import { functionName } from '@istalang/ista/playground';

export type Run = Pick<Viewed, 'run'>;

/** Whether the run is over: what it left is shown, and nothing of it can be answered or moved. */
export const isEnded = ({ run }: Run): boolean => run?.life === 'ended';

/** How the run ended; undefined while it has not. */
export function runEnd({ run }: Run): RunEnd | undefined {
  return run?.life === 'ended' ? (run.end ?? { how: 'finished' }) : undefined;
}

/** Whether a run ended as the program or the person meant it to, and not by a failure. */
export const endedWell = ({ how }: RunEnd): boolean => how === 'stopped' || how === 'finished';

const ends: Readonly<Record<RunEnd['how'], string>> = {
  stopped: 'Stopped',
  finished: 'Ended',
  crashed: 'The run ended',
  panicked: 'The run ended',
  failed: 'The run ended',
};

/** How the run ended, in a word or three; undefined while it has not. */
export function endedWords(viewed: Run): string | undefined {
  const end = runEnd(viewed);
  return end && ends[end.how];
}

/** What every ended run is followed by, said wherever an end is. */
export const BEGINS_CLEAN = 'The next start begins clean.';

/** The name of the function a call's key spells, or a stand-in's own title of the call. */
export function callWords({ key, words }: EventOf<'call'>): string {
  return words?.title ?? functionName(key);
}

const mainOf = ({ starts }: Pick<Viewed, 'starts'>) =>
  [...starts.values()].find(({ isMain }) => isMain);

/** Whether the program's `main` runs now. */
export const mainRuns = (viewed: Pick<Viewed, 'starts' | 'run'>): boolean =>
  mainOf(viewed) !== undefined && !isEnded(viewed);

/** Whether the run started with the program's `main`. */
export const ranMain = (viewed: Pick<Viewed, 'starts'>): boolean => mainOf(viewed) !== undefined;
