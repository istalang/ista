/**
 * The `session` of a panel the frame brings itself (docs/arch/playground-plugins.md):
 * what any panel of the page gets (`PageSession`, the plug-in contract's own), and the whole view
 * beside it, where a plug-in's panel gets one stand-in's part. A value of the view as it stands,
 * so a built-in panel's `report` counts its tab with the panel unmounted, as a plug-in's does.
 *
 * What the contract already names is read by its name here (`manifest`, `item`, `start`,
 * `select`), never off the view a second way: the whole view is for what only the frame's own
 * panels show (every call, every timer, the logs, the record).
 */

import {
  type Answered,
  type CommandKind,
  type CommandOf,
  type Commands,
  type PageSession,
  pageSessionOf,
  type View,
  type Viewed,
} from '@istalang/ista/playground';

/** Reads a source file's text and its highlighted spans: locally, the `source` command. */
export type ReadSource = (file: string) => Promise<Commands['source']['result']>;

/** What the frame gives its own panels beside the view. */
export interface FrameGiven {
  /** Where the page shows source read only; none where it holds an editor. */
  readonly read: ReadSource | undefined;
  /** Says one line to the person, in the frame's strip: what a press did, or why it did nothing. */
  readonly say: (note: string) => void;
}

export interface BaseSession extends PageSession, FrameGiven {
  readonly viewed: Viewed;
  /** Any command of a page to the session; a plug-in's panel reaches its own host half alone. */
  readonly command: View['send'];
  /** Moves the place looked at; into the past by `lookBack` (history/position.ts), which pauses. */
  readonly look: View['look'];
}

/** The session of the frame's own panel `panel`, or of the frame itself with none, as `view` stands. */
export function baseSessionOf(
  view: View,
  panel: string | undefined,
  { read, say }: FrameGiven,
): BaseSession {
  return {
    ...pageSessionOf(view, panel),
    viewed: view.get(),
    command: view.send,
    look: view.look,
    read,
    say,
  };
}

/**
 * Follows a command whose doing is told as events, so its answer shows nothing but a refusal: why
 * it was refused, said in the strip.
 */
export function saying(say: FrameGiven['say'], answer: Promise<Answered<CommandKind>>): void {
  answer
    .then((given) => {
      if (given.kind === 'refused') {
        say(given.why);
      }
    })
    .catch((error: unknown) => say(String(error)));
}

/** Sends `command`, a refusal of it said in the strip. */
export function tell<Kind extends CommandKind>(
  { command: send, say }: Pick<BaseSession, 'command' | 'say'>,
  command: CommandOf<Kind>,
): void {
  saying(say, send(command));
}
