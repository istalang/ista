/**
 * The external calls a run made (docs/arch/playground-plugins.md), for the Calls panel and
 * its tab: newest first, grouped by the host module that implements each, as the program's list
 * names it. A call nothing implements is one left for the person, under no module.
 *
 * - **A stand-in's plumbing is no call of the program's:** what it described as `quiet` (a
 *   connection opened, a transaction begun) is left out of the list and of the count alike.
 * - **A module of no package is named by its path,** without the scheme a page's bundle gives
 *   its address (`site:/hosts/mail.ts` is `hosts/mail.ts`).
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
  /** What one of its calls is called: its stand-in's noun where every call has the one, else a call. */
  readonly noun: string;
  readonly calls: readonly Call[];
}

const NOBODY = 'Answered by nobody';

function titleOf(host: string | undefined, { standIns }: Viewed): string {
  if (host === undefined) {
    return NOBODY;
  }
  const named = [...standIns.values()].find((standIn) => standIn.host === host)?.package;
  return named === undefined ? modulePath(host) : `${named.name} ${named.version}`;
}

const scheme = /^[a-z][a-z0-9+.-]*:/u;
const leading = /^(?:\.?\/)+/u;

/** A host module's path as a person wrote it: no scheme of a bundle's, no leading `./` or `/`. */
const modulePath = (host: string): string => host.replace(scheme, '').replace(leading, '');

const CALL = 'call';

function nounOf(calls: readonly Call[]): string {
  const nouns = new Set(calls.map(({ words }) => words?.noun ?? CALL));
  const [only = CALL] = nouns;
  return nouns.size === 1 ? only : CALL;
}

/** The calls the selection covers, newest first, and how many it leaves out. */
export function callsMade(viewed: Viewed): {
  readonly inside: readonly Call[];
  readonly elsewhere: number;
} {
  const shown = [...viewed.calls.values()].filter(({ words }) => words?.quiet !== true);
  const { inside, elsewhere } = scoped(shown, ({ by }) => by, scopeOf(viewed));
  return { inside: inside.toReversed(), elsewhere };
}

/** `calls` under the host module that implements each, in the order each module first appears. */
export function grouped(calls: readonly Call[], viewed: Viewed): readonly CallGroup[] {
  const hosts = [...new Set(calls.map(({ host }) => host))];
  return hosts.map((host) => {
    const own = calls.filter((call) => call.host === host);
    return { host, title: titleOf(host, viewed), noun: nounOf(own), calls: own };
  });
}

export function callsReport({ viewed }: BaseSession): PanelReport {
  const { inside, elsewhere } = callsMade(viewed);
  return { count: inside.length, elsewhere, attention: false };
}
