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
import { type Stored, stored } from './store.ts';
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
  /** Whether the session cannot be reached now: nothing is heard of it and no command reaches it. */
  readonly lost: boolean;
}

/** A page's view. */
export interface View extends Stored<Viewed> {
  readonly send: Transport['send'];
  readonly select: (selection: RanBy | undefined) => void;
  readonly open: (panel: string, item?: unknown) => void;
  readonly openSource: (location: SourceLine) => void;
  /** Tries to reach a lost session now. */
  readonly retry: () => void;
  /** Lets go of the transport. */
  readonly close: () => void;
}

/** The view of the session `transport` reaches, listening from now on. */
export function viewOf(transport: Transport): View {
  const { get, set, subscribe, clear } = stored<Viewed>({
    ...nothingProjected,
    selection: undefined,
    opened: undefined,
    source: undefined,
    lost: false,
  });
  transport.events(
    undefined,
    (heard) => {
      const viewed = get();
      const held = projected(viewed, heard);
      // What was selected of a run that is gone is selected no more.
      const kept = held.run?.run === viewed.run?.run && held.session === viewed.session;
      set({
        ...viewed,
        ...held,
        // Whatever is heard says the session is reached.
        lost: false,
        ...(kept ? {} : { selection: undefined, opened: undefined }),
      });
    },
    () => set({ ...get(), lost: true }),
  );
  return {
    get,
    subscribe,
    send: (command) => transport.send(command),
    select: (selection) => set({ ...get(), selection }),
    open: (panel, item) => set({ ...get(), opened: { panel, item } }),
    openSource: (source) => set({ ...get(), source }),
    retry: () => transport.retry(),
    close: () => {
      clear();
      transport.close();
    },
  };
}
