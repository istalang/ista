/**
 * Why a run is over, in one sentence, for the one place that says it: the timeline's line. A run
 * that failed says what failed and why, in the program's or the runner's own words; one stopped
 * is told from one that finished.
 *
 * - **A panic is said of the function that panicked,** the person's innermost of its trace, with its
 *   own message: never dressed as the start that called it, nor as the context whose job it was.
 * - **A crashed call is said by its name and its crash's message,** as Calls names it.
 * - Rejected: a word alone ("The run ended"), the why left to a panel. No panel is sure to be open,
 *   and a failure with no reason on the page reads as the page's own.
 */

import {
  functionName,
  type RanBy,
  type RunEnd,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { ranWords, standingOf } from '../../kit/words/names.ts';
import { fileOf } from '../../kit/words/sites.ts';
import { callWords, runEnd } from '../../view/run.ts';

const closed = /[.!?]$/u;

/** A message of the program's or the runner's as a sentence of the page's: closed, once. */
const sentence = (message: string): string => (closed.test(message) ? message : `${message}.`);

/**
 * Who panicked as `by` did: the person's innermost function of its trace, and whose run it was, a
 * job's its context's.
 */
function panickedIn(by: RanBy, viewed: Viewed): string {
  const own = ranWords(by, viewed);
  const called = standingOf(trackOf(by), viewed)?.function;
  const inner = standingOf(by, viewed)?.error?.trace.find(
    (line) => line.kind === 'frame' && fileOf(line.site.module, viewed.build?.taken) !== undefined,
  );
  const name = inner?.kind === 'frame' ? functionName(inner.site.function) : undefined;
  return name === undefined || name === (called && functionName(called))
    ? `${own} panicked`
    : `${name} panicked, called by ${own}`;
}

const whys: {
  readonly [How in RunEnd['how']]: (end: RunEnd & { how: How }, viewed: Viewed) => string;
} = {
  stopped: () => 'The program was stopped.',
  finished: () => 'The program is over.',
  crashed: ({ call }, viewed) => {
    const crashed = viewed.calls.get(call);
    const what = crashed === undefined ? `Call ${call}` : callWords(crashed);
    return crashed?.outcome?.kind === 'crash'
      ? `${what} crashed: ${sentence(crashed.outcome.message)}`
      : `${what} crashed.`;
  },
  panicked: ({ by, message }, viewed) => `${panickedIn(by, viewed)}: ${sentence(message)}`,
  failed: ({ message }) => `The runner failed: ${sentence(message)}`,
};

/** Why the run is over (the banner); undefined while it is not. */
export function endedWhy(viewed: Viewed): string | undefined {
  const end = runEnd(viewed);
  return end && (whys[end.how] as (end: RunEnd, viewed: Viewed) => string)(end, viewed);
}

/** What became of a run a breakpoint had stopped, once it is over, said at the place it stopped at. */
const sinceStopped: Readonly<Record<RunEnd['how'], string>> = {
  stopped: 'The program was stopped since.',
  finished: 'The program ran on to its end since.',
  crashed: 'The program ran on until it failed.',
  panicked: 'The program ran on until it failed.',
  failed: 'The program ran on until it failed.',
};

/** What became of the run since a place it stopped at (`sinceStopped`); undefined while it lives. */
export function sinceWords(viewed: Viewed): string | undefined {
  const end = runEnd(viewed);
  return end && sinceStopped[end.how];
}
