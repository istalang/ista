/**
 * A recording `session`, for a unit test of a plug-in's panel and its `report` with no page and
 * no run (docs/arch/playground-plugins.md): the test states what the panel reads, and reads
 * back what the panel sent, selected, opened and asked of the program.
 */

import { encodeJson } from '../../definition/formats/codec.ts';
import type { PanelSession } from '../page/panels/panel-session.ts';
import type { SourceLine } from '../page/view.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import { forPage } from '../runner/told.ts';

/** What a panel did with its session. */
export type PanelDid =
  | { readonly kind: 'send'; readonly command: unknown }
  | { readonly kind: 'select'; readonly selection: RanBy | undefined }
  | { readonly kind: 'open'; readonly panel: string; readonly item: unknown }
  | { readonly kind: 'start'; readonly function: string; readonly arguments: readonly unknown[] }
  | {
      readonly kind: 'call';
      readonly context: string;
      readonly function: string;
      readonly arguments: readonly unknown[];
    }
  | { readonly kind: 'openSource'; readonly location: SourceLine };

/** What a panel reads of its session, each part as a test states it. */
export type PanelReads<State> = Partial<
  Pick<
    PanelSession<State>,
    | 'state'
    | 'isStateLost'
    | 'looksBack'
    | 'manifest'
    | 'run'
    | 'calls'
    | 'selection'
    | 'starts'
    | 'contexts'
    | 'build'
    | 'item'
    | 'opening'
    | 'isInFront'
  >
>;

/** A `session` that records, and what it recorded. */
export interface RecordingSession<State> {
  /** What to give the panel, and its `report`. */
  readonly session: PanelSession<State>;
  /** What the panel did, in order. */
  readonly did: readonly PanelDid[];
}

/**
 * A new recording session reading as `reads` says; `answered` gives what the host half answers a
 * command with, and what a call into a context gives.
 */
export function recordingSession<State = unknown>(
  reads: PanelReads<State> = {},
  answered: (did: Extract<PanelDid, { kind: 'send' | 'call' }>) => unknown = () => undefined,
): RecordingSession<State> {
  const did: PanelDid[] = [];
  const done = <Did extends PanelDid>(each: Did): Did => {
    did.push(each);
    return each;
  };
  return {
    did,
    session: {
      state: undefined,
      isStateLost: false,
      manifest: undefined,
      run: { life: 'none', build: undefined },
      calls: [],
      selection: undefined,
      starts: new Map(),
      contexts: new Map(),
      looksBack: false,
      build: undefined,
      item: undefined,
      opening: undefined,
      isInFront: () => false,
      ...reads,
      send: (command) =>
        Promise.resolve({
          kind: 'done',
          result: forPage(answered(done({ kind: 'send', command }))),
        }),
      select: (selection) => {
        done({ kind: 'select', selection });
      },
      open: (panel, item) => {
        done({ kind: 'open', panel, item });
      },
      start: (function_, arguments_ = []) => {
        done({ kind: 'start', function: function_, arguments: arguments_ });
        return Promise.resolve({ kind: 'done', result: { ran: { start: function_ } } });
      },
      call: (context, function_, arguments_ = []) => {
        const call = done({ kind: 'call', context, function: function_, arguments: arguments_ });
        return Promise.resolve({
          kind: 'done',
          result: { json: encodeJson(answered(call) ?? null) },
        });
      },
      openSource: (location) => {
        done({ kind: 'openSource', location });
      },
    },
  };
}
