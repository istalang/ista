/**
 * The external calls as every place reads them (docs/work/playground/design.md §10): the ones
 * left for the person as the selection covers them, which the tab of the calls to answer counts
 * and the timeline's words and the header's strip read; and how one call stands, decided and
 * worded once for Calls, To answer and the debugger's waits.
 */

import type { EventOf, Viewed } from '@istalang/ista/playground';
import { scoped, scopeOf } from '../kit/session/scope.ts';

/** The calls waiting for the person that the selection covers, oldest first, and how many it leaves out. */
export function openCalls(viewed: Viewed): {
  readonly inside: readonly EventOf<'call'>[];
  readonly elsewhere: number;
} {
  const open = [...viewed.calls.values()].filter(
    ({ state, toAnswer }) => state === 'open' && toAnswer,
  );
  return scoped(open, ({ by }) => by, scopeOf(viewed));
}

type Call = EventOf<'call'>;

/** How a call stands while no answer has reached the program. */
export type Unanswered = 'crashed' | 'withdrawn' | 'held' | 'never' | 'open';

export type CallStanding =
  | { readonly how: Unanswered }
  | { readonly how: 'answered'; readonly by: NonNullable<Call['answerer']> };

/** How `call` stands, `ended` saying the run is over: an answer made and held is no answer yet. */
export function callStanding(call: Call, ended: boolean): CallStanding {
  if (call.outcome?.kind === 'crash') {
    return { how: 'crashed' };
  }
  if (call.state === 'withdrawn' || call.state === 'held') {
    return { how: call.state };
  }
  if (call.answerer === undefined) {
    return { how: ended ? 'never' : 'open' };
  }
  return { how: 'answered', by: call.answerer };
}

/** Each standing of an unanswered call, as every place says it. */
export const unansweredWords: Readonly<Record<Unanswered, string>> = {
  crashed: 'Crashed',
  withdrawn: 'Let go',
  held: 'Answered, held',
  never: 'Never answered',
  open: 'Nobody yet',
};
