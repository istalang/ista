/**
 * What a call passed and what came back, as Ista writes them (docs/work/playground/design.md
 * §10): each value written with the type the program's interface gives its place, so a struct
 * has its name. A call of no extern the build lists is written as its JSON alone says.
 */

import type { EventOf, Viewed } from '@istalang/ista/playground';
import { scoped, scopeOf } from './scope.ts';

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
