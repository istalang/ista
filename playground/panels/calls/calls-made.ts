/**
 * The external calls a run made (docs/arch/playground-plugins.md), for the Calls panel and
 * its icon: newest first, those left for the person apart from the rest.
 *
 * Only what its stand-in lists among the calls (`listedOf`): its plumbing (a connection opened, a
 * transaction begun) is listed nowhere, and what reads as a line of the run (a statement) is
 * Logs', each left out of the list and of its count alike.
 */

import type { EventOf, PanelReport, Viewed } from '@istalang/ista/playground';
import { listedOf, reportOf, scoped } from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';
import { isLeftOpen, openCalls, waitsNow } from '../../view/calls.ts';

type Call = EventOf<'call'>;

/** The calls the selection covers, newest first, and how many it leaves out. */
export function callsMade(viewed: Viewed): {
  readonly inside: readonly Call[];
  readonly elsewhere: number;
} {
  const shown = [...viewed.calls.values()].filter(({ words }) => listedOf(words) === 'calls');
  const { inside, elsewhere } = scoped(viewed, shown, ({ by }) => by);
  return { inside: inside.toReversed(), elsewhere };
}

/**
 * How many calls the selection covers are lines of Logs, and what their stand-ins call one of them
 * where they agree: said where Calls lists none, so a run of statements does not read as a run that
 * called nothing.
 */
export function callsInLogs(viewed: Viewed): { readonly count: number; readonly noun: string } {
  const logged = [...viewed.calls.values()].filter(({ words }) => listedOf(words) === 'logs');
  const { inside } = scoped(viewed, logged, ({ by }) => by);
  const nouns = new Set(inside.map(({ words }) => words?.noun));
  const [noun] = nouns;
  return { count: inside.length, noun: (nouns.size === 1 ? noun : undefined) ?? 'call' };
}

/** Of the calls made, those listed as answered: every one but what is left for the person. */
export const callsAnswered = (made: readonly Call[]): readonly Call[] =>
  made.filter((call) => !isLeftOpen(call));

/**
 * What the panel's icon counts: the calls left for the person, which ask for attention while one
 * can be answered. After the run ended they are counted the same, as never answered, and ask for
 * none, as of a place gone by: the count is of the place, and nothing is answered there.
 */
export function callsReport({ now, there }: BaseSession): PanelReport {
  const open = openCalls(there);
  return reportOf(
    open,
    open.inside.some((call) => waitsNow(now, call)),
  );
}
