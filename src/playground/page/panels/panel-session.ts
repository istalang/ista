/**
 * What a panel gets (docs/arch/playground-plugins.md): the `session` a panel and its `report`
 * read. A value of the view as it stands, so a `report` is a pure function of it and a tab is
 * right with its panel unmounted.
 *
 * - **Two parts, one contract:** what any panel of the page reads and does (`PageSession`), and
 *   one stand-in's part beside it (`PanelSession`: its state, its commands, its calls). The
 *   frame's own panels have no host half, so they are written on the first, and a plug-in's on
 *   both; nothing of the first is spelled a second way for either.
 * - **Its own calls** are the external calls its host module implements, whoever answered them.
 * - **Of the place the page looks at:** the starts and contexts, a stand-in's state and its calls
 *   are read as they stood there (held/run-there.ts), so a panel follows the place with no code
 *   of its own; what a panel does (a start, a call, a command) is done now, wherever it looks.
 * - **After the run ended** a panel has what was last published, and `send` is refused by the
 *   session, as a call is; a start begins clean.
 * - A value the panel passes to the program is written as the program's JSON here, so a panel
 *   never spells a wire format.
 */

import { encodeJson } from '../../../definition/formats/codec.ts';
import type { ProgramInterface } from '../../../definition/formats/interface.ts';
import type { Answered } from '../../protocol/page-commands.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import type { RanBy } from '../../protocol/ran-by.ts';
import { type RunThere, runThere } from '../held/run-there.ts';
import type { OpenedPanel, View, Viewed } from '../view.ts';
import { itemName } from './item-name.ts';
import { panelNamed } from './panel-named.ts';

/** What the `session` of any panel of a page holds, whoever brought the panel. */
export interface PageSession {
  /** The build's interface. */
  readonly manifest: ProgramInterface | undefined;
  readonly run: {
    readonly life: 'none' | 'playing' | 'paused' | 'ended';
    readonly build: number | undefined;
  };
  /** The start or context selected. */
  readonly selection: RanBy | undefined;
  readonly select: (selection: RanBy | undefined) => void;
  /**
   * The starts and the contexts by name, each with its waits, in the order first heard: as they
   * stood at the place the page looks at (held/run-there.ts), which is now unless it looks back.
   */
  readonly starts: RunThere['starts'];
  readonly contexts: RunThere['contexts'];
  /**
   * Whether the page looks at a place gone by: what a panel reads is of then, and anything it
   * asks of a host half is answered of now, so it asks nothing it would show as of then.
   */
  readonly looksBack: boolean;
  /** The builds as the page shows them: the one in use with its files, and how the code stands against it. */
  readonly build: Viewed['build'];
  /** The item it was opened at, if another panel opened it at one. */
  readonly item: unknown;
  /**
   * Shows a panel wherever it stands, at one of its items if `item` is given: by its bare id
   * (the opener's own, else one of the page's), or another plug-in's by its key (panel-named.ts).
   */
  readonly open: (panel: string, item?: unknown) => void;
  /**
   * The opening it was last shown by, at `item`: another at each `open` of it, the same item or
   * not, so what a person chose in it since holds until the next. None where nothing opened it,
   * or a new run began since.
   */
  readonly opening: object | undefined;
  /**
   * Whether the tab in front in the main area is that of the panel so named (as `open` names
   * one), at `item`: what a list of things a main panel opens marks the open one by.
   */
  readonly isInFront: (panel: string, item?: unknown) => boolean;
  readonly start: (
    function_: string,
    arguments_?: readonly unknown[],
  ) => Promise<Answered<'start'>>;
  readonly call: (
    context: string,
    function_: string,
    arguments_?: readonly unknown[],
  ) => Promise<Answered<'call'>>;
  /** Goes to a source line, in the page: a `Site`, or as much of one as names a line. */
  readonly openSource: View['openSource'];
}

/** The `session` of a panel of a stand-in publishing `State`. */
export interface PanelSession<State = unknown> extends PageSession {
  /** Its host half's published state, as of the place the page looks at; none before the first. */
  readonly state: State | undefined;
  /**
   * Whether what it had published by the place looked at is held no more (only its last few
   * are): `state` is none then, and says nothing of what it was.
   */
  readonly isStateLost: boolean;
  /** A command to its host half; what its handler gave. */
  readonly send: (command: unknown) => Promise<Answered<'standIn'>>;
  /** The recorded calls of its own external calls, in the order made, as each stood at that place. */
  readonly calls: readonly EventOf<'call'>[];
}

/**
 * Whether a run is there to ask: a stand-in's commands, a start's answer and a step are refused
 * before one began and once it ended.
 */
export const isLive = ({ run }: Pick<PageSession, 'run'>): boolean =>
  run.life === 'playing' || run.life === 'paused';

/**
 * A live run's pace as a panel reads it. The run's event keeps the pace apart from its life,
 * since the pace is the person's and outlives a run; a panel asks only how the run stands.
 */
const paceOf = (paused: boolean) => (paused ? 'paused' : 'playing');

/** Whether `front`, the main tab in front, is that of the panel keyed `key` at `item`. */
const isTabOf = (front: OpenedPanel | undefined, key: string, item: unknown): boolean =>
  front !== undefined && front.panel === key && itemName(front.item) === itemName(item);

/**
 * The session of the page's own panel `panel`, or of the page with none. `front` is the tab of a
 * panel in front in the main area, by its key and item, which only what draws the tabs knows:
 * none where a file is in front, or nothing draws tabs.
 */
export function pageSessionOf(
  view: View,
  panel: string | undefined,
  front?: OpenedPanel,
): PageSession {
  const viewed = view.get();
  const there = runThere(viewed);
  const { life = 'none', paused = false, build } = viewed.run ?? {};
  const opening = panel !== undefined && viewed.opened?.panel === panel ? viewed.opened : undefined;
  return {
    manifest: viewed.build?.taken?.interface,
    run: { life: life === 'live' ? paceOf(paused) : life, build },
    selection: viewed.selection,
    select: view.select,
    starts: there.starts,
    contexts: there.contexts,
    looksBack: viewed.position !== undefined,
    build: viewed.build,
    item: opening?.item,
    opening,
    open: view.open,
    isInFront: (named, item) => isTabOf(front, panelNamed(named, undefined, viewed.standIns), item),
    start: (function_, arguments_ = []) =>
      view.send({ kind: 'start', function: function_, arguments: encodeJson(arguments_) }),
    call: (context, function_, arguments_ = []) =>
      view.send({ kind: 'call', context, function: function_, arguments: encodeJson(arguments_) }),
    openSource: view.openSource,
  };
}

/** The session of the panel keyed `panel` (`panelKey`) of the stand-in `standIn`, as `view` stands. */
export function panelSessionOf(
  view: View,
  standIn: string,
  panel: string,
  front?: OpenedPanel,
): PanelSession {
  const viewed = view.get();
  const there = runThere(viewed);
  const { host } = viewed.standIns.get(standIn) ?? {};
  const then = there.standIns.get(standIn);
  return {
    ...pageSessionOf(view, panel, front),
    open: (named, item) => view.open(panelNamed(named, standIn, viewed.standIns), item),
    isInFront: (named, item) => isTabOf(front, panelNamed(named, standIn, viewed.standIns), item),
    state: then?.state,
    isStateLost: host !== undefined && then === undefined,
    send: (command) => view.send({ kind: 'standIn', id: standIn, command }),
    calls: [...there.calls.values()].filter((call) => host !== undefined && call.host === host),
  };
}

/** What a panel's `report` gives for its tab. */
export interface PanelReport {
  readonly count: number;
  /** How many of its items are outside the selection. */
  readonly elsewhere: number;
  readonly attention: boolean;
}
