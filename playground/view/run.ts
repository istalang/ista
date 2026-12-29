/**
 * How a run stands, read once for the frame and every panel (the canvas, Words and Messages):
 * whether it is over and how it ended, and what refuses every start. Each place says it in its
 * own words; what is the case is decided here alone.
 */

import type { EventOf, RunEnd, Viewed } from '@istalang/ista/playground';
import { functionName } from '../kit/words/function-name.ts';
import { type AwaitedWords, awaitedPlainly } from '../kit/words/recorded.ts';

type Run = Pick<Viewed, 'run'>;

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

/** What refuses every start: a call nothing answers on the spot, or stand-ins that did not start. */
export type StartRefusal =
  | { readonly kind: 'unanswered'; readonly extern: string }
  | { readonly kind: 'standIns'; readonly refusals: readonly string[] };

export function startRefusal({ run }: Run): StartRefusal | undefined {
  const { unanswered = [], refusals = [] } = run?.refused ?? {};
  const [first] = unanswered;
  if (first !== undefined) {
    return { kind: 'unanswered', extern: functionName(first) };
  }
  return refusals.length > 0 ? { kind: 'standIns', refusals } : undefined;
}

export const CANNOT_START = 'The program cannot start';

/** What refuses every start, as a button says it; undefined where nothing does. */
export function refusalWords(viewed: Run): string | undefined {
  const refusal = startRefusal(viewed);
  if (refusal === undefined) {
    return undefined;
  }
  return refusal.kind === 'unanswered'
    ? `Nothing can start until something answers ${refusal.extern}.`
    : 'Nothing can start until every stand-in has started.';
}

/** The name of the function a call's key spells, or a stand-in's own title of the call. */
export function callWords({ key, words }: EventOf<'call'>): string {
  return words?.title ?? functionName(key);
}

/**
 * What is awaited, in the run's words: an external call by its name where the run holds it, and
 * anything else as its event alone says it. A wait and a future of the same thing read alike.
 */
export const awaitedWords =
  ({ calls }: Pick<Viewed, 'calls'>): AwaitedWords =>
  (of) => {
    const call = of.call === undefined ? undefined : calls.get(of.call);
    return call === undefined ? awaitedPlainly(of) : `call ${callWords(call)}`;
  };

/** The name the session gives the start of the program's `main`. */
const mainStart = 'main';

/** Whether the program's `main` runs now. */
export const mainRuns = (viewed: Pick<Viewed, 'starts' | 'run'>): boolean =>
  viewed.starts.has(mainStart) && !isEnded(viewed);

/** Whether the run started with the program's `main`. */
export const ranMain = ({ starts }: Pick<Viewed, 'starts'>): boolean => starts.has(mainStart);
