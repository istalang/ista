/**
 * A page's view of its session (docs/arch/playground.md): the projection of the events
 * a transport gives (projection.ts), with what is the page's own and no session's, and the
 * commands sent through the same transport. The frame, a panel, a test and an agent read one.
 *
 * - **What the page alone holds** is what a second page would choose differently: the place looked
 *   at in what already ran, the selected context, the panel opened and at which item, the source
 *   line shown. Nothing of the run.
 * - **The selection follows the place looked at** (`selectionOf`), derived here since every panel
 *   reads it, a plug-in's too: the context looked at is the one selected, until another is chosen
 *   by hand, which holds until the place next moves. At the present it is the last one chosen by
 *   hand: looking back leaves nothing selected behind it.
 *   Rejected: whoever moves the place also selecting, two states each caller must keep in step.
 * - **A store, not a framework's state:** `get` gives the present value, the same object until it
 *   changes, and `subscribe` tells of each change, which is what React's `useSyncExternalStore`
 *   and a test both read.
 */

import type { Site } from '../../runtime/instance-state.ts';
import { type RanBy, ranOf } from '../protocol/ran-by.ts';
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

/** A place looked at in what already ran: a moment, or a step its moment owns, before it. */
export interface Position {
  readonly run: number;
  readonly moment: number;
  readonly step?: number;
}

/** What a page shows: what it holds of its session, and what is its own. */
export interface Viewed extends Projected {
  /** The place looked at, always of the run held and of a moment heard; none for the present. */
  readonly position: Position | undefined;
  /** The start or context selected: the one looked at, or one chosen since. */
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
  /** Looks at `position`, or at the present; a place of another run, or not heard of, is ignored. */
  readonly look: (position: Position | undefined) => void;
  readonly select: (selection: RanBy | undefined) => void;
  readonly open: (panel: string, item?: unknown) => void;
  readonly openSource: (location: SourceLine) => void;
  /** Tries to reach a lost session now. */
  readonly retry: () => void;
  /** Lets go of the transport. */
  readonly close: () => void;
}

/** What the page looks at, and what was last chosen by hand with where it looked by then. */
interface Looking {
  readonly position: Position | undefined;
  readonly chosen: { readonly ran: RanBy | undefined; readonly at: Position | undefined };
}

const atThePresent: Looking = {
  position: undefined,
  chosen: { ran: undefined, at: undefined },
};

/** The later of the two: the context of the place looked at, or the one chosen by hand. */
function selectionOf({ position, chosen }: Looking, moments: Projected['moments']) {
  const moment = position === undefined ? undefined : moments[position.moment];
  return moment === undefined || chosen.at === position ? chosen.ran : ranOf(moment.stream);
}

/** The view of the session `transport` reaches, listening from now on. */
export function viewOf(transport: Transport): View {
  const { get, set, subscribe, clear } = stored<Viewed>({
    ...nothingProjected,
    position: undefined,
    selection: undefined,
    opened: undefined,
    source: undefined,
    lost: false,
  });
  let looking = atThePresent;
  const looks = (next: Looking) => {
    looking = next;
    const viewed = get();
    const { position } = looking;
    set({ ...viewed, position, selection: selectionOf(looking, viewed.moments) });
  };
  transport.events(
    undefined,
    (heard) => {
      const viewed = get();
      const held = projected(viewed, heard);
      // What was selected of a run that is gone is selected no more.
      const kept = held.run?.run === viewed.run?.run && held.session === viewed.session;
      if (!kept) {
        looking = atThePresent;
      }
      set({
        ...viewed,
        ...held,
        // Whatever is heard says the session is reached.
        lost: false,
        ...(kept ? {} : { position: undefined, selection: undefined, opened: undefined }),
      });
    },
    () => set({ ...get(), lost: true }),
  );
  return {
    get,
    subscribe,
    send: (command) => transport.send(command),
    look: (position) => {
      const { run, moments } = get();
      const isHeld =
        position === undefined ||
        (position.run === run?.run && moments[position.moment] !== undefined);
      if (isHeld) {
        looks({ ...looking, position });
      }
    },
    select: (ran) => looks({ ...looking, chosen: { ran, at: looking.position } }),
    open: (panel, item) => set({ ...get(), opened: { panel, item } }),
    openSource: (source) => set({ ...get(), source }),
    retry: () => transport.retry(),
    close: () => {
      clear();
      transport.close();
    },
  };
}
