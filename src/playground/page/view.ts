/**
 * A page's view of its session (docs/work/playground/design.md §3): the projection of the events
 * a transport gives (projection.ts), with what is the page's own and no session's, and the
 * commands sent through the same transport. The frame, a panel, a test and an agent read one.
 *
 * - **What the page alone holds** is what a second page would choose differently: the selected
 *   context, the panel opened and at which item, the source line shown. Nothing of the run.
 * - **A store, not a framework's state:** `get` gives the present value, the same object until it
 *   changes, and `subscribe` tells of each change, which is what React's `useSyncExternalStore`
 *   and a test both read.
 */

import type { Site } from '../../runtime/instance-state.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { nothingProjected, type Projected, projected } from './projection.ts';
import type { Transport } from './transport.ts';

/** A line of the source a page goes to: an error's, or a site of what ran. */
export type SourceLine = Pick<Site, 'module' | 'line' | 'column'>;

/** A panel opened at one of its items, which the panel receives. */
export interface OpenedPanel {
  readonly panel: string;
  readonly item: unknown;
}

/** What a page shows: what it holds of its session, and what is its own. */
export interface Viewed extends Projected {
  /** The start or context selected. */
  readonly selection: RanBy | undefined;
  readonly opened: OpenedPanel | undefined;
  /** The source line gone to. */
  readonly source: SourceLine | undefined;
}

/** A page's view. */
export interface View {
  readonly get: () => Viewed;
  /** Calls `changed` after each change; what stops it. */
  readonly subscribe: (changed: () => void) => () => void;
  readonly send: Transport['send'];
  readonly select: (selection: RanBy | undefined) => void;
  readonly open: (panel: string, item?: unknown) => void;
  readonly openSource: (location: SourceLine) => void;
  /** Lets go of the transport. */
  readonly close: () => void;
}

/** The view of the session `transport` reaches, listening from now on. */
export function viewOf(transport: Transport): View {
  let viewed: Viewed = {
    ...nothingProjected,
    selection: undefined,
    opened: undefined,
    source: undefined,
  };
  const listeners = new Set<() => void>();
  const changed = (next: Viewed) => {
    viewed = next;
    for (const listener of [...listeners]) {
      listener();
    }
  };
  transport.events(undefined, (heard) => {
    const held = projected(viewed, heard);
    // What was selected of a run that is gone is selected no more.
    const kept = held.run?.run === viewed.run?.run && held.session === viewed.session;
    changed({
      ...viewed,
      ...held,
      ...(kept ? {} : { selection: undefined, opened: undefined }),
    });
  });
  return {
    get: () => viewed,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    send: (command) => transport.send(command),
    select: (selection) => changed({ ...viewed, selection }),
    open: (panel, item) => changed({ ...viewed, opened: { panel, item } }),
    openSource: (source) => changed({ ...viewed, source }),
    close: () => {
      listeners.clear();
      transport.close();
    },
  };
}
