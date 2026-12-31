/**
 * The debugger's one line of where things stand (the canvas, Messages): a pill and, where it
 * helps, a sentence saying why and what to do. One state at a time, the most pressing first: no
 * build, nothing can start, a look at what already ran, an ended run, a busy one, a paused one, then what is
 * selected.
 *
 * - **A run ended by a crashed call is said as `main`'s failure** where it has a `main`: the
 *   start's live code makes the calls for its contexts, so the crash lands there.
 * - **A panic is said of the function that panicked,** the person's innermost of its trace, with its
 *   own message, and a failed context with its error: neither is dressed as something else.
 * - **What is left of the contexts is counted, never assumed** (`contextsLeft`): the ones that
 *   failed by name, and only the ones that stand at their last save as doing so, as the list
 *   beneath says of each.
 */

import {
  countedInWords,
  type EventOf,
  functionName,
  type RunEnd,
  sameRan,
  stepsOwned,
  stretchesOf,
  stretchOf,
  timersOf,
  type Viewed,
} from '@istalang/ista/playground';
import type { PillTone } from '../../kit/blocks/badge.tsx';
import { capital } from '../../kit/words/capital.ts';
import { ranWords } from '../../kit/words/names.ts';
import { fileOf } from '../../kit/words/sites.ts';
import { elapsed } from '../../kit/words/times.ts';
import { buildStanding, compilingWords, NO_BUILD } from '../../view/build.ts';
import { type Looked, REPLAY } from '../../view/history/position.ts';
import { recordOf, STEPS_GONE } from '../../view/history/record-of.ts';
import { AT_BREAKPOINT, isAtHit } from '../../view/pace/breakpoints.ts';
import { PAUSED } from '../../view/pace/pace.ts';
import { hasRan, ranTree, type StandingState, standingState, stateWord } from '../../view/ran.ts';
import { BEGINS_CLEAN, callWords, endedWell, endedWords, runEnd } from '../../view/run.ts';
import { CANNOT_START, startRefusal } from '../../view/start-refusal.ts';
import { ranMain } from '../shared/main-run.ts';

export interface Status {
  readonly pill?: { readonly words: string; readonly tone: PillTone };
  readonly message?: string;
}

function noBuild(build: EventOf<'build'> | undefined): Status | undefined {
  const built = buildStanding(build);
  if (built.kind === 'compiling') {
    return { pill: { words: compilingWords(built.number), tone: 'wait' } };
  }
  return built.kind === 'broken'
    ? {
        pill: { words: NO_BUILD, tone: 'fail' },
        message: `The code has ${countedInWords(built.errors, 'error')}, and there is no earlier build to fall back on. It can run once ${built.errors === 1 ? 'it is' : 'they are'} fixed.`,
      }
    : undefined;
}

function refused(viewed: Viewed): Status | undefined {
  const refusal = startRefusal(viewed);
  if (refusal === undefined) {
    return undefined;
  }
  return { pill: { words: CANNOT_START, tone: 'fail' }, message: refusal.why };
}

const RAN_TO_FAILURE = 'The program ran on until it failed.';

/** What became of a run a breakpoint had stopped, once it is over. */
const sinceStopped: Readonly<Record<RunEnd['how'], string>> = {
  stopped: 'The program was stopped.',
  finished: 'The program ran on to its end.',
  crashed: RAN_TO_FAILURE,
  panicked: RAN_TO_FAILURE,
  failed: RAN_TO_FAILURE,
};

function breakpointWords(end: RunEnd | undefined): string {
  return end === undefined
    ? 'Nothing passes until you step or play. Play goes on to the next breakpoint.'
    : `${sinceStopped[end.how]} Play goes on to the next breakpoint it came to.`;
}

/** The run stopped at the line stood on: said as that, though what follows it there has run. */
const atBreakpoint = (viewed: Viewed, looked: Looked | undefined): Status | undefined =>
  isAtHit(viewed, looked)
    ? {
        pill: { words: AT_BREAKPOINT, tone: 'you' },
        message: breakpointWords(runEnd(viewed)),
      }
    : undefined;

function replaying(viewed: Viewed, { ran, step, moment }: Looked, intoLibraries: boolean): Status {
  const record = recordOf(viewed, ran);
  // The stretch stood in began before the step from which its record holds every one of the
  // person's: `first` is the oldest step held, which may be a library's from long before. A
  // library's steps count where a step may go into them.
  const stretches = stretchesOf(viewed.moments);
  // Stood at a save, the steps are those of the stop it saved.
  const stretch = stretchOf(stretches, moment.moment);
  const owned = stretch && stepsOwned(stretches).get(stretch);
  const from = Math.max(record?.authorsFrom ?? 0, intoLibraries ? (record?.othersFrom ?? 0) : 0);
  const cut = owned !== undefined && owned.from < from;
  // A step by its number, never of how many: a number undone or dropped is no other step's.
  const at = step === undefined ? '' : `, step ${step + 1}`;
  return {
    pill: { words: `${REPLAY}${at}`, tone: 'replay' },
    message: cut
      ? `${STEPS_GONE}. A context keeps its latest steps.`
      : 'A recording of what already ran. The program is not doing this now.',
  };
}

const closed = /[.!?]$/u;

/** A message of the program's or the runner's as a sentence of the page's: closed, once. */
const sentence = (message: string): string => (closed.test(message) ? message : `${message}.`);

const LAST_HELD = 'Panels show what they last held.';

/** As many failed contexts as are said by name; more are counted. */
const named = 2;

/** How the contexts stand once a failure ended the run (the banner), as a sentence after it. */
function contextsLeft(viewed: Viewed): string {
  const contexts = [...viewed.contexts.values()];
  const failed = contexts.filter(({ state }) => state === 'failed');
  const kept = contexts.filter((context) => standingState(context, true) === 'ended').length;
  const who =
    failed.length > named
      ? countedInWords(failed.length, 'context')
      : failed.map(({ name }) => ranWords({ context: name }, viewed)).join(' and ');
  const others = failed.length === 0 ? 'Each context is' : 'The others are';
  return [
    ...(failed.length === 0 ? [] : [`${failed.length > named ? capital(who) : who} failed.`]),
    ...(kept === 0 ? [] : [`${others} at ${failed.length === 0 ? 'its' : 'their'} last save.`]),
  ]
    .map((words) => ` ${words}`)
    .join('');
}

/** Who panicked as the start `start` did: the person's innermost function of its trace, and whose run it was. */
function panickedIn(start: string, viewed: Viewed): string {
  const own = ranWords({ start }, viewed);
  const failed = viewed.starts.get(start);
  const inner = failed?.error?.trace.find(
    (line) => line.kind === 'frame' && fileOf(line.site.module, viewed.build?.taken) !== undefined,
  );
  const name = inner?.kind === 'frame' ? functionName(inner.site.function) : undefined;
  return name === undefined || name === (failed && functionName(failed.function))
    ? `${own} panicked`
    : `${name} panicked, called by ${own}`;
}

/** Why the run ended, and what is left of it. */
const endings: {
  readonly [How in RunEnd['how']]: (end: RunEnd & { how: How }, viewed: Viewed) => string;
} = {
  stopped: () => LAST_HELD,
  finished: () => LAST_HELD,
  crashed: ({ call }, viewed) => {
    const crashed = viewed.calls.get(call);
    const what = crashed === undefined ? `Call ${call}` : callWords(crashed);
    const why = crashed?.outcome?.kind === 'crash' ? `: ${crashed.outcome.message}` : '';
    const main = ranMain(viewed) ? 'main makes the calls for its contexts, so main failed. ' : '';
    return `${what} crashed${why}. ${main.trimEnd()}${contextsLeft(viewed)}`;
  },
  panicked: ({ start, message }, viewed) =>
    `${panickedIn(start, viewed)}: ${sentence(message)}${contextsLeft(viewed)}`,
  failed: ({ message }) => `The runner failed: ${sentence(message)}`,
};

function ended(viewed: Viewed): Status | undefined {
  const end = runEnd(viewed);
  if (end === undefined) {
    return undefined;
  }
  const why = (endings[end.how] as (end: RunEnd, viewed: Viewed) => string)(end, viewed);
  return {
    pill: { words: endedWords(viewed) ?? '', tone: endedWell(end) ? 'plain' : 'fail' },
    message: `${why} ${BEGINS_CLEAN}`,
  };
}

function paused(viewed: Viewed): Status {
  const answers = viewed.next?.held.length ?? 0;
  const timers = timersOf(viewed, false).filter(({ stands }) => stands === 'due').length;
  const held = [
    { count: answers, thing: 'answer' },
    { count: timers, thing: 'timer' },
  ]
    .filter(({ count }) => count > 0)
    .map(({ count, thing }) => countedInWords(count, thing))
    .join(' and ');
  return {
    pill: { words: PAUSED, tone: 'you' },
    message: held === '' ? 'Nothing is held right now.' : `Held: ${held}.`,
  };
}

const tones: Readonly<Record<StandingState, PillTone>> = {
  running: 'plain',
  waiting: 'wait',
  returned: 'plain',
  failed: 'fail',
  ended: 'plain',
};

function selected(viewed: Viewed): Status | undefined {
  const node = ranTree(viewed).find(({ ran }) => sameRan(ran, viewed.selection));
  if (node === undefined) {
    return undefined;
  }
  const { error } = node.standing;
  const state = standingState(node.standing, false);
  return {
    pill: { words: capital(stateWord(state)), tone: tones[state] },
    ...(error === undefined ? {} : { message: error.message }),
  };
}

function live(viewed: Viewed, now: number): Status | undefined {
  const { run } = viewed;
  if (run?.life !== 'live') {
    return undefined;
  }
  if (run.busySince !== undefined) {
    return {
      pill: { words: `Running for ${elapsed(now - run.busySince)}`, tone: 'wait' },
      message: 'It has not reached an await, so it may be an endless loop. You can stop it.',
    };
  }
  return run.paused ? paused(viewed) : undefined;
}

function standing(viewed: Viewed): Status {
  const waiting = ranTree(viewed).filter((node) => node.standing.state === 'waiting').length;
  if (hasRan(viewed)) {
    return { pill: { words: `${waiting} awaiting`, tone: 'wait' } };
  }
  const built = buildStanding(viewed.build);
  if (built.kind === 'ahead' || built.kind === 'failed') {
    return { message: `Press Build: build ${built.using} does not include your last edits.` };
  }
  if (viewed.build?.taken?.main === undefined) {
    return { message: 'The build is ready. Start a function of the program in Start.' };
  }
  // A call waits for the person where no host module implements it, or its stand-in leaves it to them.
  const isLeft = (viewed.run?.leftToPerson ?? []).length > 0;
  const asks = isLeft || [...viewed.standIns.values()].some(({ needsPerson }) => needsPerson);
  return {
    message: asks
      ? 'Press Run main, then answer the calls that wait for you.'
      : 'Press Run main. Pause first to step through it one timer at a time.',
  };
}

/** What the status reads beside the view. */
export interface StatusAt {
  /** What the position looks at; none for the present. */
  readonly looked: Looked | undefined;
  /** The real time, which a busy run's time is counted to. */
  readonly now: number;
  /** Whether the walk through the history stops in a library's lines too. */
  readonly intoLibraries: boolean;
}

/** Where things stand, as the debugger says it first. */
export function statusOf(viewed: Viewed, { looked, now, intoLibraries }: StatusAt): Status {
  return (
    noBuild(viewed.build) ??
    refused(viewed) ??
    atBreakpoint(viewed, looked) ??
    (looked && replaying(viewed, looked, intoLibraries)) ??
    ended(viewed) ??
    live(viewed, now) ??
    selected(viewed) ??
    standing(viewed)
  );
}
