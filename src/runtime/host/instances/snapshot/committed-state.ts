/**
 * Where an instance stands (runtime/instance-state.ts), derived from its last commit alone: its
 * status, timers and end watches, so what a host is told is what a restarted runtime would tell
 * it. Read by a host's inspection (entries/standing.ts) and by the commit it hears of (commits.ts).
 */

import type { InstanceState } from '../../../instance-state.ts';
import type { Snapshot } from './format.ts';

/** Where the instance `committed` is a snapshot of stands; ready where it never committed. */
export function committedState(committed: Snapshot | undefined): InstanceState {
  if (committed === undefined) {
    return { kind: 'ready' };
  }
  const { status, timers, watches } = committed;
  switch (status.kind) {
    case 'finished':
    case 'terminated':
      return status;
    case 'panicked':
      return { kind: 'panicked', message: status.message, trace: status.trace };
    default:
      return {
        kind: 'waiting',
        until: timers.reduce<bigint | undefined>(
          (earliest, { at }) => (earliest === undefined || at < earliest ? at : earliest),
          undefined,
        ),
        watching: watches.map(({ instance }) => instance),
      };
  }
}
