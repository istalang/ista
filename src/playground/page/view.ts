/**
 * A page's view of its session (docs/arch/playground.md): the projection of the events
 * a transport gives (held/projection.ts), with what is the page's own and no session's, and the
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
 * - **A breakpoint come to is looked at,** by every page: the run stopped for a person to see it.
 * - **A store, not a framework's state:** `get` gives the present value, the same object until it
 *   changes, and `subscribe` tells of each change, which is what React's `useSyncExternalStore`
 *   and a test both read.
 */

import type { Site } from '../../runtime/observer/sites.ts';
import {
  lookingAt,
  nothingChosen,
  type Position,
  selectionOf,
  standingLine,
} from '../history/looking.ts';
import { isSameSpot } from '../history/steps/spots.ts';
import type { Hello, SessionEvent } from '../protocol/page-events.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { nothingProjected, type Projected, projected } from './held/projection.ts';
import { type Stored, stored } from './store.ts';
import type { SessionLost, Transport } from './transport.ts';

/** A line of the source a page goes to: an error's, or a site of what ran. */
export type SourceLine = Pick<Site, 'module' | 'line' | 'column'>;

/** A panel opened at one of its items, which the panel receives. */
export interface OpenedPanel {
  readonly panel: string;
  readonly item: unknown;
}

/** What a page shows: what it holds of its session, and what is its own. */
export interface Viewed extends Projected {
  /** The place looked at, always of the run held and of a moment heard; none for the present. */
  readonly position: Position | undefined;
  /** The start or context selected: the one looked at, or one chosen since. */
  readonly selection: RanBy | undefined;
  readonly opened: OpenedPanel | undefined;
  /** The source line a link went to, until the page or the line it stands on moves on. */
  readonly source: SourceLine | undefined;
  /** Why the session cannot be reached now, nothing heard of it and no command reaching it; none while it is. */
  readonly lost: SessionLost | undefined;
}

/** A page's view. */
export interface View extends Stored<Viewed> {
  readonly send: Transport['send'];
  /**
   * Looks at `position`, or at the present: a place of another run is ignored, and one whose
   * moment is not heard yet is looked at as it is, unless another is asked for first. The newest
   * place there is, the last moment, is the present, whoever ran it selected: nothing ran since.
   */
  readonly look: (position: Position | undefined) => void;
  readonly select: (selection: RanBy | undefined) => void;
  readonly open: (panel: string, item?: unknown) => void;
  readonly openSource: (location: SourceLine) => void;
  /** Tries to reach a lost session now. */
  readonly retry: () => void;
  /** Lets go of the transport. */
  readonly close: () => void;
}

const nothingViewed: Viewed = {
  ...nothingProjected,
  position: undefined,
  selection: undefined,
  opened: undefined,
  source: undefined,
  lost: undefined,
};

const isSameSite = (one: Site | undefined, other: Site | undefined): boolean =>
  one === undefined ? other === undefined : isSameSpot(one, other);

/** The place a run stopped at a breakpoint, where that is what was `heard`. */
const stoppedAt = (heard: Hello | SessionEvent, run: Viewed['run']): Position | undefined =>
  heard.kind === 'hit' && heard.place !== undefined && run !== undefined
    ? { run: run.run, ...heard.place }
    : undefined;

/** `viewed` with what was `heard`, and whether it is of the run still: what looked at another goes. */
function afterHearing(viewed: Viewed, heard: Hello | SessionEvent) {
  const held = projected(viewed, heard);
  const isSameRun = held.run?.run === viewed.run?.run && held.session === viewed.session;
  const gone = isSameRun ? {} : { position: undefined, opened: undefined };
  // Whatever is heard says the session is reached.
  return { next: { ...viewed, ...held, lost: undefined, ...gone }, isSameRun };
}

/** The view of the session `transport` reaches, listening from now on. */
export function viewOf(transport: Transport): View {
  const { get, set, subscribe, clear } = stored(nothingViewed);
  let chosen = nothingChosen;
  /** The place to look at once its moment is heard. */
  let awaited: Position | undefined;
  /** The page looks at `asked`, what is selected following it. */
  const looks = (asked: Position | undefined) => {
    const viewed = get();
    const looking = lookingAt(viewed, asked, chosen);
    awaited = undefined;
    ({ chosen } = looking);
    const { position } = looking;
    const selection = selectionOf({ ...viewed, position }, chosen);
    set({ ...viewed, position, selection, source: undefined });
  };
  /** Looks at `position` of the run held, or once its moment is heard. */
  const looksOnceHeard = (position: Position) => {
    if (get().moments[position.moment] === undefined) {
      awaited = position;
    } else {
      looks(position);
    }
  };
  const hears = (heard: Hello | SessionEvent) => {
    const { next, isSameRun } = afterHearing(get(), heard);
    if (!isSameRun) {
      chosen = nothingChosen;
      awaited = undefined;
    }
    const selection = selectionOf(next, chosen);
    const isMoved = !isSameSite(standingLine({ ...next, selection }), standingLine(get()));
    set({ ...next, selection, source: isSameRun && !isMoved ? next.source : undefined });
    const asked = stoppedAt(heard, next.run) ?? awaited;
    if (asked !== undefined) {
      looksOnceHeard(asked);
    }
  };
  transport.events(undefined, hears, (lost) => set({ ...get(), lost }));
  return {
    get,
    subscribe,
    send: (command) => transport.send(command),
    look: (position) => {
      if (position === undefined) {
        looks(position);
      } else if (position.run === get().run?.run) {
        looksOnceHeard(position);
      }
    },
    select: (ran) => {
      const { position } = get();
      chosen = { ran, at: position };
      looks(position);
    },
    open: (panel, item) => set({ ...get(), opened: { panel, item } }),
    openSource: (source) => set({ ...get(), source }),
    retry: () => transport.retry?.(),
    close: () => {
      clear();
      transport.close();
    },
  };
}
