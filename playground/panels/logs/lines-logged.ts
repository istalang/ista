/**
 * The lines the code logged (docs/arch/playground.md, The run), for the Logs panel and its
 * tab: oldest first, those the selection covers, of the view it is given (a panel's `there`). A stand-in's own words are no context's, so
 * they show only while nothing is selected.
 */

import type { PanelReport, Viewed } from '@istalang/ista/playground';
import { reportOf, type Scoped, scoped } from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';

/** A line logged, with the id of the event that told it. */
export type Line = Viewed['logs'][number];

export function linesLogged(viewed: Viewed): Scoped<Line> {
  // A stand-in's own lines are of no context: listed with nothing selected, and never counted
  // among those a selection leaves in other contexts.
  const lines =
    viewed.selection === undefined
      ? viewed.logs
      : viewed.logs.filter(({ by }) => !('standIn' in by));
  return scoped(viewed, lines, ({ by }) => ('standIn' in by ? undefined : by));
}

export function logsReport({ there }: BaseSession): PanelReport {
  const lines = linesLogged(there);
  return reportOf(
    lines,
    lines.inside.some(({ level }) => level === 'error'),
  );
}
