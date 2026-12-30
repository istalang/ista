/**
 * What a session tells its page (docs/arch/playground.md): numbered events; what the
 * page asks is page-commands.ts. One protocol over a worker's messages, the local HTTP server and
 * a test's direct calls, so everything in it is plain JSON: a time is a number of milliseconds
 * since the Unix epoch, and a program's value its canonical JSON text.
 *
 * - **The page holds no state of the run.** Every event carries the whole of what it tells (a
 *   call as it stands now, a context's waits, the timers), so a page is a projection of the events
 *   it heard, in any order of arrival it could have heard them, and a second page, a test or an
 *   agent drives the same session.
 * - **Events are numbered within a session.** A page that lost its stream asks again from the
 *   last number it heard. A session that no longer holds what follows it, or another session,
 *   says `resumed: false`, and the page drops what it holds.
 * - **A run has a number.** A clean start begins the next one, and what a page holds of an earlier
 *   run is dropped as it hears of the new.
 * - Types alone.
 */

import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { LogLevel, Site } from '../../runtime/instance-state.ts';
import type { TraceLine } from '../../runtime/run/compiled/traces/trace-lines.ts';
import type { BuildDiagnostic } from '../build/workspace-build.ts';
import type { Awaited } from './awaited.ts';
import type { JsonText } from './json-text.ts';
import type { RanBy, TimerNamed } from './ran-by.ts';
import type { RecordedValue } from './record/record-protocol.ts';
import type { CallWords, Outcome, PanelListed } from './runner-told.ts';

/** A highlighted span of a source text, as the language service colours it. */
export interface SourceSpan {
  readonly start: number;
  readonly end: number;
  readonly token: string;
}

/** A build as a page reads it. */
export interface BuildShown {
  readonly number: number;
  readonly interface: ProgramInterface;
  /** The start key of the program's `main`, where it has one. */
  readonly main: string | undefined;
  /**
   * Each source file, the module it is, as a `Site` names it, and whether it changed
   * since the build that is running.
   */
  readonly files?: readonly {
    readonly path: string;
    readonly module: string;
    readonly changed: boolean;
  }[];
}

/** How a run ended. */
export type RunEnd =
  | { readonly how: 'stopped' }
  /** Everything started finished. */
  | { readonly how: 'finished' }
  /** A call was answered with a crash. */
  | { readonly how: 'crashed'; readonly call: number }
  | {
      readonly how: 'panicked';
      readonly start: string;
      readonly message: string;
      readonly trace: string;
    }
  /** The runner itself failed: a bug of the toolchain's, or of a host module outside any call. */
  | { readonly how: 'failed'; readonly message: string };

/** Who answered a call. */
export type Answerer =
  /** A host module with a playground part, by its stand-in's id. */
  | { readonly kind: 'standIn'; readonly host: string; readonly standIn: string }
  /** A host module without one. */
  | { readonly kind: 'service'; readonly host: string }
  | { readonly kind: 'person' };

/** Where a context or a start waits. */
export interface WaitShown extends Awaited {
  /** When the session first heard of it. */
  readonly since: number;
  readonly site: Site | undefined;
  readonly waypoint: string | undefined;
  /**
   * The frame it stands in, in its start's or context's statement record: `variables` of that
   * frame is the wait's stack as it stands, whatever steps the record dropped. A number, never a
   * step: a step is the window's, and leaves it while the wait stands.
   */
  readonly frame?: number;
}

/** How a start or a context stands: its state, where it waits, and how it ended. */
export interface Standing {
  readonly state: 'running' | 'waiting' | 'finished' | 'failed';
  /** Every wait of it, as they stand; a context waiting on none rests until a call comes. */
  readonly waits: readonly WaitShown[];
  readonly result?: JsonText;
  /** Why it failed, and the lines of its trace, innermost first, each a source line where it names one. */
  readonly error?: { readonly message: string; readonly trace: readonly TraceLine[] };
}

/** The event of kind `Kind`. */
export type EventOf<Kind extends EventBody['kind']> = Extract<EventBody, { readonly kind: Kind }>;

export type EventBody =
  /**
   * The builds: the one in use, the one offered beside it, and the last one made, whose
   * diagnostics these are. `stale` says the last one failed, so `taken` is of older texts;
   * `making` that a build of newer texts is under way.
   */
  | {
      readonly kind: 'build';
      readonly taken: BuildShown | undefined;
      readonly offered: BuildShown | undefined;
      readonly latest: number;
      readonly stale: boolean;
      readonly making: boolean;
      readonly diagnostics: readonly BuildDiagnostic[];
    }
  /**
   * The run. `life` is `none` before the first start, with what refuses every start if anything
   * does; `paused` is the pace, kept across runs. `busySince` is when the runner stopped answering.
   */
  | {
      readonly kind: 'run';
      readonly run: number;
      readonly life: 'none' | 'live' | 'ended';
      readonly paused: boolean;
      readonly build: number | undefined;
      readonly end?: RunEnd;
      readonly refused?: {
        readonly unanswered: readonly string[];
        readonly refusals: readonly string[];
      };
      readonly busySince?: number;
    }
  /** What one step would let through, and the answers held, in the order they will pass. */
  | {
      readonly kind: 'next';
      readonly step:
        | { readonly kind: 'answer'; readonly call: number }
        | { readonly kind: 'timer'; readonly timer: TimerNamed }
        | undefined;
      readonly held: readonly number[];
    }
  /** A start, as it stands: live code its session started, which commits nothing. */
  | ({
      readonly kind: 'start';
      readonly name: string;
      /** Its start key. */
      readonly function: string;
    } & Standing)
  /**
   * A context, as it stands by its last commit. `parent` is what made it, where the program did;
   * `function` and `input` are the function of the person's it runs and what that was given
   * first, once its statement record told them.
   */
  | ({
      readonly kind: 'context';
      readonly name: string;
      readonly parent: RanBy | undefined;
      readonly function?: string;
      readonly input?: RecordedValue;
    } & Standing)
  /** A context saved: one of its own commits, never the runtime's bookkeeping. */
  | {
      readonly kind: 'save';
      readonly context: string;
      readonly at: number;
      readonly site: Site | undefined;
    }
  /**
   * An external call as it stands: open, answered and held, or done; `withdrawn` where the
   * program let go of it. `toAnswer` says an open one is left for the person.
   */
  | {
      readonly kind: 'call';
      readonly call: number;
      readonly state: 'open' | 'held' | 'done' | 'withdrawn';
      readonly toAnswer: boolean;
      readonly key: string;
      /** Whether it gives a future: a call that doesn't is never held. */
      readonly waits: boolean;
      readonly arguments: JsonText;
      readonly outcome?: Outcome;
      readonly asked: number;
      readonly answered?: number;
      readonly answerer?: Answerer;
      readonly words?: CallWords;
      /** The host module that implements it, as the program's list names it; none implements it otherwise. */
      readonly host: string | undefined;
      /** The context that made it, or delegated the job that did; else the start. */
      readonly by: RanBy;
      readonly site: Site | undefined;
    }
  /** The clock: where it is, and where the run's clean start set it. */
  | { readonly kind: 'clock'; readonly now: number; readonly started: number }
  /**
   * Every run waiting on a timer, in firing order; `due` ones are held. `set` is when and at
   * which statement of the person's the timer was made, where the statement record told.
   */
  | {
      readonly kind: 'timer';
      readonly timers: readonly (TimerNamed & {
        readonly due: boolean;
        readonly set?: { readonly at: number; readonly site: Site | undefined };
      })[];
    }
  | {
      readonly kind: 'log';
      readonly level: LogLevel;
      readonly text: string;
      readonly fields: JsonText;
      /** Whose code logged it; a stand-in's own words (a start it asked for refused) are its own. */
      readonly by: RanBy | { readonly standIn: string };
      readonly at: number;
      readonly site: Site | undefined;
    }
  /** A stand-in as it stands. `package` is the package of its host file. */
  | {
      readonly kind: 'standIn';
      readonly standIn: string;
      readonly host: string;
      readonly package: { readonly name: string; readonly version: string } | undefined;
      readonly summary: string | undefined;
      readonly panels: readonly PanelListed[];
      readonly state: unknown;
      readonly needsPerson: boolean;
    }
  /**
   * A stream's statement record (`streamOf`, ran-by.ts): the numbers of the first and the last
   * step it holds, `last` below `first` with none, and whether earlier ones were dropped.
   */
  | {
      readonly kind: 'record';
      readonly stream: string;
      readonly first: number;
      readonly last: number;
      readonly dropped: boolean;
    }
  /** A panel's file changed: the frame loads it again, with this attempt. */
  | { readonly kind: 'panel'; readonly panel: string; readonly attempt: number };

/** An event as a page hears it: `id` is `<session>:<n>`, `n` counting up by one. */
export type SessionEvent = { readonly id: string } & EventBody;

/** The first message of a stream of events. */
export interface Hello {
  readonly kind: 'hello';
  readonly session: string;
  /** Whether what follows goes on from what the page asked after; false drops what the page holds. */
  readonly resumed: boolean;
}
