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

import type { LogLevel } from '../../runtime/instance-state.ts';
import type { Site } from '../../runtime/observer/sites.ts';
import type { BuildDiagnostic } from '../build/workspace-build.ts';
import type { Awaited, TimerNamed, WaitShown } from './awaited.ts';
import type { BuildShown, ProjectShown } from './build-shown.ts';
import type { Breakpoint } from './page-commands.ts';
import type { JobNamed, RanBy } from './ran-by.ts';
import type { RecordedValue } from './record/record-protocol.ts';
import type { CallWords, Failure, Outcome, PanelListed } from './runner/runner-told.ts';
import type { Place, Where } from './seen/place.ts';
import type { JsonText } from './values/json-text.ts';

/** How a run ended. */
export type RunEnd =
  | { readonly how: 'stopped' }
  /** Everything started finished. */
  | { readonly how: 'finished' }
  /** A call was answered with a crash. */
  | { readonly how: 'crashed'; readonly call: number }
  /**
   * The program panicked, `by` who did: the start of its `main`, or a job, whose panic failed
   * the run serving it, `main`'s or the one that serves the contexts with no start. Its trace is
   * their own (`Standing.error`).
   */
  | { readonly how: 'panicked'; readonly by: RanBy; readonly message: string }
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
   * Why it failed. `frame` is the frame it failed in, as a wait names its own (`WaitShown.frame`),
   * where a failure came into it as it waited: its stack is that frame's, not its record's last
   * step's.
   */
  readonly error?: Failure & { readonly frame?: number };
}

/**
 * What happened at a moment of a run (the `moment` event). A stretch is derived, never told: a
 * stream runs from a `began`, `called` or `answered` to its next `awaited`, `returned`, `failed`
 * or `unsettled`, and a `saved` follows the end of the stretch it saved.
 *
 * It says nothing the moment's `stood` says: what an `awaited` awaits is `stood.waits`, and why a
 * `failed` did `stood.error`. What a call returned is what happened, so the moment's own.
 */
export type MomentWhat =
  /**
   * - `began`: the stream began running, a start begun or a context made.
   * - `awaited`: it stopped, awaiting all it stands on: one moment per stop, a `select` awaiting several.
   * - `failed`: the stretch failed, by a panic or a crash answered into it. Never also a `saved`.
   * - `unsettled`: a start or a job ended unsettled (`Standing`).
   */
  | { readonly kind: 'began' | 'awaited' | 'failed' | 'unsettled' }
  /**
   * A call of it returned `value`, as its record shows one. What happened, which is how its stream
   * stood from it (`stood.returned`) only where it came to rest by it: a call into a context that
   * still waits returns its value and leaves the wait standing.
   */
  | { readonly kind: 'returned'; readonly value?: RecordedValue }
  /** A call into a context that already stood began running in it: the function called, as its record names it. */
  | { readonly kind: 'called'; readonly function: string }
  /** What it awaited was answered, and it runs on. */
  | { readonly kind: 'answered'; readonly on: Awaited; readonly outcome?: Outcome }
  /** A context's commit: what the stretch saved had awaited, where an answer began it. */
  | { readonly kind: 'saved'; readonly awaited?: Awaited; readonly outcome?: Outcome };

/**
 * How a program's texts stand against the build in use: its own (`built`), differing with no
 * build of them tried (`ahead`), or differing with the last attempt, of these very texts, failed.
 */
export type TextsStanding = 'built' | 'ahead' | 'failed';

/** The event of kind `Kind`. */
export type EventOf<Kind extends EventBody['kind']> = Extract<EventBody, { readonly kind: Kind }>;

export type EventBody =
  /**
   * The builds: the one in use, how the texts stand against it, and whether one is being made.
   * `changed` are the files whose text differs from the build's in use, by the path a build names
   * them, none where `texts` is `built`. The diagnostics are the build's in use where the texts
   * are its own, else the last attempt's.
   */
  | {
      readonly kind: 'build';
      readonly taken: BuildShown | undefined;
      /** None before a build read one. */
      readonly project: ProjectShown | undefined;
      readonly latest: number;
      readonly texts: TextsStanding;
      readonly changed: readonly string[];
      readonly making: boolean;
      readonly diagnostics: readonly BuildDiagnostic[];
    }
  /**
   * The run. `life` is `none` before the first start, with what refuses every start if anything
   * does; `paused` is the pace, kept across runs. `busySince` is when the runner stopped answering.
   * `leftToPerson` are the keys of the asynchronous externs no host module implements, so a call of
   * one waits for the person; none before the runner loaded.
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
      readonly leftToPerson?: readonly string[];
      readonly busySince?: number;
    }
  /** The lines the run stops at, and whether it stops at any. They outlive a run. */
  | {
      readonly kind: 'breakpoints';
      /** With whether a statement begins on its line in the build in use: with none, nothing can stop there. */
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
      /**
       * Where a move of the clock by hand was on its way to as this stop ended it: the rest of
       * the move is dropped, and nothing takes it up again. None where it cut no move, and
       * with no `place`.
       */
      readonly cutMove: number | undefined;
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
      /** The session's own spelling, which tells it from another and says nothing more. */
      readonly name: string;
      /** Its start key. */
      readonly function: string;
      /** Whether it is the start of the program's `main`, the one a run begins with. */
      readonly isMain: boolean;
    } & Standing)
  /**
   * A context, as it stands by its last commit. `parent` is what of the program made it: a
   * start, a context that spawned it, or the job whose live code did, itself and not its context
   * (`trackOf` for whose track that is).
   * `startedBy` is who asked the start that made it, where a start of the session's did and no
   * code of the program's: its name is then the session's own for it, no program's. `function`
   * and `inputs` are the function of the person's it runs and what that call was given, in
   * order, once its statement record told them; a block, which nobody calls, has none.
   */
  | ({
      readonly kind: 'context';
      readonly name: string;
      readonly parent: RanBy | undefined;
      readonly startedBy?: StartedBy;
      readonly function?: string;
      readonly inputs?: readonly RecordedValue[];
    } & Standing)
  /**
   * An attempt of a job a context delegated, as its live code stands in the start `by` serving it:
   * told as a start is, by where its calls wait and by its end. What it ran is on its context's
   * track (ran-by.ts `trackOf`). Its stack ends at the block it was delegated; `delegatedAt` is
   * the line under that: the `delegate` that asked for it, its author's own line that led there
   * where a library's did. `function` is what it runs, said as a context's is and by the same
   * rule: the function that block is the one call of, else the block; none until its record says.
   */
  | ({
      readonly kind: 'job';
      readonly by: string;
      readonly delegatedAt: Site | undefined;
      readonly function?: string;
      readonly inputs?: readonly RecordedValue[];
    } & JobNamed &
      Standing)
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
      /**
       * The modules its stream began a line of in the steps it is the first told at, in order of
       * name: told with it and kept for the run's life, so what a stretch ran is known whatever
       * steps its record drops (history/stretches.ts `modulesRanIn`).
       */
      readonly ranIn: readonly string[];
      readonly what: MomentWhat;
      readonly stood: Standing;
    }
  /**
   * An external call as it stands: open, answered and held, or done; `withdrawn` where the
   * program let go of it; `unanswered` where it was open or held as the run ended, by a crash or
   * a stop, keeping `asked`. `toAnswer` says an open one is left for the person, and one
   * unanswered or withdrawn was as it ended: its state says nobody answers it any more. `asked`
   * and `answered` are the clock's time then, to show and no more: two calls of one instant
   * share one. `askedWhere`, `answeredWhere` and `endedWhere` are
   * what orders it among all that ran: where in the run it was asked, where its module or the
   * person answered it, and where it stopped being open or held: its answer passed to the
   * program, the program let go of it, or the run ended.
   */
  | {
      readonly kind: 'call';
      readonly call: number;
      /**
       * Its place in the run's one order of calls asked and lines logged, given as it was first asked and
       * kept as its standing changes: what a list of both is ordered by.
       */
      readonly order: number;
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
  /** The clock: where it is. */
  | { readonly kind: 'clock'; readonly now: number }
  | {
      readonly kind: 'log';
      /** Its place in the run's one order of calls asked and lines logged (`call.order`). */
      readonly order: number;
      readonly level: LogLevel;
      readonly text: string;
      readonly fields: JsonText;
      /**
       * What the call that logged them was given as its fields, a struct or a map, where the record holds that call
       * (session/record/log-fields.ts). `fields` is what was logged, a type writing its JSON its
       * own way; these only say which of its texts is a `Decimal` or a time.
       */
      readonly recorded?: RecordedValue;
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
  | { readonly kind: 'panel'; readonly panel: string; readonly attempt: number }
  /**
   * The project's files moved on the disk, a shell's that has one: `moves` counts them. A page
   * that edits them lists them again; what a build says of them is the `build` event's.
   */
  | { readonly kind: 'disk'; readonly moves: number };

/** An event as a page hears it: `id` is `<session>:<n>`, `n` counting up by one. */
export type SessionEvent = { readonly id: string } & EventBody;

/** The first message of a stream of events. */
export interface Hello {
  readonly kind: 'hello';
  /**
   * The version its session speaks (`protocolVersion`): a page reached by a server of another,
   * as one left open over an upgrade is, reads nothing of what follows.
   */
  readonly protocol: number;
  readonly session: string;
  /** Whether what follows goes on from what the page asked after; false drops what the page holds. */
  readonly resumed: boolean;
}

/** Who asked a start the session made: the person at a page, or a stand-in's host half. */
export type StartedBy = 'person' | { readonly standIn: string };
