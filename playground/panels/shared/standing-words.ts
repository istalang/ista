/**
 * How a call and a timer stand, decided and worded once for the panels that list them: Calls, To
 * answer, the Clock and the debugger's waits (the canvas, Words). A panel gives the words its
 * own tone and place, never words of its own.
 */

import type { EventOf } from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';
import { isEnded } from '../../view/run.ts';

type Call = EventOf<'call'>;

/**
 * Whether the run was over at the place looked at: at the present alone, once it ended. At a
 * place gone by it still ran, so a call open there reads as open and a timer as waiting, whatever
 * became of them.
 */
export const isOverThere = ({ now, looksBack }: Pick<BaseSession, 'now' | 'looksBack'>): boolean =>
  isEnded(now) && !looksBack;

/** How a call stands while no answer has reached the program. */
export type Unanswered = 'crashed' | 'withdrawn' | 'held' | 'never' | 'open';

export type CallStanding =
  | { readonly how: Unanswered; readonly words: string }
  | { readonly how: 'answered'; readonly by: NonNullable<Call['answerer']> };

const unansweredWords: Readonly<Record<Unanswered, string>> = {
  crashed: 'Crashed',
  withdrawn: 'Let go',
  held: 'Answered, held',
  never: 'Never answered',
  open: 'Nobody yet',
};

const said = (how: Unanswered): CallStanding => ({ how, words: unansweredWords[how] });

/** How `call` stands, `ended` saying the run is over: an answer made and held is no answer yet. */
export function callStanding(call: Call, ended: boolean): CallStanding {
  if (call.outcome?.kind === 'crash') {
    return said('crashed');
  }
  if (call.state === 'withdrawn' || call.state === 'held') {
    return said(call.state);
  }
  if (call.state === 'unanswered' || call.answerer === undefined) {
    return said(ended || call.state === 'unanswered' ? 'never' : 'open');
  }
  return { how: 'answered', by: call.answerer };
}

/** How a timer due while nothing passes is said, wherever one is listed. */
export const DUE_HELD = 'Due, held';
