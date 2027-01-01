/**
 * The starts, contexts and jobs of a run, as its session keeps them (docs/arch/playground.md, The
 * run): each with its state, where it waits, and a context's parent; and what each change of
 * them tells as moments (moments.ts).
 *
 * - **Three kinds on one map,** each by its stream's name: a start is live code, told by the
 *   session as it starts it, by where its calls wait and by its end; a context is told by its
 *   commits, the runtime's bookkeeping among them, which is no save; a job is live code a context
 *   delegated, each attempt of it told as a start serves it (`served`), by where its calls wait
 *   and by its end. One name may be a start's and a context's (protocol/ran-by.ts), and their
 *   streams' names differ.
 * - **Whatever ends one, it ends one way** (`#end`): how it stands from then, the waits it keeps
 *   and the wait it ended at are said together, to the page and to the moments alike.
 * - **A context whose call returned rests,** for the next call: its commit says the call returned
 *   and what (runtime `Commit.calls`), so it stands `returned` with that value until a call into
 *   it begins; `resting` where it waits on nothing and no return was told. Neither holds a run
 *   open. One whose commit says a call into it is still open (runtime `Commit.open`) runs, though
 *   the runtime says it waits and names no wait: the std finishes the call under an await of its
 *   own (a block's of its one call), which is no wait of the person's.
 * - **What a run's end leaves open is told as it ends** (`runEnded`), standing on what it
 *   awaited: a start or a job not over is `unsettled`, its waits kept as a context left open keeps
 *   its own.
 * - **A crash is told in the order it happened across streams:** let through to a call a job
 *   made, it failed that job, then the context awaiting the job, which the runtime, whose live
 *   code panicked, tells of the start alone. So each is told failed before the start that awaited
 *   the context, which is then answered by a context that is over, and failed.
 * - **A job's own panic fails the job alone,** with the failure its end carries: its context
 *   stands as it stood, since whoever serves the context next runs the job again.
 * - **A crash fails what it came into where that waited** (waits-heard.ts `waitFailedAt`), each
 *   told failed at that wait's line, its error naming the wait's frame, as a wait names its own.
 * - **How each stands is derived here and nowhere else:** every change tells the moments how it
 *   left its stream (`Stood.as`), which they tell a page looking back (moments.ts).
 * - **Its waits are kept as heard** (waits-heard.ts), and told a page from that: the context is
 *   told again as a call of its job changes, its wait on the job being on that call.
 */

import type { Shown } from '../../../runtime/observer/record.ts';
import type { WaitCause } from '../../../runtime/observer/waits.ts';
import { type Awaiting, waitStoodOn } from '../../history/waits-stood.ts';
import type { Awaited, WaitShown } from '../../protocol/awaited.ts';
import type { EventBody, EventOf, StartedBy } from '../../protocol/page-events.ts';
import {
  type JobNamed,
  type RanBy,
  ranOfStanding,
  sameRan,
  sameTrack,
  streamOf,
  trackOf,
} from '../../protocol/ran-by.ts';
import type { RecordedValue } from '../../protocol/record/record-protocol.ts';
import type { StartEnd, Told, WaitTold } from '../../protocol/runner/runner-told.ts';
import type { TimeTold } from '../../protocol/values/time-told.ts';
import type { Calls, Crashed } from './calls.ts';
import type { Moments, Ran, StoodAs, WaitHeard } from './moments.ts';
import {
  begun,
  contextStanding,
  ending,
  failedIn,
  moved,
  returnedWith,
  startEnded,
} from './standing-told.ts';
import { isDone, isOver, type Kept, type KeptOf } from './streams-kept.ts';
import { awaitedBy, heardNow, waitFailedAt, waitShown } from './waits-heard.ts';

type Committed = Extract<Told, { kind: 'committed' }>;
type JobLife = Extract<Told, { kind: 'served' }>['life'];

interface Seams {
  readonly emit: (event: EventBody) => void;
  readonly now: () => number;
  readonly calls: Calls;
  readonly moments: Moments;
  /** The stand-in whose module implements the extern `key`, if one does. */
  readonly standInOf: (key: string) => string | undefined;
  /** `value`, which the runs of `of` showed, as a page reads it (the record's `shown`). */
  readonly shown: (of: RanBy, value: Shown | undefined) => RecordedValue | undefined;
  /** The function a call of the function numbered `started` calls, by name. */
  readonly functionCalled: (started: number) => string;
}

/** `by`, and where it is a job the context awaiting it: whom a job's call changes or fails. */
const withItsContext = (by: RanBy): readonly RanBy[] => ('job' in by ? [by, trackOf(by)] : [by]);

/** How a stream's end is told beside how it stands from it. */
interface Ending {
  /** The wait it ended at, where its end came as it waited. */
  readonly at?: WaitTold | undefined;
  /** The waits it keeps: those of one that ended with its work open. */
  readonly heard?: readonly WaitHeard[];
  /** What ran in it as it ended. */
  readonly ran?: readonly Ran[];
}

export class StartsAndContexts {
  readonly #seams: Seams;
  /** Every start, context and job, by its stream's name. */
  readonly #streams = new Map<string, Kept>();

  /** What each context and each job runs, by its stream, as its record said (../record/statement-record.ts). */
  readonly #running = new Map<string, Pick<EventOf<'context'>, 'function' | 'inputs'>>();
  /** Who asked the start that makes each context a start of the session's makes. */
  readonly #startedBy = new Map<string, StartedBy>();

  constructor(seams: Seams) {
    this.#seams = seams;
  }

  /** Whether nothing goes on: every start and job ended, and every context ended or rests. */
  get allAtRest(): boolean {
    return [...this.#streams.values()].every(isDone);
  }

  /** Whether a context still goes on. */
  get anyContextGoing(): boolean {
    return [...this.#streams.values()].some((kept) => kept.kind === 'context' && !isDone(kept));
  }

  /** Whether the context `name` stands at rest or is over. */
  isAtRest(name: string): boolean {
    return this.isDone({ context: name });
  }

  /** Whether nothing more runs of `of` by itself: it ended, or rests. */
  isDone(of: RanBy): boolean {
    const known = this.#of(of);
    return known !== undefined && isDone(known);
  }

  /** Whether the start `name` is the one of the program's `main`. */
  readonly isMain = (name: string): boolean => {
    const known = this.#of({ start: name });
    return known?.kind === 'start' && known.isMain;
  };

  /** The job that failed of those the live run named `by` served; none where none did. */
  jobFailedIn(by: string): RanBy | undefined {
    const failed = [...this.#streams.values()].find(
      (kept) => kept.kind === 'job' && kept.by === by && kept.state === 'failed',
    );
    return failed && ranOfStanding(failed);
  }

  /** Every start, context and job with what it waits for now. */
  get awaiting(): readonly Awaiting[] {
    return [...this.#streams.values()].map((kept) => {
      const of = ranOfStanding(kept);
      return { of, waits: this.awaitedBy(of) };
    });
  }

  /** What `of` waits for now. */
  awaitedBy(of: RanBy): readonly Awaited[] {
    return (this.#of(of)?.heard ?? []).map(({ wait }) => this.awaited(of, wait));
  }

  /** What of the program made the context `name`, as its commits said; none of one no code made. */
  madeBy(name: string): RanBy | undefined {
    return this.#context(name)?.parent;
  }

  #of(of: RanBy): Kept | undefined {
    return this.#streams.get(streamOf(of));
  }

  started(name: string, called: string, isMain: boolean): void {
    this.#set({ kind: 'start', name, function: called, isMain, state: 'running', heard: [] });
    this.#seams.moments.stood({ start: name }, { ...begun, runs: true, as: { state: 'running' } });
  }

  /** A start `by` asked is to make the context `name`: said of it once it is known. */
  contextStartedBy(name: string, by: StartedBy): void {
    this.#startedBy.set(name, by);
  }

  /** The start `name` ended as `end` says. */
  ended(name: string, end: StartEnd): void {
    const by = { start: name };
    const known = this.#of(by);
    if (known === undefined || isOver(known)) {
      return;
    }
    const returned = end.kind === 'finished' ? this.#seams.shown(by, end.value) : undefined;
    const crashed = end.kind === 'failed' ? this.#seams.calls.crashed : undefined;
    // In the order it happened: what the crash came into failed before the start awaiting it.
    this.#crashedInto(crashed);
    // What ended with its work open stands on what it awaited (the banner).
    const heard = end.kind === 'unsettled' ? known.heard : [];
    this.#end(by, known, startEnded(end, returned), {
      at:
        crashed === undefined
          ? waitStoodOn(heard.map(({ wait }) => wait))
          : this.#failedAt(by, known.heard, crashed),
      heard,
      ran: end.kind === 'finished' ? [returnedWith(returned)] : [],
    });
  }

  /** `known`, which `by` names, ended standing as `as`: the one way a stream ends (the banner). */
  #end(by: RanBy, known: Kept, as: StoodAs, { at, heard = [], ran = [] }: Ending): void {
    const { returned: _, error: __, ...named } = known;
    const stood = failedIn(as, at);
    this.#set({ ...named, ...stood, heard });
    this.#seams.moments.stood(by, {
      ...moved(known.heard, heard),
      ran,
      runs: false,
      saved: false,
      as: stood,
      ...ending(stood, at),
    });
  }

  /** The call that was to make the context `name` was refused as `message` says: it never ran. */
  neverBegan(name: string, message: string): void {
    const by = { context: name };
    if (this.#of(by) !== undefined) {
      return;
    }
    const as = { state: 'failed', error: { message, trace: [] } } as const;
    this.#set({ kind: 'context', name, parent: undefined, ...as, heard: [] });
    this.#seams.moments.stood(by, { ...begun, as, ...ending(as) });
  }

  /** A context committed: where it stands and waits, and the moments that took it there. */
  committed({ instance: name, parent, state, waits, own, calls, open }: Committed): void {
    const by = { context: name };
    const known = this.#context(name);
    const crashed = this.#seams.calls.crashed?.by;
    const isCrashed = crashed !== undefined && sameTrack(crashed, by);
    if (known?.state === 'failed' && (isCrashed || state.kind === 'terminated')) {
      // It failed, once. One an isolation ends commits its panic, then its termination; one a crash
      // failed may be served its job again by another start, before its run ends.
      return;
    }
    const { shown, functionCalled } = this.#seams;
    const ran: Ran[] = calls.map((call) =>
      call.kind === 'began'
        ? { kind: 'called', function: functionCalled(call.function) }
        : returnedWith(shown(by, call.value)),
    );
    if (known === undefined) {
      // What makes a context began it: its first call, where one did.
      ran.splice(0, ran[0]?.kind === 'called' ? 1 : 0, { kind: 'began' });
    }
    const heard = heardNow(known?.heard ?? [], waits, this.#seams.now());
    const standing = contextStanding(
      state,
      { waits: heard.length > 0, open: open > 0 },
      ran,
      known,
    );
    this.#set({ kind: 'context', name, parent: parent ?? known?.parent, ...standing, heard });
    this.#seams.moments.stood(by, {
      ran,
      runs: standing.state === 'running',
      ...moved(known?.heard ?? [], heard),
      saved: own,
      as: standing,
      ...ending(standing),
    });
  }

  /**
   * The run ended, a crash let through to the call `crashed` having ended it where one did: what
   * it left open is told (the banner).
   */
  runEnded(crashed: Crashed | undefined): void {
    this.#crashedInto(crashed);
    // A job before the start that served it, as it ended before its start did.
    const open = [...this.#streams.values()].filter((kept) => !isOver(kept));
    for (const kept of open) {
      if (kept.kind === 'job') {
        this.#stopped(ranOfStanding(kept), kept);
      }
    }
    for (const kept of open) {
      if (kept.kind === 'start') {
        this.ended(kept.name, { kind: 'unsettled' });
      }
    }
  }

  /**
   * The job whose live code made the call `crashed` was let through to failed by it, then the
   * context awaiting that job, each where it is not over; a context's own call fails it alone.
   */
  #crashedInto(crashed: Crashed | undefined): void {
    if (crashed === undefined) {
      return;
    }
    for (const by of withItsContext(crashed.by)) {
      const known = this.#of(by);
      if (known !== undefined && known.kind !== 'start' && !isOver(known)) {
        this.#end(
          by,
          known,
          { state: 'failed', error: { message: crashed.message, trace: [] } },
          { at: this.#failedAt(by, known.heard, crashed) },
        );
      }
    }
  }

  /** An attempt of a job began in the start serving it, or is over (runner-told.ts `served`). */
  served(job: JobNamed, life: JobLife): void {
    const by = { job };
    if (life.kind === 'began') {
      const delegatedAt = this.#seams.calls.delegatedAt(job.context, job.number);
      this.#set({ kind: 'job', ...job, by: life.by, delegatedAt, state: 'running', heard: [] });
      this.#seams.moments.stood(by, { ...begun, runs: true, as: { state: 'running' } });
      return;
    }
    const known = this.#of(by);
    const { crashed } = this.#seams.calls;
    if (known === undefined || isOver(known)) {
      return;
    }
    if (sameRan(crashed?.by, by)) {
      this.#crashedInto(crashed);
    } else if (life.how === 'returned') {
      this.#end(by, known, { state: 'returned' }, { ran: [returnedWith(undefined)] });
    } else if (life.how === 'stopped') {
      // Let go of as its run goes on: no wait of it stands any more, a timer least of all.
      this.#stopped(by, known, []);
    } else {
      this.#end(by, known, startEnded({ kind: 'failed', ...life.how.failed }, undefined), {});
    }
  }

  /**
   * `known`, live code `by` names, ended with its work open, standing on what it awaited: the
   * waits `kept` are those its run's end left open, none where the run goes on without it.
   */
  #stopped(by: RanBy, known: Kept, kept: readonly WaitHeard[] = known.heard): void {
    const at = waitStoodOn(known.heard.map(({ wait }) => wait));
    this.#end(by, known, { state: 'unsettled' }, { at, heard: kept });
  }

  /**
   * Whose timers fire as one with those of `of` (runtime `WorldTimers.fire`): a context's alone,
   * a start's with those of every job it serves, since their live code is one run's.
   */
  firedWith(of: RanBy): readonly RanBy[] {
    const known = this.#of(of);
    if (known === undefined || known.kind === 'context') {
      return [of];
    }
    const start = known.kind === 'job' ? known.by : known.name;
    const jobs = [...this.#streams.values()].filter(
      (kept) => kept.kind === 'job' && kept.by === start && !isOver(kept),
    );
    return [{ start }, ...jobs.map(ranOfStanding)];
  }

  /** Where the calls of the live code of `of` wait now: a start's own, or a job's. */
  waiting(of: RanBy, waits: readonly WaitTold[]): void {
    const known = this.#of(of);
    if (known === undefined || isOver(known)) {
      return;
    }
    const heard = heardNow(known.heard, waits, this.#seams.now());
    const as = { state: waits.length === 0 ? 'running' : 'waiting' } as const;
    this.#set({ ...known, ...as, heard });
    this.#seams.moments.stood(of, {
      ran: [],
      runs: waits.length === 0,
      ...moved(known.heard, heard),
      saved: false,
      as,
    });
  }

  /** The context or the job `of` runs `called`, given `inputs`: said with it from now, known or not yet. */
  runs(of: RanBy, called: string, inputs: readonly RecordedValue[] | undefined): void {
    this.#running.set(streamOf(of), {
      function: called,
      ...(inputs === undefined ? {} : { inputs }),
    });
    const known = this.#of(of);
    if (known !== undefined) {
      this.#set(known);
    }
  }

  /**
   * A call `by` made was made or changed: whoever may wait on it is told again, its waits as they
   * stand now; a job's call is its context's to await too.
   */
  callChanged(by: RanBy): void {
    for (const each of withItsContext(by)) {
      const known = this.#of(each);
      if (known !== undefined && known.heard.length > 0) {
        this.#set(known);
      }
    }
  }

  #failedAt(by: RanBy, heard: readonly WaitHeard[], crashed: Crashed): WaitTold | undefined {
    return waitFailedAt(by, heard, crashed, (wait) => this.awaited(by, wait));
  }

  /** The context `name` as kept; none where none of that name is known. */
  #context(name: string): KeptOf<'context'> | undefined {
    const known = this.#of({ context: name });
    return known?.kind === 'context' ? known : undefined;
  }

  #set(kept: Kept): void {
    const { heard, ...standing } = kept;
    const by = ranOfStanding(kept);
    this.#streams.set(streamOf(by), kept);
    const waits = heard.map((each) => this.shown(by, each));
    if (kept.kind === 'start') {
      this.#seams.emit({ ...standing, waits } as EventOf<'start'>);
      return;
    }
    const runs = this.#running.get(streamOf(by));
    if (kept.kind === 'job') {
      this.#seams.emit({ ...standing, ...runs, waits } as EventOf<'job'>);
      return;
    }
    const startedBy = this.#startedBy.get(kept.name);
    const said = { ...runs, ...(startedBy === undefined ? {} : { startedBy }) };
    this.#seams.emit({ ...standing, ...said, waits } as EventOf<'context'>);
  }

  /** What `by` awaits by `cause`, as a page is told it (waits-heard.ts `awaitedBy`). */
  awaited(by: RanBy, cause: TimeTold<WaitCause>): Awaited {
    return awaitedBy(by, cause, this.#seams);
  }

  /** The wait `heard` of `by`, as a page is told it. */
  shown(by: RanBy, heard: WaitHeard): WaitShown {
    return waitShown(this.awaited(by, heard.wait), heard);
  }
}
