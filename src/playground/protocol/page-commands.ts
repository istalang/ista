/**
 * What a page asks of its session (docs/arch/playground.md), each command answered;
 * what the session tells it is page-events.ts. Plain JSON, as the events are.
 *
 * - **One table,** `Commands`: a command's fields beside its result, so a transport, the session
 *   and a test are typed by the same line.
 * - **A command names the session it is for;** another's is answered `wrongSession`, so a page
 *   that outlived its session never drives the next one by mistake.
 * - **A refusal is an answer,** never an error: it says why in words a page shows.
 * - Types alone, but for how an answer is read (`resultOf`, `refusalOf`) and a refusal written
 *   (`refused`): no caller spells either out, on whichever side of a transport it is.
 */

import type { TimerNamed } from './awaited.ts';
import type { Place } from './place.ts';
import type { RanBy } from './ran-by.ts';
import type { StepsAnswer, VariablesAnswer } from './record/record-protocol.ts';
import type { Outcome } from './runner/runner-told.ts';
import type { JsonText } from './values/json-text.ts';

/** The places of the stretch whose first moment is `moment`, in order. */
export interface StretchPlaces {
  readonly moment: number;
  readonly places: readonly Place[];
  /** Whether it began a line, a library's only where its places are asked for too. */
  readonly ran: boolean;
}

/** A line the run is to stop at (docs/arch/playground.md, Breakpoints), of the text of the build in use. */
export interface Breakpoint {
  /** The module of its file, as a build's `files` name it. */
  readonly module: string;
  /** From one. */
  readonly line: number;
  /** Whether the run stops at it; one switched off keeps its place. */
  readonly on: boolean;
}

/** What a breakpoint is told apart by: its file and line, one a line. */
export const breakpointKey = ({ module, line }: Pick<Breakpoint, 'module' | 'line'>): string =>
  `${module}:${line}`;

/** The texts lines are given of, by module, where no build has them yet: a line says nothing alone. */
interface LinesOf {
  readonly texts?: Readonly<Record<string, string>>;
}

/** A step a person asks for. */
export interface StepAsked {
  /** Within the stream of `of`, or to the next line another context runs. */
  readonly way: StepWay | 'context';
  /** Whose line it steps from. */
  readonly of: RanBy;
  /** Where in what ran; none before its first line. */
  readonly from?: Place;
  /**
   * Where the page looks, which another context may have come to since: a breakpoint on the way of
   * the step is one after it. `from`, unless said.
   */
  readonly after?: Place;
  /** Whether a step into stops at a library's lines. */
  readonly libraries: boolean;
}

/** Where a step stands. */
export interface Stepped {
  /** None where nothing of what was stepped ran at all. */
  readonly place: Place | undefined;
  /**
   * Why it stopped short of where it was going, standing at the newest place of what it stepped:
   * something waits for the person, nothing is left to let through, or the person did something
   * else meanwhile.
   */
  readonly short?: 'person' | 'nothing' | 'left';
  /** The person's call that held it back, its own or one of a context it awaits. */
  readonly call?: number;
}

/** A highlighted span of a source text, as the language service colours it. */
export interface SourceSpan {
  readonly start: number;
  readonly end: number;
  readonly token: string;
}

/** A text of a file on the disk, with the digest that tells it from another text of the file. */
export interface DiskText {
  readonly text: string;
  readonly digest: string;
}

/** A project's own files as its disk holds them, for a page that edits them. */
export interface ProjectOnDisk {
  /** The address of the project's root folder, which its files' documents lie under. */
  readonly root: string;
  /** Each file a page may write, by the path a build names it. */
  readonly files: Readonly<Record<string, DiskText>>;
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
  /**
   * Goes on to the next breakpoint (docs/arch/playground.md, Breakpoints): the next hit after
   * `from`, a place looked at, in what already ran, nothing run; else the program plays.
   */
  readonly play: { readonly command: { readonly from?: Place }; readonly result: undefined };
  /**
   * One line the run stops at: `toggle` sets it, or takes away the one there, and has the run stop
   * at them again where it stopped at none; `switch` turns the one there on or off. Set where no
   * statement begins it goes to the next line where one does.
   */
  readonly breakpoint: {
    readonly command: Pick<Breakpoint, 'module' | 'line'> &
      LinesOf & {
        readonly change: 'toggle' | 'switch';
      };
    readonly result: undefined;
  };
  /** Whether the run stops at any, and with `at` which there are, in place of those that were. */
  readonly breakpoints: {
    readonly command: LinesOf & { readonly on: boolean; readonly at?: readonly Breakpoint[] };
    readonly result: undefined;
  };
  /**
   * The text of a file, by its module, that a breakpoint's line is of: the build's in use,
   * or with none that has it the one a line was given with, for an editor whose text went on since.
   */
  readonly built: {
    readonly command: { readonly module: string };
    readonly result: { readonly text: string };
  };
  readonly pause: { readonly command: object; readonly result: undefined };
  /** Lets exactly one held answer or one run's timers of one instant through; pauses first. */
  readonly step: { readonly command: object; readonly result: undefined };
  /**
   * Steps as a debugger does, from a place in the run (docs/arch/playground.md, Stepping): where
   * what already ran holds the place it leads to, that place, nothing run; else answers and timers
   * are let through in order until it does, the program paused again there.
   */
  readonly stepTo: { readonly command: StepAsked; readonly result: Stepped };
  /**
   * Every place a step can stand on in what ran, by stretch: of the stretches that a moment after
   * the one numbered `after` is of, -1 for all. `libraries` counts a library's lines in, as a step
   * into does.
   */
  readonly places: {
    readonly command: { readonly after: number; readonly libraries: boolean };
    readonly result: { readonly stretches: readonly StretchPlaces[] };
  };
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
  /**
   * Builds the program's texts as they stand, the only way a build is made after a shell's first;
   * refused while a run lives. `version` where the page's edits travel on another channel (the
   * web): the changes it had made to the texts, which the build waits for.
   */
  readonly build: { readonly command: { readonly version?: number }; readonly result: undefined };
  /** In the web: switch to an example's text and host modules, a clean start. */
  readonly example: { readonly command: { readonly id: string }; readonly result: undefined };
  /** A source file of the build's, by the path the build names it: its text and its highlighted spans. */
  readonly source: {
    readonly command: { readonly file: string };
    readonly result: { readonly text: string; readonly spans: readonly SourceSpan[] };
  };
  /**
   * Locally: the project's own files as the disk holds them now, a library's and the std's never
   * among them. These alone a page may `save`.
   */
  readonly files: { readonly command: object; readonly result: ProjectOnDisk };
  /**
   * Locally: writes `text` as the file `file`, one that `files` listed, named as it listed it.
   * `of` is the digest of the disk's text the page's is an edit of, none for a file the disk had
   * lost: refused where the disk holds another by now, so no change made there is written over
   * unseen. Nothing is built.
   */
  readonly save: {
    readonly command: {
      readonly file: string;
      readonly text: string;
      readonly of: string | undefined;
    };
    readonly result: { readonly digest: string };
  };
  /** Kills the runner. */
  readonly stop: { readonly command: object; readonly result: undefined };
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

/** What a command did; undefined where it was not done, whatever the reason. */
export const resultOf = <Kind extends CommandKind>(
  answered: Answered<Kind>,
): Commands[Kind]['result'] | undefined => (answered.kind === 'done' ? answered.result : undefined);

/** Why a command was refused, in the words a page shows; undefined where it was not refused. */
export const refusalOf = (answered: Answered): string | undefined =>
  answered.kind === 'refused' ? answered.why : undefined;

/** A command refused as `why` says: by its session, or by a transport that could not reach one. */
export const refused = (why: string) => ({ kind: 'refused', why }) as const;

/** The ways of stepping that stay in a stream. */
export type StepWay = 'back' | 'over' | 'into' | 'out';
