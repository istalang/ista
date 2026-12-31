/**
 * The external calls left for the person (playground/README.md, Page rules), as the selection
 * covers them: what the tab of the calls to answer counts, the timeline's words and the header's
 * strip read the same lists.
 *
 * - **A call never answered stays listed:** once its run ended it is still the person's, as the
 *   session tells it, and is what the person looks for.
 * - **What the person answered stays,** newest first, under what still waits.
 */

import type { EventOf, Viewed } from '@istalang/ista/playground';
import { scoped } from '@istalang/ista/playground';
import { isEnded } from './run.ts';

type Call = EventOf<'call'>;

/** Whether `call` waits for the person, or did until its run ended with no answer. */
const isLeftOpen = ({ state, toAnswer }: Call): boolean =>
  toAnswer && (state === 'open' || state === 'unanswered');

/**
 * Whether the person can answer `call` at the present, `now`: it still waits for them in a run
 * that lives. A call is answered now wherever the page looks, so every panel that offers to
 * answer one asks this of the present, never of the call as it stood at a place gone by.
 */
export const waitsNow = (now: Viewed, { call }: Pick<Call, 'call'>): boolean => {
  const { state, toAnswer } = now.calls.get(call) ?? {};
  return !isEnded(now) && state === 'open' && toAnswer === true;
};

/**
 * Whether `call` failed: its module crashed, or its stand-in says it did in its own terms, where
 * the program was given a value (a database's refusal).
 */
export const hasFailed = ({ outcome, words }: Pick<Call, 'outcome' | 'words'>): boolean =>
  outcome?.kind === 'crash' || words?.failed === true;

/** The calls left for the person that the selection covers, oldest first, and how many it leaves out. */
export function openCalls(viewed: Viewed): {
  readonly inside: readonly Call[];
  readonly elsewhere: number;
} {
  return scoped(viewed, [...viewed.calls.values()].filter(isLeftOpen), ({ by }) => by);
}

/** The calls the person answered that the selection covers, newest first. */
export function answeredCalls(viewed: Viewed): readonly Call[] {
  const answered = [...viewed.calls.values()].filter(({ answerer }) => answerer?.kind === 'person');
  return scoped(viewed, answered, ({ by }) => by).inside.toReversed();
}
