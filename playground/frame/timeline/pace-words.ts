/**
 * The one line the timeline says of the pace (the canvas, Messages): what a step would let
 * through, what the run waits for, or why nothing moves. Said from what the session tells is
 * next, never guessed.
 */

import type { EventOf, Viewed } from '@istalang/ista/playground';
import { ranWords } from '../../kit/words/names.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { openCalls } from '../../view/calls.ts';
import type { Looked } from '../../view/history/position.ts';
import { canPace } from '../../view/pace.ts';
import { BEGINS_CLEAN, callWords, endedWell, endedWords, runEnd } from '../../view/run.ts';
import { CANNOT_START, startRefusal } from '../../view/start-refusal.ts';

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

function overWords(viewed: Viewed): string | undefined {
  if (startRefusal(viewed) !== undefined) {
    return `${CANNOT_START}.`;
  }
  const end = runEnd(viewed);
  if (end === undefined) {
    return undefined;
  }
  return `${endedWell(end) ? 'The program is over' : endedWords(viewed)}. ${BEGINS_CLEAN}`;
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
  // A stand-in may need the person with no call open (it was told to leave the next to them).
  const asking = [...viewed.standIns.values()].find(({ needsPerson }) => needsPerson);
  if (asking !== undefined) {
    return `Waiting for you: ${asking.standIn} leaves the next to you. The clock stays here until then.`;
  }
  return next === undefined ? 'Nothing is due.' : `Moving to ${next}`;
}

/** The timeline's line, as the run and the pace stand, or as the page looks at what ran. */
export function paceWords(viewed: Viewed, looked: Looked | undefined): string {
  if (looked !== undefined) {
    return `Replay of ${ranWords(looked.ran, viewed)}. Forward goes to the next line, whatever context ran it.`;
  }
  const over = overWords(viewed);
  if (over !== undefined) {
    return over;
  }
  if (viewed.run?.life !== 'live') {
    return viewed.run?.paused === true && canPace(viewed)
      ? 'Nothing is running. The next run starts paused: Forward lets one answer or timer through.'
      : 'Nothing is running.';
  }
  return viewed.run.busySince === undefined
    ? liveWords(viewed)
    : 'Time stands still while a line runs.';
}
