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
import type { CodeOwner } from '../../foundation/language/names/code-owner.ts';
import type { LogLevel } from '../../runtime/instance-state.ts';
import type { Site } from '../../runtime/observer/sites.ts';
import type { TraceLine } from '../../runtime/observer/traces.ts';
import type { BuildDiagnostic } from '../build/workspace-build.ts';
import type { Awaited, WaitShown } from './awaited.ts';
import type { JsonText } from './json-text.ts';
import type { Breakpoint, Place } from './page-commands.ts';
import type { RanBy, StartedBy, TimerNamed, Where } from './ran-by.ts';
import type { RecordedValue } from './record/record-protocol.ts';
import type { CallWords, Outcome, PanelListed } from './runner-told.ts';

/**
 * How many of a stand-in's published states are held, the latest that many: what a page reads
 * its state at a place of the run from, a session's log and a page's projection alike.
 */
export const standInStatesKept = 32;

/** A build as a page reads it. */
export interface BuildShown {
  readonly number: number;
  readonly interface: ProgramInterface;
  /** The start key of the program's `main`, where it has one. */
  readonly main: string | undefined;
  /**
   * Each source file, the module it is, as a `Site` names it, and whether it changed
   * since the build that is running. A library's are among them, each saying so, as its sites
   * do: shown as any file is, never the person's to edit.
   */
  readonly files?: readonly {
    readonly path: string;
    readonly module: string;
    readonly changed: boolean;
    readonly whose: CodeOwner;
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

/**
 * How a start or a context stands: its state, where it waits, and how it ended.
 *
 * - `waiting` always has a wait. `resting` is a context alive with none, nothing told of a call
 *   of it returning: it stays so until a call comes.
 * - `returned`: its function gave `returned`, as its record shows a value: a start's, or the last
 *   call into a context that returned, the context at rest since or over; none where its run
 *   tells no record.
 * - `unsettled` is a start that ended with what it began still open: nothing it waits on can
 *   come, or its run ended first. It keeps the waits it stood on.
 */
export interface Standing {
  readonly state: 'running' | 'waiting' | 'resting' | 'returned' | 'unsettled' | 'failed';
  /** Every wait of it, as they stand. */
  readonly waits: readonly WaitShown[];
  readonly returned?: RecordedValue;
  /**
   * Why it failed, and the lines of its trace, innermost first, each a source line where it names
   * one. `frame` is the frame it failed in, as a wait names its own (`WaitShown.frame`), where a
   * failure came into it as it waited: its stack is that frame's, not its record's last step's.
   */
  readonly error?: {
    readonly message: string;
    readonly trace: readonly TraceLine[];
    readonly frame?: number;
  };
}

/**
 * What happened at a moment of a run (the `moment` event). A stretch is derived, never told: a
 * stream runs from a `began`, `called` or `answered` to its next `awaited`, `returned`, `failed`
 * or `unsettled`, and a `saved` follows the end of the stretch it saved.
 */
export type MomentWhat =
  /** The stream began running: a start begun, a context made. */
  | { readonly kind: 'began' }
  /** A call into a context that already stood began running in it: the function called, as its record names it. */
  | { readonly kind: 'called'; readonly function: string }
  /** It stopped, awaiting all of `on`: one moment per stop, a `select` awaiting several. */
  | { readonly kind: 'awaited'; readonly on: readonly Awaited[] }
  /** What it awaited was answered, and it runs on. */
  | { readonly kind: 'answered'; readonly on: Awaited; readonly outcome?: Outcome }
  /** A context's commit: what the stretch saved had awaited, where an answer began it. */
  | { readonly kind: 'saved'; readonly awaited: Awaited | undefined; readonly outcome?: Outcome }
  /** A call of it returned `value`, as its record shows one; none where its run tells no record. */
  | { readonly kind: 'returned'; readonly value: RecordedValue | undefined }
  /** The stretch failed: a panic, or a crash answered into it. Never also a `saved`. */
  | { readonly kind: 'failed'; readonly message: string }
  /** A start ended unsettled (`Standing`). */
  | { readonly kind: 'unsettled' };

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
  /** The lines the run stops at, and whether it stops at any. They outlive a run. */
  | {
      readonly kind: 'breakpoints';
      /** With whether a statement begins on its line in the newest build: with none, nothing can stop there. */
      readonly at: readonly (Breakpoint & { readonly stands: boolean })[];
      readonly on: boolean;
    }
  /**
   * The run stopped at a breakpoint: a page stands at `place`, whatever the stretch it is in ran
   * after it. None once anything passes again, so a page that comes later is not put there. `hits` counts them, so one stopped at again is told again.
   */
  | {
      readonly kind: 'hit';
      readonly place: Place | undefined;
      readonly hits: number;
      /**
       * Whether a stretch of this run was longer than its record keeps while the run was to stop
       * somewhere: a line stopped at may have been passed in what was dropped.
       */
      readonly missed: boolean;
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
   * A context, as it stands by its last commit. `parent` is what of the program made it.
   * `startedBy` is who asked the start that made it, where a start of the session's did and no
   * code of the program's: its name is then the session's own for it, no program's. `function`
   * and `input` are the function of the person's it runs and what that was given first, once its
   * statement record told them.
   */
  | ({
      readonly kind: 'context';
      readonly name: string;
      readonly parent: RanBy | undefined;
      readonly startedBy?: StartedBy;
      readonly function?: string;
      readonly input?: RecordedValue;
    } & Standing)
  /**
   * A moment of the run: something that happened at one instant in one stream. Told once, in
   * the one order over every stream (`moment`), as the runner next goes quiet, and never changed:
   * `step` and `at` are of when it happened. Every moment of a run is kept until the next clean
   * start, whatever steps a record drops. A save is a moment: a context's own commit, never the
   * runtime's bookkeeping. `stood` is how its stream stood from it, until its next moment: the
   * one telling of how a start or a context stood at a moment that is not its last.
   */
  | {
      readonly kind: 'moment';
      /** Its place among the run's moments, from 0, by one. */
      readonly moment: number;
      /** Whose it is (`streamOf`, ran-by.ts). */
      readonly stream: string;
      /**
       * The last step of the stream's record as it happened, so a step belongs to the first of
       * its stream's moments whose `step` is at least its own; none where nothing was recorded
       * yet.
       */
      readonly step: number | undefined;
      /** The clock's time as it happened. */
      readonly at: number;
      /** Where its code stood: the wait's line, and of a save with no wait its commit's. */
      readonly site: Site | undefined;
      readonly what: MomentWhat;
      readonly stood: Standing;
    }
  /**
   * An external call as it stands: open, answered and held, or done; `withdrawn` where the
   * program let go of it; `unanswered` where it was open or held as the run ended, by a crash or
   * a stop, keeping `asked`. `toAnswer` says an open one is left for the person, and an unanswered
   * one was as its run ended. `asked` and `answered` are the clock's time then, to show and no
   * more: two calls of one instant share one. `askedWhere`, `answeredWhere` and `endedWhere` are
   * what orders it among all that ran: where in the run it was asked, where its module or the
   * person answered it, and where it stopped being open or held: its answer passed to the
   * program, the program let go of it, or the run ended.
   */
  | {
      readonly kind: 'call';
      readonly call: number;
      readonly state: 'open' | 'held' | 'done' | 'withdrawn' | 'unanswered';
      readonly toAnswer: boolean;
      readonly key: string;
      /** Whether it gives a future: a call that doesn't is never held. */
      readonly waits: boolean;
      readonly arguments: JsonText;
      readonly outcome?: Outcome;
      readonly asked: number;
      readonly askedWhere: Where;
      readonly answered?: number;
      readonly answeredWhere?: Where;
      readonly endedWhere?: Where;
      readonly answerer?: Answerer;
      readonly words?: CallWords;
      /** The host module that implements it, as the program's list names it; none implements it otherwise. */
      readonly host: string | undefined;
      /** The context that made it, or delegated the job that did; else the start. */
      readonly by: RanBy;
      /** The line that really made it, a library's too. */
      readonly site: Site | undefined;
      /**
       * The author's own line that led to it: `site` where that is theirs, else their nearest
       * above it, of a job's call the line that had it delegated. None where no code of theirs did.
       */
      readonly authorSite: Site | undefined;
    }
  /** The clock: where it is, and where the run's clean start set it. */
  | { readonly kind: 'clock'; readonly now: number; readonly started: number }
  /**
   * Every run awaiting a timer, in firing order; `due` ones are held. One nothing awaits is not
   * told. Where a timer was made is said by the wait on it (`WaitShown.set`).
   */
  | {
      readonly kind: 'timer';
      readonly timers: readonly (TimerNamed & { readonly due: boolean })[];
    }
  | {
      readonly kind: 'log';
      readonly level: LogLevel;
      readonly text: string;
      readonly fields: JsonText;
      /** Whose code logged it; a stand-in's own words (a start it asked for refused) are its own. */
      readonly by: RanBy | { readonly standIn: string };
      readonly at: number;
      /** Where in the run it was written. */
      readonly where: Where;
      readonly site: Site | undefined;
    }
  /**
   * A stand-in as it stands. `package` is the package of its host file. `where` is where in the
   * run it published `state`; the last few it told are held, so a page reads its state at a place.
   */
  | {
      readonly kind: 'standIn';
      readonly standIn: string;
      readonly host: string;
      readonly package: { readonly name: string; readonly version: string } | undefined;
      readonly summary: string | undefined;
      readonly panels: readonly PanelListed[];
      readonly state: unknown;
      readonly where: Where;
      readonly needsPerson: boolean;
    }
  /**
   * A stream's statement record (`streamOf`, ran-by.ts): the numbers of the oldest and the newest
   * step it holds, `last` below `first` with none. A step keeps its number whatever is dropped, so
   * those held have holes, and no two of them make a count. `authorsFrom` is the
   * number from which every step of the person's own code is held: below it some were dropped,
   * 0 with none, whatever was dropped of a library's; `othersFrom` is the same of every other
   * step, a library's and the std's. A step not held below one of them was dropped, where one
   * above `last` is not recorded yet.
   */
  | {
      readonly kind: 'record';
      readonly stream: string;
      readonly first: number;
      readonly last: number;
      readonly authorsFrom: number;
      readonly othersFrom: number;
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
