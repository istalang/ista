/**
 * The one line the timeline says of the pace (the canvas, Messages): what a step would let
 * through, what the run waits for, or why nothing moves. Said from what the session tells is
 * next, never guessed.
 */

import { type EventOf, isSamePlace, type RanBy, type Viewed } from '@istalang/ista/playground';
import { ranWords, standingOf } from '../../kit/words/names.ts';
import { stoodLineWords } from '../../kit/words/sites.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../view/awaited/awaited-words.ts';
import { openCalls } from '../../view/calls.ts';
import { momentWords } from '../../view/history/moment-words.ts';
import { type Looked, lookedAt } from '../../view/history/position.ts';
import { canChoosePause } from '../../view/pace/pace.ts';
import { standingWords } from '../../view/ran.ts';
import { callWords, runEnd } from '../../view/run.ts';
import type { CodeLooked } from '../code/code-looked.ts';
import { startRefusal } from '../start-refusal.ts';
import { endedWhy, sinceWords } from './run-ended.ts';

/** What every ended run is followed by, said wherever an end is. */
const BEGINS_CLEAN = 'The next start begins clean.';

/**
 * Whether the pace can be set: a build is taken, nothing refuses its start and no run is over.
 * Before a first start too, where it is how that run begins.
 */
const canPace = (viewed: Pick<Viewed, 'run' | 'build'>): boolean =>
  canChoosePause(viewed) && viewed.run?.life !== 'ended';

/** What refuses every start, in a few words. */
const CANNOT_START = 'The program cannot start';

/** Whether `looked` is where a breakpoint stopped the run. */
export const isAtHit = ({ hit }: Pick<Viewed, 'hit'>, looked: Looked | undefined): boolean =>
  hit !== undefined && looked !== undefined && isSamePlace(looked.place, hit);

/** The line the page stands on, once read. */
type Stood = Pick<CodeLooked, 'at' | 'isRead'>;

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
  const why = endedWhy(viewed);
  return why && `${why} ${BEGINS_CLEAN}`;
}

function liveWords(viewed: Viewed): string {
  const next = nextWords(viewed);
  if (viewed.run?.paused === true) {
    return next === undefined
      ? 'Nothing to let through. An answer from you is next.'
      : `Next is ${next}`;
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

/** Where a place stands that has no line: a beginning, and a stop no shown line called. */
const BEFORE_FIRST_LINE = 'before its first line';
const IN_HIDDEN_CODE = 'in code not shown';

/** How `ran` stands at the present, where it stands on no line: `main, returned`. */
function standsWords(viewed: Viewed, ran: RanBy): string {
  const standing = standingOf(ran, viewed);
  const who = ranWords(ran, viewed);
  return standing === undefined ? who : `${who}, ${standingWords(standing, runEnd(viewed))}`;
}

/**
 * The line of what `ran` ran the page stands on (`stoodLineWords`): `requestLeave, reza, line 9`; who alone while its
 * line is still read. With no line, a place looked back at is one before the first, or a stop
 * inside a path not shown that no shown line called (a job a library delegated, returned inside
 * it: history/steps/stops.ts), and the present is said by how `ran` stands: over, or running.
 */
export function stoodWords(viewed: Viewed, ran: RanBy, { at, isRead }: Stood): string {
  const who = ranWords(ran, viewed);
  if (!isRead) {
    return who;
  }
  if (at === undefined) {
    const looked = lookedAt(viewed);
    if (looked === undefined) {
      return standsWords(viewed, ran);
    }
    // A step has a line, and a moment whose code stood somewhere one too, unless it is hidden.
    const isHidden = looked.place.step === undefined && looked.moment.site !== undefined;
    return `${who}, ${isHidden ? IN_HIDDEN_CODE : BEFORE_FIRST_LINE}`;
  }
  return `${who}, ${stoodLineWords(at, viewed.build)}`;
}

/**
 * What the place `looked` is, after its line: a stop by what it was (`awaiting approve`), a step by
 * its number, never of how many (one undone or dropped is no other's). Neighbouring places often
 * stand on one line, and with nothing else said a key pressed there would seem to do nothing.
 */
function placeWords(viewed: Viewed, { place, moment, step }: Looked): string | undefined {
  if (place.step === undefined) {
    // By its name, as its mark says it: how what it awaited stands is a variable's to say.
    const words = momentWords(moment, awaitedWords(viewed));
    return `${words.charAt(0).toLowerCase()}${words.slice(1)}`;
  }
  return step === undefined ? undefined : `step ${step + 1}`;
}

/**
 * A move of the clock the breakpoint stood at ended, said first: the rest of it is dropped, and
 * Play moves no clock, so nothing else would tell why the clock is short of where it was sent.
 */
function withCut({ cutMove, clock }: Viewed, words: string): string {
  return cutMove === undefined
    ? words
    : `The clock's move to ${dayAndTime(cutMove, yearOf(clock ?? cutMove))} ended at the breakpoint. ${words}`;
}

/** The place `replayed` in what already ran, on the line `stood` says: whose, its line, what it is. */
function lookedWords(viewed: Viewed, replayed: Looked, stood: Stood): string {
  const what = stood.isRead ? placeWords(viewed, replayed) : undefined;
  const line = stoodWords(viewed, replayed.ran, stood);
  const there = what === undefined ? line : `${line}, ${what}`;
  if (!isAtHit(viewed, replayed)) {
    return there;
  }
  // A breakpoint puts the page at its place: said there, where the move ended, and what became
  // of the run since, which nothing else at that place tells.
  const since = sinceWords(viewed);
  return withCut(viewed, since === undefined ? there : `${there}. ${since}`);
}

/**
 * The timeline's line: where the page stands, on the line `stood` says, in what already ran, or how
 * the run and its pace stand.
 */
export function paceWords(viewed: Viewed, replayed: Looked | undefined, stood: Stood): string {
  if (replayed !== undefined) {
    return lookedWords(viewed, replayed, stood);
  }
  const over = overWords(viewed);
  if (over !== undefined) {
    return over;
  }
  if (viewed.run?.life !== 'live') {
    return viewed.run?.paused === true && canPace(viewed)
      ? 'Nothing is running. The next run starts paused, until you step or play.'
      : 'Nothing is running.';
  }
  if (viewed.run.busySince !== undefined) {
    return 'Time stands still while a line runs.';
  }
  const { selection, run } = viewed;
  const live =
    run.paused && selection !== undefined && stood.at !== undefined
      ? `${stoodWords(viewed, selection, stood)}. ${liveWords(viewed)}`
      : liveWords(viewed);
  return withCut(viewed, live);
}
