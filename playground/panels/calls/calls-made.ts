/**
 * The external calls a run made (docs/work/playground/design.md §4.1), for the Calls panel and
 * its tab: newest first, grouped by the host module that implements each, as the program's list
 * names it. A call nothing implements is one left for the person, under no module.
 */

import type { EventOf, PanelReport, Viewed } from '@istalang/ista/playground';
import { scoped, scopeOf } from '../../kit/session/scope.ts';
import type { BaseSession } from '../../view/base-session.ts';

type Call = EventOf<'call'>;

export interface CallGroup {
  /** The host module; undefined for calls nothing implements. */
  readonly host: string | undefined;
  /** The package of the host module and its version, where a stand-in of it says so. */
  readonly title: string;
  readonly calls: readonly Call[];
}

const NOBODY = 'Answered by nobody';

function titleOf(host: string | undefined, { standIns }: Viewed): string {
  if (host === undefined) {
    return NOBODY;
  }
  const named = [...standIns.values()].find((standIn) => standIn.host === host)?.package;
  return named === undefined ? host : `${named.name} ${named.version}`;
}

/** The calls the selection covers, newest first, and how many it leaves out. */
export function callsMade(viewed: Viewed): {
  readonly inside: readonly Call[];
  readonly elsewhere: number;
} {
  const { inside, elsewhere } = scoped([...viewed.calls.values()], ({ by }) => by, scopeOf(viewed));
  return { inside: inside.toReversed(), elsewhere };
}

/** `calls` under the host module that implements each, in the order each module first appears. */
export function grouped(calls: readonly Call[], viewed: Viewed): readonly CallGroup[] {
  const hosts = [...new Set(calls.map(({ host }) => host))];
  return hosts.map((host) => ({
    host,
    title: titleOf(host, viewed),
    calls: calls.filter((call) => call.host === host),
  }));
}

export function callsReport({ viewed }: BaseSession): PanelReport {
  const { inside, elsewhere } = callsMade(viewed);
  return { count: inside.length, elsewhere, attention: false };
}
