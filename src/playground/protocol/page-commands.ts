/**
 * What a page asks of its session (docs/arch/playground.md), each command answered;
 * what the session tells it is page-events.ts. Plain JSON, as the events are.
 *
 * - **One table,** `Commands`: a command's fields beside its result, so a transport, the session
 *   and a test are typed by the same line.
 * - **A command names the session it is for;** another's is answered `wrongSession`, so a page
 *   that outlived its session never drives the next one by mistake.
 * - **A refusal is an answer,** never an error: it says why in words a page shows.
 * - Types alone.
 */

import type { JsonText } from './json-text.ts';
import type { RanBy, TimerNamed } from './ran-by.ts';
import type { StepsAnswer, VariablesAnswer } from './record/record-protocol.ts';
import type { Outcome } from './runner-told.ts';

/** A highlighted span of a source text, as the language service colours it. */
export interface SourceSpan {
  readonly start: number;
  readonly end: number;
  readonly token: string;
}

/** Each command, with what it is answered with when it is done. */
export interface Commands {
  /**
   * Starts a function by its start key; `main` while a run lives begins clean. Answered with what
   * it began: a start, or the context an `ista` function runs in, so no page guesses which.
   */
  readonly start: {
    readonly command: { readonly function: string; readonly arguments: JsonText };
    readonly result: { readonly ran: RanBy };
  };
  /** Calls a function into a running context; its result. */
  readonly call: {
    readonly command: {
      readonly context: string;
      readonly function: string;
      readonly arguments: JsonText;
    };
    readonly result: { readonly json: JsonText };
  };
  /** A person's answer to an open asynchronous call; refused where it doesn't fit the call's type. */
  readonly answer: {
    readonly command: { readonly call: number; readonly outcome: Outcome };
    readonly result: undefined;
  };
  readonly play: { readonly command: object; readonly result: undefined };
  readonly pause: { readonly command: object; readonly result: undefined };
  /** Lets exactly one held answer or one run's timers of one instant through; pauses first. */
  readonly step: { readonly command: object; readonly result: undefined };
  /** Moves the clock by hand, never back: by an amount, to a time, or to a timer. */
  readonly clock: {
    readonly command: {
      readonly move:
        | { readonly by: number }
        | { readonly to: number }
        | { readonly timer: TimerNamed };
    };
    readonly result: undefined;
  };
  /** In the web: build the workspace's program as of this document version. */
  readonly build: { readonly command: { readonly version: number }; readonly result: undefined };
  /** In the web: switch to an example's text and host modules, a clean start. */
  readonly example: { readonly command: { readonly id: string }; readonly result: undefined };
  /** A source file of the build's, by the path the build names it: its text and its highlighted spans. */
  readonly source: {
    readonly command: { readonly file: string };
    readonly result: { readonly text: string; readonly spans: readonly SourceSpan[] };
  };
  /** Kills the runner. */
  readonly stop: { readonly command: object; readonly result: undefined };
  /** Switches to the offered build, a clean start. */
  readonly takeBuild: { readonly command: object; readonly result: undefined };
  /** A new runner after a refused start. */
  readonly tryAgain: { readonly command: object; readonly result: undefined };
  /** A panel's command to its stand-in's host half; what its handler gave. */
  readonly standIn: {
    readonly command: { readonly id: string; readonly command: unknown };
    readonly result: unknown;
  };
  /** A stretch of a stream's record: the steps numbered `from` to `to`, both among them. */
  readonly steps: {
    readonly command: { readonly stream: string; readonly from: number; readonly to: number };
    readonly result: StepsAnswer;
  };
  /**
   * The call stack and each frame's named values of a stream: at the step `at`, or of the running
   * frame `frame` as it stands now (a wait's, `WaitShown.frame`), kept whatever steps were dropped.
   */
  readonly variables: {
    readonly command: { readonly stream: string } & (
      | { readonly at: number }
      | { readonly frame: number }
    );
    readonly result: VariablesAnswer;
  };
}

export type CommandKind = keyof Commands;

/** A command of kind `Kind` as a page sends it; of any kind, with none named. */
export type CommandOf<Kind extends CommandKind = CommandKind> = {
  [Each in Kind]: { readonly kind: Each } & Commands[Each]['command'];
}[Kind];

/** How a command of kind `Kind` was answered. */
export type Answered<Kind extends CommandKind = CommandKind> =
  | { readonly kind: 'done'; readonly result: Commands[Kind]['result'] }
  | { readonly kind: 'refused'; readonly why: string }
  /** It named another session: the page starts over (`409` locally). */
  | { readonly kind: 'wrongSession' };
