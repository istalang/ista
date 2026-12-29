/**
 * The debugger's one line of where things stand (the canvas, Messages): a pill and, where it
 * helps, a sentence saying why and what to do. One state at a time, the most pressing first: no
 * build, nothing can start, a replay, an ended run, a busy one, a paused one, then what is
 * selected.
 *
 * - **A run ended by a crashed call is said as `main`'s failure** where it has a `main`: the
 *   start's live code makes the calls for its contexts, so the crash lands there, and each
 *   context is at its last save (design.md §10).
 * - **A panic is said with its own message,** and a failed context with its error: neither is
 *   dressed as something else.
 */

import type { EventOf, RunEnd, Viewed } from '@istalang/ista/playground';
import type { PillTone } from '../../kit/blocks/badge.tsx';
import { functionName, ranWords } from '../../kit/words/names.ts';
import { timersOf } from '../clock/timers-due.ts';
import { ranTree } from '../shared/ran-tree.ts';
import { callWords, ranMain } from '../shared/run-words.ts';
import { type Replay, recordOf } from './replay.ts';

export interface Status {
  readonly pill?: { readonly words: string; readonly tone: PillTone };
  readonly message?: string;
}

const CLEAN = 'The next start begins clean.';

const counted = (count: number, what: string): string[] => {
  if (count === 0) {
    return [];
  }
  return [count === 1 ? `one ${what}` : `${count} ${what}s`];
};

function noBuild(build: EventOf<'build'> | undefined): Status | undefined {
  if (build === undefined) {
    return { pill: { words: 'Compiling the first build', tone: 'ice' } };
  }
  if (build.taken !== undefined) {
    return undefined;
  }
  const errors = build.diagnostics.filter(({ severity }) => severity === 'error').length;
  return errors === 0
    ? { pill: { words: `Compiling build ${build.latest + 1}`, tone: 'ice' } }
    : {
        pill: { words: 'No build yet', tone: 'red' },
        message: `The code has ${counted(errors, 'error').join('')}, and there is no earlier build to fall back on. It can run once ${errors === 1 ? 'it is' : 'they are'} fixed.`,
      };
}

function refused({ run }: Viewed): Status | undefined {
  const { unanswered = [], refusals = [] } = run?.refused ?? {};
  const [first] = unanswered;
  if (first !== undefined) {
    return {
      pill: { words: 'The program cannot start', tone: 'red' },
      message: `Nothing answers ${functionName(first)}. It is an extern fn, so it must answer on the spot, and you cannot be asked. Add a host module that answers it.`,
    };
  }
  return refusals.length === 0
    ? undefined
    : {
        pill: { words: 'The program cannot start', tone: 'red' },
        message: `${refusals.join(' ')} Nothing was started: a program never runs with a stand-in missing.`,
      };
}

function replaying(viewed: Viewed, replay: Replay): Status {
  const record = recordOf(viewed, replay.ran);
  const cut = record?.dropped === true && replay.step === record.first;
  return {
    pill: {
      words: `Replay, step ${replay.step + 1} of ${(record?.last ?? replay.step) + 1}`,
      tone: 'inverse',
    },
    message: cut
      ? 'Earlier steps are no longer kept. A context keeps its latest steps.'
      : 'A recording of what already ran. The program is not doing this now.',
  };
}

const closed = /[.!?]$/u;

/** A message of the program's or the runner's as a sentence of the page's: closed, once. */
const sentence = (message: string): string => (closed.test(message) ? message : `${message}.`);

const endings: {
  readonly [How in RunEnd['how']]: (end: RunEnd & { how: How }, viewed: Viewed) => Status;
} = {
  stopped: () => ({
    pill: { words: 'Stopped', tone: 'plain' },
    message: `Panels show what they last held. ${CLEAN}`,
  }),
  finished: () => ({
    pill: { words: 'Ended', tone: 'plain' },
    message: `Panels show what they last held. ${CLEAN}`,
  }),
  crashed: ({ call }, viewed) => {
    const crashed = viewed.calls.get(call);
    const what = crashed === undefined ? `Call ${call}` : callWords(crashed);
    const why = crashed?.outcome?.kind === 'crash' ? `: ${crashed.outcome.message}` : '';
    const main = ranMain(viewed) ? 'main makes the calls for its contexts, so main failed. ' : '';
    return {
      pill: { words: 'The run ended', tone: 'red' },
      message: `${what} crashed${why}. ${main}Each context is at its last save. ${CLEAN}`,
    };
  },
  panicked: ({ start, message }, viewed) => ({
    pill: { words: 'The run ended', tone: 'red' },
    message: `${ranWords({ start }, viewed)} panicked: ${sentence(message)} Each context is at its last save. ${CLEAN}`,
  }),
  failed: ({ message }) => ({
    pill: { words: 'The run ended', tone: 'red' },
    message: `The runner failed: ${sentence(message)} ${CLEAN}`,
  }),
};

function ended(viewed: Viewed): Status | undefined {
  const { run } = viewed;
  if (run?.life !== 'ended') {
    return undefined;
  }
  const end: RunEnd = run.end ?? { how: 'finished' };
  return (endings[end.how] as (end: RunEnd, viewed: Viewed) => Status)(end, viewed);
}

function paused(viewed: Viewed): Status {
  const answers = viewed.next?.held.length ?? 0;
  const timers = timersOf(viewed).filter(({ due }) => due).length;
  const held = [...counted(answers, 'answer'), ...counted(timers, 'timer')].join(' and ');
  return {
    pill: { words: 'Paused', tone: 'amber' },
    message: held === '' ? 'Nothing is held right now.' : `Held: ${held}.`,
  };
}

const selectedWords = {
  running: 'Running',
  waiting: 'Waiting',
  finished: 'Returned',
  failed: 'Failed',
} as const;

function selected(viewed: Viewed): Status | undefined {
  const node = ranTree(viewed).find(
    ({ ran }) => JSON.stringify(ran) === JSON.stringify(viewed.selection),
  );
  if (node === undefined) {
    return undefined;
  }
  const { state, error } = node.standing;
  const tones: Readonly<Record<typeof state, PillTone>> = {
    running: 'plain',
    waiting: 'ice',
    finished: 'plain',
    failed: 'red',
  };
  return {
    pill: { words: selectedWords[state], tone: tones[state] },
    ...(error === undefined ? {} : { message: error.message }),
  };
}

function live(viewed: Viewed): Status | undefined {
  const { run } = viewed;
  if (run?.life !== 'live') {
    return undefined;
  }
  if (run.busySince !== undefined) {
    return {
      pill: { words: 'Still running', tone: 'ice' },
      message: 'It has not reached an await, so it may be an endless loop. You can stop it.',
    };
  }
  return run.paused ? paused(viewed) : undefined;
}

function standing(viewed: Viewed, hasEditor: boolean): Status {
  const waiting = ranTree(viewed).filter((node) => node.standing.state === 'waiting').length;
  if (viewed.starts.size + viewed.contexts.size > 0) {
    return { pill: { words: `${waiting} waiting`, tone: 'ice' } };
  }
  return {
    message: hasEditor
      ? 'Press Run main, then answer the calls that wait for you.'
      : 'The build is ready. Start a function of the program in Start.',
  };
}

/** Where things stand, as the debugger says it first. */
export function statusOf(viewed: Viewed, replay: Replay | undefined, hasEditor: boolean): Status {
  return (
    noBuild(viewed.build) ??
    refused(viewed) ??
    (replay && replaying(viewed, replay)) ??
    ended(viewed) ??
    live(viewed) ??
    selected(viewed) ??
    standing(viewed, hasEditor)
  );
}
