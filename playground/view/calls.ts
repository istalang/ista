/**
 * The external calls left for the person (docs/work/playground/design.md §10), as the selection
 * covers them: what the tab of the calls to answer counts, the timeline's words and the header's
 * strip read the same list.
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
