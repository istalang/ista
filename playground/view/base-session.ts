/**
 * The `session` of a panel the frame brings itself (docs/arch/playground-plugins.md):
 * what any panel of the page gets (`PageSession`, the plug-in contract's own), and the whole view
 * beside it, where a plug-in's panel gets one stand-in's part. A value of the view as it stands,
 * so a built-in panel's `report` counts its tab with the panel unmounted, as a plug-in's does.
 *
 * What the contract already names is read by its name here (`manifest`, `item`, `selection`, `build`,
 * `starts`, `contexts`, and what is done: `start`, `select`), never off the view a second way: the
 * whole view is for what only the frame's own panels show (every call, every timer, the logs, the
 * record), and for a reading written over a view (`ranTree`), which is given it whole. `starts` and
 * `contexts` are of the place looked at; as they stand now, they are `now`'s.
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
  type OpenedPanel,
  type PageSession,
  pageSessionOf,
  refusalOf,
  thrownMessage,
  type View,
  type Viewed,
  viewedThere,
} from '@istalang/ista/playground';
import { endedWords, isEnded } from './run.ts';

/** What the frame gives its own panels beside the view. */
export interface FrameGiven {
  /** Says one line to the person, in the frame's strip: what a press did, or why it did nothing. */
  readonly say: (note: string) => void;
  /**
   * The lines of a run that Clear hid in Logs, and what hides them. The page's own, yet given
   * here and not kept by the panel: its tab counts what is left with the panel away, and a
   * `report` reads its session alone.
   */
  readonly logsCleared: LogsCleared | undefined;
  readonly clearLogs: (cleared: LogsCleared) => void;
}

/** The lines of the run numbered `run` ordered up to `upTo`. */
export interface LogsCleared {
  readonly run: number;
  readonly upTo: number;
}

export interface BaseSession extends PageSession, FrameGiven {
  /** The view as it stood at the place looked at (`viewedThere`): what a panel reads. */
  readonly there: Viewed;
  /** The view at the present, wherever the page looks: the frame's own, and what is done now. */
  readonly now: Viewed;
  /**
   * The view as it is by the time it is asked, past what this render read: for what is done once
   * an answer came, when more was heard and the page may have moved.
   */
  readonly latest: View['get'];
  /** Any command of a page to the session; a plug-in's panel reaches its own host half alone. */
  readonly command: View['send'];
  /** Moves the place looked at; into the past by `lookBack` (history/position.ts), which pauses. */
  readonly look: View['look'];
}

/**
 * The session of the frame's own panel `panel`, or of the frame itself with none, as `view` stands;
 * `front` as `pageSessionOf` takes it.
 */
export function baseSessionOf(
  view: View,
  panel: string | undefined,
  { say, logsCleared, clearLogs }: FrameGiven,
  front?: OpenedPanel,
): BaseSession {
  return {
    ...pageSessionOf(view, panel, front),
    there: viewedThere(view.get()),
    now: view.get(),
    latest: view.get,
    command: view.send,
    look: view.look,
    say,
    logsCleared,
    clearLogs,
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
      const why = refusalOf(given);
      if (why !== undefined) {
        say(why);
      }
    })
    .catch((error: unknown) => say(thrownMessage(error)));
}

/** Sends `command`, a refusal of it said in the strip. */
export function tell<Kind extends CommandKind>(
  { command: send, say }: Pick<BaseSession, 'command' | 'say'>,
  command: CommandOf<Kind>,
): void {
  saying(say, send(command));
}
