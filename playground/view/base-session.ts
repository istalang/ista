/**
 * The `session` of a panel the frame brings itself (docs/work/playground/design.md §4.2): the
 * whole view, where a plug-in's panel gets one stand-in's part of it. A value of the view as it
 * stands, so a built-in panel's `report` counts its tab with the panel unmounted, as a plug-in's
 * does.
 */

import type { CommandKind, CommandOf, Commands, View, Viewed } from '@istalang/ista/playground';
import type { Linked } from '../kit/blocks/links.tsx';

/** Reads a source file's text and its highlighted spans: locally, the `source` command. */
export type ReadSource = (file: string) => Promise<Commands['source']['result']>;

export interface BaseSession {
  readonly viewed: Viewed;
  readonly send: View['send'];
  readonly select: View['select'];
  readonly open: View['open'];
  readonly openSource: View['openSource'];
  /** Where the page shows source read only; none where it holds an editor. */
  readonly read: ReadSource | undefined;
  /** Says one line to the person, in the frame's strip: what a press did, or why it did nothing. */
  readonly say: (note: string) => void;
}

/** The session of the frame's own panels, as `view` stands. */
/** What `session` gives a row's links (kit/blocks/links.tsx). */
export function linkedOf({ viewed, select, openSource }: BaseSession): Linked {
  const { starts, contexts, build } = viewed;
  return { starts, contexts, build, select, openSource };
}

export function baseSessionOf(
  view: View,
  read: ReadSource | undefined,
  say: BaseSession['say'],
): BaseSession {
  return {
    viewed: view.get(),
    send: view.send,
    select: view.select,
    open: view.open,
    openSource: view.openSource,
    read,
    say,
  };
}

/** The item another panel opened the panel `panel` at; undefined where none did. */
export function openedItem({ opened }: Pick<Viewed, 'opened'>, panel: string): unknown {
  return opened?.panel === panel ? opened.item : undefined;
}

/**
 * Sends a command whose doing is told as events, so its answer shows nothing but a refusal: why
 * it was refused, said in the strip.
 */
export function tell<Kind extends CommandKind>(
  { send, say }: Pick<BaseSession, 'send' | 'say'>,
  command: CommandOf<Kind>,
): void {
  send(command)
    .then((answer) => {
      if (answer.kind === 'refused') {
        say(answer.why);
      }
    })
    .catch((error: unknown) => say(String(error)));
}
