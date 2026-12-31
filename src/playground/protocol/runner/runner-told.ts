/**
 * What a runner tells its session, and the rules of all the two say to each other
 * (docs/arch/playground.md; what the session asks is runner-turns.ts): the same in
 * a worker thread and in a web worker, as messages a structured clone carries. A time is a number
 * of milliseconds since the Unix epoch and a program's value its canonical JSON text
 * (definition/formats/codec.ts), as in the page's protocol: the runner alone turns each from and
 * to the runtime's (runner/told.ts), so nothing above it converts.
 *
 * - **The session asks, the runner tells.** An ask that is a turn of the program is numbered, and
 *   applied one at a time, each only once nothing is ready. `quiet` says the last one applied, so a
 *   `quiet` already on its way is never taken for the answer to a later ask.
 * - **Every answer takes one path.** What a module gave its call is told (`answered`) and reaches
 *   the program only when the session settles it (`settle`), as a person's does: so the session
 *   alone holds what is held, and paces it.
 * - **The statement record crosses as the run tells it** (`recorded`): a run tells an event a
 *   statement and a page reads a screen of them, so they are turned into what a page reads where
 *   they are read (session/record/), the one thing here that is the runtime's own. A run telling
 *   faster than it is heard is told as its record stands (`recordStands`), bounded in rate and
 *   size (runner/told-record.ts).
 * - **A command and a ping take no turn:** a stand-in's command is its own business, and a ping is
 *   answered by the runner's event loop, so silence to one means its thread is busy.
 * - Types alone.
 */

import type { LogLevel } from '../../../runtime/instance-state.ts';
import type { CallRan } from '../../../runtime/observer/calls-ran.ts';
import type { Delegation } from '../../../runtime/observer/jobs.ts';
import type { RecordEvent, Shown } from '../../../runtime/observer/record.ts';
import type { Site } from '../../../runtime/observer/sites.ts';
import type { TraceLine } from '../../../runtime/observer/traces.ts';
import type { Wait } from '../../../runtime/observer/waits.ts';
import type { StreamState } from '../../record/stream-steps.ts';
import type { JobNamed, RanBy } from '../ran-by.ts';
import type { JsonText } from '../values/json-text.ts';
import type { TimeTold } from '../values/time-told.ts';
import type { PanelPlace } from './panel-place.ts';
import type { Turn } from './runner-turns.ts';

/**
 * How an external call is answered: with a value, the failure its type expects being one (a
 * value of its `Err`), or with a crash, which panics what awaits it.
 */
export type Outcome =
  | { readonly kind: 'value'; readonly json: JsonText }
  | { readonly kind: 'crash'; readonly message: string };

/**
 * Why a start or a context failed: the lines of its trace innermost first, each a source line
 * where it names one. Read from the trace's text once, by the runner; none for a failure no code
 * ran to (a start or a call refused).
 */
export interface Failure {
  readonly message: string;
  readonly trace: readonly TraceLine[];
}

/**
 * A panel a stand-in lists: where it stands on the page, and its page's address, resolved against
 * its host module's.
 */
export interface PanelListed {
  readonly id: string;
  readonly title: string;
  readonly place: PanelPlace;
  readonly page: string;
}

/** A stand-in loaded: a host module's playground part, by the host that listed it. */
export interface StandInLoaded {
  readonly id: string;
  readonly host: string;
  readonly summary: string | undefined;
  readonly panels: readonly PanelListed[];
}

/** How a stand-in's call reads, in its own words (`Base.describe`). */
export interface CallWords {
  readonly title?: string;
  readonly result?: string;
  readonly answeredBy?: string;
  /**
   * Where the page lists it: among the calls unless said; `logs` for one that reads as a line of what the program
   * did (a statement run), in its order among the lines logged; `nowhere` for plumbing of the stand-in's own
   * (a connection opened, a transaction begun), which is no line of the program's and so no stop either.
   */
  readonly listed?: 'calls' | 'logs' | 'nowhere';
  /** It failed in the stand-in's own terms, where the program was given a value (a refusal it may handle). */
  readonly failed?: true;
  /** What the stand-in calls such a call, one of them (a statement): the kind Logs shows of one listed there. */
  readonly noun?: string;
  /** The panel of the stand-in's own that shows the call, by its id: Calls leads there. */
  readonly panel?: string;
}

/** A wait as the runtime tells it (`Wait`), a timer's due time in milliseconds. */
export type WaitTold = TimeTold<Wait>;

/** How a start ended; `value` is what it gave, as its record shows one. */
export type StartEnd =
  | { readonly kind: 'finished'; readonly value: Shown | undefined }
  | ({ readonly kind: 'failed' } & Failure)
  | { readonly kind: 'unsettled' };

/** Where a context stands by a commit. */
export type ContextState =
  | { readonly kind: 'ready' | 'waiting' | 'finished' }
  | ({ readonly kind: 'panicked' | 'terminated' } & Failure);

/**
 * What a stand-in's host half asks of the program (`Base.app`), which the session makes: a turn
 * of its kind but for what the session alone gives one, a start's name and whether a call makes
 * its context.
 */
type AppRequest =
  | Omit<Extract<Turn, { kind: 'start' }>, 'name'>
  | Omit<Extract<Turn, { kind: 'call' }>, 'makes'>;

/** A log record as it crosses: its fields as JSON text. */
export interface LogTold {
  readonly by: RanBy;
  readonly level: LogLevel;
  readonly message: string;
  readonly fields: JsonText;
  readonly site: Site | undefined;
  /**
   * How many events the record of `by`'s stream had been told as it was written (runtime
   * `LogRecord.recorded`); none where no record is kept of it.
   */
  readonly recorded: number | undefined;
}

export type Told =
  | { readonly kind: 'pong' }
  /** The runner's own failure: nothing more comes of it. */
  | { readonly kind: 'failed'; readonly message: string }
  /**
   * The modules are loaded and each stand-in connected. `unanswered` are the synchronous externs no
   * module implements, and `refusals` what is wrong with a module or what a `connect` threw:
   * either refuses every start.
   */
  | {
      readonly kind: 'loaded';
      readonly standIns: readonly StandInLoaded[];
      /** Each extern a module implements, to the host that listed the module. */
      readonly implementers: Readonly<Record<string, string>>;
      readonly unanswered: readonly string[];
      readonly refusals: readonly string[];
    }
  | { readonly kind: 'published'; readonly standIn: string; readonly state: unknown }
  | { readonly kind: 'needsPerson'; readonly standIn: string; readonly open: boolean }
  | {
      readonly kind: 'commanded';
      readonly id: number;
      readonly answer:
        | { readonly kind: 'done'; readonly result: unknown }
        | { readonly kind: 'threw'; readonly message: string };
    }
  /** A stand-in asks for a start or a call into a context. */
  | { readonly kind: 'requested'; readonly standIn: string; readonly request: AppRequest }
  /** An external call was made. `waits` says it gives a future, so it can be held. */
  | {
      readonly kind: 'called';
      readonly call: number;
      readonly key: string;
      readonly arguments: JsonText;
      /**
       * Whose code made it: a start's live code, a context's own, or a job's, whose `delegate`
       * `delegated` tells.
       */
      readonly by: RanBy;
      readonly site: Site | undefined;
      /** The author's own line that led to it in the run making it (runtime `HostCall.authorSite`). */
      readonly authorSite: Site | undefined;
      readonly waits: boolean;
      /**
       * The future it fills, by its id in the run that made the call: what a wait of `by` on it and
       * a recorded future of it name the call by. None for a call that gives no future.
       */
      readonly fills: number | undefined;
    }
  | { readonly kind: 'described'; readonly call: number; readonly words: CallWords }
  /** A call left for the person: by its stand-in, or having no module. */
  | { readonly kind: 'held'; readonly call: number }
  /** The program let go of a call: nobody waits for its answer any more. */
  | { readonly kind: 'withdrawn'; readonly call: number }
  /** A module's result of a call, not yet let through, but a synchronous one's, which it was. */
  | { readonly kind: 'answered'; readonly call: number; readonly outcome: Outcome }
  /** A context delegated a job, told as the segment that did commits. */
  | ({ readonly kind: 'delegated' } & Delegation)
  /**
   * A context committed; `own: false` is the runtime's bookkeeping. `calls` is what the calls into
   * it did in the segment, in order: each that began, each that returned, its value as the
   * context's record shows one (runtime `CallRan`).
   */
  | {
      readonly kind: 'committed';
      readonly instance: string;
      readonly parent: RanBy | undefined;
      readonly own: boolean;
      readonly state: ContextState;
      readonly waits: readonly WaitTold[];
      readonly calls: readonly CallRan[];
      readonly open: number;
    }
  /** Where the calls of live code wait now: a start's own, or those of a job a start serves. */
  | { readonly kind: 'waiting'; readonly of: RanBy; readonly waits: readonly WaitTold[] }
  /**
   * A job's live code began, in the start `by` serving it, or is over (runtime `JobLife`): it
   * `returned` what it was delegated for, `failed` by a panic of its own code, which fails its start next, or was
   * `stopped`, let go of unanswered or its start ended.
   */
  | {
      readonly kind: 'served';
      readonly job: JobNamed;
      readonly life:
        | { readonly kind: 'began'; readonly by: string }
        | {
            readonly kind: 'ended';
            readonly how: 'returned' | 'stopped' | { readonly failed: Failure };
          };
    }
  | { readonly kind: 'logged'; readonly records: readonly LogTold[] }
  /**
   * What the runs of `of` told their statement record since it was last told, in order: always
   * before anything else told after them, so what a commit or a wait says is of a record heard.
   */
  | { readonly kind: 'recorded'; readonly of: RanBy; readonly events: readonly RecordEvent[] }
  /**
   * The statement record of `of`'s runs as it stands, whole, in place of the events since it was
   * last told: they told more than is kept before they could be told (runner/told-record.ts).
   */
  | { readonly kind: 'recordStands'; readonly of: RanBy; readonly state: StreamState }
  /**
   * A start ended; the run goes on. The run serving the contexts (`Turn`'s `serve`) is told by
   * its name as it fails, which a job's panic alone does.
   */
  | { readonly kind: 'ended'; readonly start: string; readonly end: StartEnd }
  /** A call into a context ended (`call`), by its id. */
  | {
      readonly kind: 'returned';
      readonly id: string;
      readonly end:
        | { readonly kind: 'returned'; readonly json: JsonText }
        | { readonly kind: 'panicked'; readonly message: string }
        | { readonly kind: 'unanswered' };
    }
  /**
   * Nothing is ready: every turn up to `after` was applied, and only an ask or a module moves the
   * program on. The timers that wait are no telling of its own: they are read off what stands
   * awaited (history/waits-stood.ts).
   */
  | {
      readonly kind: 'quiet';
      readonly after: number;
      readonly running: readonly string[];
    };
