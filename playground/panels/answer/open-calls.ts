/**
 * The calls left for the person (docs/work/playground/design.md §4.1): open, asynchronous, and
 * answered by no stand-in. The one reading of them, for the panel and for its tab's count.
 *
 * After the run ended they stay listed, as Calls lists them, and are counted the same: what was
 * never answered is still what the person looks for. Only the tab stops asking for attention.
 */

import type { EventOf, PanelReport, Viewed } from '@istalang/ista/playground';
import type { BaseSession } from '../shared/base-session.ts';
import { isEnded } from '../shared/run-words.ts';
import { scoped, scopeOf } from '../shared/scope.ts';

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

export function answerReport({ viewed }: BaseSession): PanelReport {
  const { inside, elsewhere } = openCalls(viewed);
  return { count: inside.length, elsewhere, attention: inside.length > 0 && !isEnded(viewed) };
}
