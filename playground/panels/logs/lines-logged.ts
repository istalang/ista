/**
 * The lines of Logs (docs/arch/playground.md, The run), for the panel and its tab: what the code
 * logged and the calls their stand-ins list here (`CallWords.listed`: a statement a database
 * ran), oldest first in the run's one order of both (`order`), those the selection covers, of the
 * view at the place looked at (a panel's `there`).
 *
 * - **A line is the event that told it,** a log's or a call's: nothing is copied into a third
 *   shape that the two would have to be kept in step with; what a row says of either is read off
 *   it as it is drawn (line-shown.ts).
 * - A stand-in's own words are no context's, so they show only while nothing is selected.
 */

import type { EventOf, PanelReport, Viewed } from '@istalang/ista/playground';
import { listedOf, reportOf, type Scoped, scoped } from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';
import { hasFailed } from '../../view/calls.ts';

/** A line logged, with the id of the event that told it. */
export type Logged = Viewed['logs'][number];
type Call = EventOf<'call'>;
export type Line = Logged | Call;

const isOwnOfStandIn = (line: Line): boolean => line.kind === 'log' && 'standIn' in line.by;

export function linesLogged({
  there,
  selection,
}: Pick<BaseSession, 'there' | 'selection'>): Scoped<Line> {
  const calls = [...there.calls.values()].filter(({ words }) => listedOf(words) === 'logs');
  const all: readonly Line[] = [...there.logs, ...calls].toSorted(
    (one, other) => one.order - other.order,
  );
  // A stand-in's own lines are of no context: listed with nothing selected, and never counted
  // among those a selection leaves in other contexts.
  const lines = selection === undefined ? all : all.filter((line) => !isOwnOfStandIn(line));
  return scoped(there, lines, ({ by }) => ('standIn' in by ? undefined : by));
}

/** The order of the last line or call of the run so far; 0 with none. */
export const lastOrder = ({ logs, calls }: Pick<Viewed, 'logs' | 'calls'>): number =>
  Math.max(0, ...logs.map(({ order }) => order), ...[...calls.values()].map(({ order }) => order));

/** Whether `line` says something went wrong: an error logged, a call that failed. */
export const isBad = (line: Line): boolean =>
  line.kind === 'log' ? line.level === 'error' : hasFailed(line);

export function logsReport(session: BaseSession): PanelReport {
  const lines = linesLogged(session);
  return reportOf(lines, lines.inside.some(isBad));
}
