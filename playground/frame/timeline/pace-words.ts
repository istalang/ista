/**
 * The one line the timeline says of the pace (the canvas, Messages): what a step would let
 * through, what the run waits for, or why nothing moves. Said from what the session tells is
 * next, never guessed.
 */

import type { EventOf, Viewed } from '@istalang/ista/playground';
import { ranWords } from '../../kit/words/names.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { openCalls } from '../../panels/answer/open-calls.ts';
import type { Replay } from '../../panels/debugger/replay.ts';
import { callWords } from '../../panels/shared/run-words.ts';

/** What `step` lets through, in words; undefined where a step lets nothing through. */
export function nextWords(
  viewed: Viewed,
  step: NonNullable<EventOf<'next'>>['step'] = viewed.next?.step,
): string | undefined {
  if (step === undefined) {
    return undefined;
  }
  if (step.kind === 'timer') {
    const { of, at } = step.timer;
    return `the timer for ${ranWords(of, viewed)}, ${dayAndTime(at, yearOf(viewed.clock ?? at))}`;
  }
  const call = viewed.calls.get(step.call);
  return call === undefined
    ? `the answer to call ${step.call}`
    : `the answer to ${callWords(call)} for ${ranWords(call.by, viewed)}`;
}

const CLEAN = 'The next start begins clean.';

function overWords({ run }: Viewed): string | undefined {
  if (run?.refused !== undefined) {
    return 'The program cannot start.';
  }
  if (run?.life !== 'ended') {
    return undefined;
  }
  const how = run.end?.how;
  return how === 'stopped' || how === 'finished' || how === undefined
    ? `The program is over. ${CLEAN}`
    : `The run ended. ${CLEAN}`;
}

function liveWords(viewed: Viewed): string {
  const next = nextWords(viewed);
  if (viewed.run?.paused === true) {
    return next === undefined
      ? 'Nothing to let through. An answer from you is next.'
      : `Forward lets through ${next}`;
  }
  // Everything waiting for the person, whatever is selected: the clock waits for all of it.
  const { inside } = openCalls({ ...viewed, selection: undefined });
  const [first, ...more] = inside;
  if (first !== undefined) {
    const others = more.length === 0 ? '' : ` and ${more.length} more`;
    return `Waiting for you: ${callWords(first)}${others}. The clock stays here until then.`;
  }
  return next === undefined ? 'Nothing is due.' : `Moving to ${next}`;
}

/** The timeline's line, as the run, the pace and a replay stand. */
export function paceWords(viewed: Viewed, replay: Replay | undefined): string {
  if (replay !== undefined) {
    return `Replay of ${ranWords(replay.ran, viewed)}. Forward goes to its next line.`;
  }
  const over = overWords(viewed);
  if (over !== undefined) {
    return over;
  }
  if (viewed.run?.life !== 'live') {
    return 'Nothing is running.';
  }
  return viewed.run.busySince === undefined
    ? liveWords(viewed)
    : 'Time stands still while a line runs.';
}
