/**
 * The `session` of a panel the frame brings itself (docs/arch/playground-plugins.md):
 * what any panel of the page gets (`PageSession`, the plug-in contract's own), and the whole view
 * beside it, where a plug-in's panel gets one stand-in's part. A value of the view as it stands,
 * so a built-in panel's `report` counts its tab with the panel unmounted, as a plug-in's does.
 *
 * What the contract already names is read by its name here (`manifest`, `item`, `start`,
 * `select`), never off the view a second way: the whole view is for what only the frame's own
 * panels show (every call, every timer, the logs, the record).
 *
 * The view is given twice, each by the name of its time, so no read picks between two alike:
 * a panel reads `there`, the view as it stood at the place looked at, and so follows the place
 * with no filter of its own; `now` is the present, read by the frame around the panels (the
 * timeline, the header, which draw the whole run and the place on it) and by what is done now.
 * The Debugger reads `now` for what it works out of the place itself (the line, the stack).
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
  viewedThere,
} from '@istalang/ista/playground';
import { endedWords, isEnded } from './run.ts';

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
  /** The view as it stood at the place looked at (`viewedThere`): what a panel reads. */
  readonly there: Viewed;
  /** The view at the present, wherever the page looks: the frame's own, and what is done now. */
  readonly now: Viewed;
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
    there: viewedThere(view.get()),
    now: view.get(),
    command: view.send,
    look: view.look,
    read,
    say,
  };
}

/**
 * Whether the run was over at the place looked at: at the present alone, once it ended. At a
 * place gone by it still ran, so a call open there reads as open and a timer as waiting, whatever
 * became of them.
 */
export const isOverThere = ({ now, looksBack }: Pick<BaseSession, 'now' | 'looksBack'>): boolean =>
  isEnded(now) && !looksBack;

/** How the run ended, as a panel of the place looked at says it: nothing of a place gone by. */
export const endedThere = (session: Pick<BaseSession, 'now' | 'looksBack'>): string | undefined =>
  isOverThere(session) ? endedWords(session.now) : undefined;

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
