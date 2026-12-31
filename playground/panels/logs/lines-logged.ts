/**
 * The lines of Logs (docs/arch/playground.md, The run), for the panel and its tab: what the code
 * logged and the calls their stand-ins list here (`CallWords.listed`: a statement a database
 * ran), oldest first in the run's one order of both (`order`), of the view at the place looked at
 * (a panel's `there`).
 *
 * - **A line is the event that told it,** a log's or a call's: nothing is copied into a third
 *   shape that the two would have to be kept in step with; what a row says of either is read off
 *   it as it is drawn (line-shown.ts).
 * - **Every context's lines, whatever is selected:** a selection hides none, it tells its own
 *   apart (`isOutside`). A run is read as one story, which a context's lines alone cut.
 * - **Clear's bound is the session's** (`logsCleared`, base-session.ts), so the tab counts what
 *   the panel lists, the panel away too.
 */

import type { EventOf, PanelReport, RanBy, Viewed } from '@istalang/ista/playground';
import { listedOf, scopeOf } from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';
import { hasFailed } from '../../view/calls.ts';

/** A line logged, with the id of the event that told it. */
type Logged = Viewed['logs'][number];
type Call = EventOf<'call'>;
export type Line = Logged | Call;

/** What ran `line`; none of a stand-in's own words, which are no context's. */
export const ranOf = ({ by }: Line): RanBy | undefined => ('standIn' in by ? undefined : by);

export interface LinesLogged {
  /** Every line of the run so far. */
  readonly all: readonly Line[];
  /** Those Clear left: the lines after its bound, where it was pressed in this run. */
  readonly left: readonly Line[];
}

export function linesLogged({
  there,
  logsCleared,
}: Pick<BaseSession, 'there' | 'logsCleared'>): LinesLogged {
  const calls = [...there.calls.values()].filter(({ words }) => listedOf(words) === 'logs');
  const all: readonly Line[] = [...there.logs, ...calls].toSorted(
    (one, other) => one.order - other.order,
  );
  const upTo =
    logsCleared !== undefined && logsCleared.run === there.run?.run ? logsCleared.upTo : 0;
  // In the run's order, so what Clear left is the lines from the first past its bound.
  const from = all.findIndex(({ order }) => order > upTo);
  return { all, left: from < 0 ? [] : all.slice(from) };
}

/**
 * Tells whether a line is outside what is selected: another context's, or a stand-in's own.
 * None is with nothing selected.
 */
export function outsideOf({
  selection,
  contexts,
}: Pick<BaseSession, 'selection' | 'contexts'>): (line: Line) => boolean {
  if (selection === undefined) {
    return () => false;
  }
  const scope = scopeOf({ selection, contexts });
  return (line) => {
    const ran = ranOf(line);
    return ran === undefined || !scope(ran);
  };
}

/** Whether `line` says something went wrong: an error logged, a call that failed. */
export const isBad = (line: Line): boolean =>
  line.kind === 'log' ? line.level === 'error' : hasFailed(line);

export function logsReport(session: BaseSession): PanelReport {
  const { left } = linesLogged(session);
  return { count: left.length, elsewhere: 0, attention: left.some(isBad) };
}
