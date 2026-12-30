/**
 * What a panel gets (docs/work/playground/design.md §4.2): the `session` a plug-in's panel and its
 * `report` read, one stand-in's part of a page's view. A value of the view as it stands, so a
 * `report` is a pure function of it and a tab is right with its panel unmounted.
 *
 * - **Its own calls** are the external calls its host module implements, whoever answered them.
 * - **After the run ended** a panel has what was last published, and `send` is refused by the
 *   session, as a call is; a start begins clean.
 * - A value the panel passes to the program is written as the program's JSON here, so a panel
 *   never spells a wire format.
 */

import { encodeJson } from '../../definition/formats/codec.ts';
import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { Site } from '../../runtime/instance-state.ts';
import type { Answered } from '../protocol/page-commands.ts';
import type { EventOf } from '../protocol/page-events.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import type { View, Viewed } from './view.ts';

/** The `session` of a panel of a stand-in publishing `State`. */
export interface PanelSession<State = unknown> {
  /** Its host half's published state; none before the first. */
  readonly state: State | undefined;
  /** A command to its host half; what its handler gave. */
  readonly send: (command: unknown) => Promise<Answered<'standIn'>>;
  /** The build's interface. */
  readonly manifest: ProgramInterface | undefined;
  readonly run: {
    readonly life: 'none' | 'playing' | 'paused' | 'ended';
    readonly build: number | undefined;
  };
  /** The recorded calls of its own external calls, in the order made. */
  readonly calls: readonly EventOf<'call'>[];
  /** The start or context selected. */
  readonly selection: RanBy | undefined;
  readonly select: (selection: RanBy | undefined) => void;
  /** The starts and the contexts by name, each with its waits, in the order first heard: as the view holds them. */
  readonly starts: Viewed['starts'];
  readonly contexts: Viewed['contexts'];
  /** The builds as the page shows them: the one that runs with its files, a newer one offered, whether it is behind the code. */
  readonly build: Viewed['build'];
  /** The item it was opened at, if another panel opened it at one. */
  readonly item: unknown;
  /** Opens another panel at one of its items. */
  readonly open: (panel: string, item?: unknown) => void;
  readonly start: (
    function_: string,
    arguments_?: readonly unknown[],
  ) => Promise<Answered<'start'>>;
  readonly call: (
    context: string,
    function_: string,
    arguments_?: readonly unknown[],
  ) => Promise<Answered<'call'>>;
  /** Goes to a source line, in the page. */
  readonly openSource: (location: Site) => void;
}

/**
 * A live run's pace as a panel reads it. The run's event keeps the pace apart from its life,
 * since the pace is the person's and outlives a run; a panel asks only how the run stands.
 */
const paceOf = (paused: boolean) => (paused ? 'paused' : 'playing');

/** The session of the panel `panel` of the stand-in `standIn`, as `view` stands. */
export function panelSessionOf(view: View, standIn: string, panel: string): PanelSession {
  const viewed = view.get();
  const { host, state } = viewed.standIns.get(standIn) ?? {};
  const { life = 'none', paused = false, build } = viewed.run ?? {};
  return {
    state,
    send: (command) => view.send({ kind: 'standIn', id: standIn, command }),
    manifest: viewed.build?.taken?.interface,
    run: { life: life === 'live' ? paceOf(paused) : life, build },
    calls: [...viewed.calls.values()].filter((call) => host !== undefined && call.host === host),
    selection: viewed.selection,
    select: view.select,
    starts: viewed.starts,
    contexts: viewed.contexts,
    build: viewed.build,
    item: viewed.opened?.panel === panel ? viewed.opened.item : undefined,
    open: view.open,
    start: (function_, arguments_ = []) =>
      view.send({ kind: 'start', function: function_, arguments: encodeJson(arguments_) }),
    call: (context, function_, arguments_ = []) =>
      view.send({ kind: 'call', context, function: function_, arguments: encodeJson(arguments_) }),
    openSource: view.openSource,
  };
}

/** What a panel's `report` gives for its tab. */
export interface PanelReport {
  readonly count: number;
  /** How many of its items are outside the selection. */
  readonly elsewhere: number;
  readonly attention: boolean;
}
