/**
 * The lines the code logged (docs/arch/playground.md, The run), for the Logs panel and its
 * tab: oldest first, those the selection covers, of the view it is given (a panel's `there`). A stand-in's own words are no context's, so
 * they show only while nothing is selected.
 */

import type { EventOf, PanelReport, Viewed } from '@istalang/ista/playground';
import { scoped, scopeOf } from '../../kit/session/scope.ts';
import type { BaseSession } from '../../view/base-session.ts';

export type Line = EventOf<'log'>;

export function linesLogged(viewed: Viewed): {
  readonly inside: readonly Line[];
  readonly elsewhere: number;
} {
  const everything = viewed.selection === undefined;
  const { inside, elsewhere } = scoped(
    viewed.logs.filter(({ by }) => !('standIn' in by)),
    ({ by }) => ('standIn' in by ? undefined : by),
    scopeOf(viewed),
  );
  return { inside: everything ? viewed.logs : inside, elsewhere };
}

export function logsReport({ there }: BaseSession): PanelReport {
  const { inside, elsewhere } = linesLogged(there);
  const attention = inside.some(({ level }) => level === 'error');
  return { count: inside.length, elsewhere, attention };
}
