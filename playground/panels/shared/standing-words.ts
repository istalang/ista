/**
 * How a call stands, decided and worded once for the panels that list them: Calls, To answer and
 * the debugger's waits (the canvas, Words). A panel gives the words its
 * own tone and place, never words of its own.
 */

import type { EventOf } from '@istalang/ista/playground';
import { hasFailed } from '../../view/calls.ts';

type Call = EventOf<'call'>;

/** How a call stands while no answer has reached the program. */
export type Unanswered = 'crashed' | 'withdrawn' | 'held' | 'never' | 'open';

export type CallStanding =
  | { readonly how: Unanswered; readonly words: string }
  /** `failed` where its stand-in says it did, in its own terms, though the program was given a value. */
  | {
      readonly how: 'answered';
      readonly by: NonNullable<Call['answerer']>;
      readonly failed: boolean;
    };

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
  return { how: 'answered', by: call.answerer, failed: hasFailed(call) };
}
