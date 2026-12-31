/**
 * The starts and contexts of a run, as its session keeps them (docs/arch/playground.md, The
 * run): each with its state, where it waits, and a context's parent; and what each change of
 * them tells as moments (moments.ts).
 *
 * - **Two kinds on one map,** each by its stream's name: a start is live code, told by the session
 *   as it starts it, by where its calls wait and by its end; a context is told by its commits, the
 *   runtime's bookkeeping among them, which is no save. One name may be a start's and a context's
 *   (protocol/ran-by.ts), and their streams' names differ.
 * - **Whatever ends one, it ends one way** (`#end`): how it stands from then, the waits it keeps
 *   and the wait it ended at are said together, to the page and to the moments alike.
 * - **A context whose call returned rests,** for the next call: its commit says the call returned
 *   and what (runtime `Commit.calls`), so it stands `returned` with that value until a call into
 *   it begins; `resting` where it waits on nothing and no return was told. Neither holds a run
 *   open. One whose commit says a call into it is still open (runtime `Commit.open`) runs, though
 *   the runtime says it waits and names no wait: the std finishes the call under an await of its
 *   own (a block's of its one call), which is no wait of the person's.
 * - **What a run's end leaves open is told as it ends** (`runEnded`), standing on what it
 *   awaited: a start not over is `unsettled` at its wait, its waits kept as a context left open
 *   keeps its own, never at its record's last step, which may be a job's.
 * - **A crash is told in the order it happened across streams:** let through to a call a
 *   context's job made, it failed that context's stretch, which the runtime, whose live code
 *   panicked, tells of the start alone. So the context is told failed before the start that
 *   awaited it, which is then answered by a context that is over, and failed.
 * - **A crash fails what it came into where that waited** (`#failedAt`): the context at its wait
 *   on the job, the start whose live code served the job at its wait on that context, else the
 *   wait it stood on (../../history/waits-stood.ts). Each is told failed at that wait's line, its
 *   error naming the wait's frame, as a wait names its own: a start's stream holds its contexts'
 *   jobs too, so its last step is whichever ran last.
 * - **How each stands is derived here and nowhere else:** every change tells the moments how it
 *   left its stream (`Stood.as`), which they tell a page looking back (moments.ts).
 * - **A wait carries no time** as the runtime tells it, so it is stamped when first heard, and
 *   keeps that time while the same wait is told again.
 * - **A wait told `other` and then with its cause, from the same frame at the same line, is one
 *   wait:** a live run is told waiting before the context it called into is known.
 * - **A wait on a call** names the call it is on and the stand-in whose module implements it,
 *   which is the panel it belongs to. A wait on a delegated job is on the call that job's live
 *   code made, known only once that call is: its waits are told again then (`callChanged`).
 */

import type { Shown } from '../../../runtime/observer/record.ts';
import type { WaitCause } from '../../../runtime/observer/waits.ts';
import { type Awaiting, waitStoodOn } from '../../history/waits-stood.ts';
import {
  type Awaited,
  callAwaited,
  type TimerSet,
  type WaitShown,
} from '../../protocol/awaited.ts';
import type { EventBody, EventOf, Standing } from '../../protocol/page-events.ts';
import { type RanBy, type StartedBy, streamOf } from '../../protocol/ran-by.ts';
import type { RecordedValue } from '../../protocol/record/record-protocol.ts';
import type { StartEnd, Told, WaitTold } from '../../protocol/runner/runner-told.ts';
import type { TimeTold } from '../../protocol/time-told.ts';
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

type Committed = Extract<Told, { kind: 'committed' }>;

interface Seams {
  readonly emit: (event: EventBody) => void;
  readonly now: () => number;
  readonly calls: Calls;
  readonly moments: Moments;
  /** The stand-in whose module implements the extern `key`, if one does. */
  readonly standInOf: (key: string) => string | undefined;
  /** `value`, which the runs of `of` showed, as a page reads it (the record's `shown`). */
  readonly shown: (of: RanBy, value: Shown | undefined) => RecordedValue | undefined;
  /** Where and when the timer `timer` of `of` was made, where its record told. */
  readonly timerSet: (of: RanBy, timer: number) => TimerSet | undefined;
  /** The function a call of the function numbered `started` calls, by name. */
  readonly functionCalled: (started: number) => string;
}

/** A start or a context as it stands, without its waits, which are kept as heard. */
type KeptOf<Kind extends 'start' | 'context'> = Omit<EventOf<Kind>, 'waits'> & {
  readonly heard: readonly WaitHeard[];
};

type Kept = KeptOf<'start'> | KeptOf<'context'>;

const ranBy = (kept: Kept): RanBy =>
  kept.kind === 'start' ? { start: kept.name } : { context: kept.name };

const sameCause = (first: WaitTold, second: WaitTold) =>
  JSON.stringify(first) === JSON.stringify(second);

const placeOf = ({ site, waypoint, frame }: WaitTold) => JSON.stringify([site, waypoint, frame]);

/** Whether `told` is the wait `heard`, its cause known since (the banner). */
const isKnownBetter = (heard: WaitTold, told: WaitTold) =>
  heard.kind === 'other' && placeOf(heard) === placeOf(told);

const isOver = ({ state }: Pick<Standing, 'state'>) =>
  state === 'returned' || state === 'failed' || state === 'unsettled';

/** Whether a context is over, or stands at rest until a call comes. */
const rests = (context: Pick<Standing, 'state'>) => isOver(context) || context.state === 'resting';

/** Whether nothing more runs of `kept` by itself: a start ended, a context ended or at rest. */
const isDone = (kept: Kept) => (kept.kind === 'start' ? isOver(kept) : rests(kept));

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
  /** Every start and context, by its stream's name. */
  readonly #streams = new Map<string, Kept>();
  /** What each context runs, as its record said (../record/statement-record.ts). */
  readonly #running = new Map<string, Pick<EventOf<'context'>, 'function' | 'input'>>();
  /** Who asked the start that makes each context a start of the session's makes. */
  readonly #startedBy = new Map<string, StartedBy>();

  constructor(seams: Seams) {
    this.#seams = seams;
  }

  /** Whether nothing goes on: every start ended, and every context ended or rests. */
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

  /** Every start and context with what it waits for now. */
  get awaiting(): readonly Awaiting[] {
    return [...this.#streams.values()].map((kept) => {
      const of = ranBy(kept);
      return { of, waits: this.awaitedBy(of) };
    });
  }

  /** What `of` waits for now. */
  awaitedBy(of: RanBy): readonly Awaited[] {
    return (this.#of(of)?.heard ?? []).map(({ wait }) => this.awaited(of, wait));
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
    // In the order it happened: the context the crash came into failed before the start awaiting it.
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
    if (known?.state === 'failed' && crashed !== undefined && streamOf(crashed) === streamOf(by)) {
      // A crash failed it, and its run ends: another start may serve its job again before that,
      // and what it commits then is nothing. It failed, once.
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
    const heard = this.#heard(known?.heard ?? [], waits);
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
    for (const kept of [...this.#streams.values()]) {
      if (kept.kind === 'start' && !isOver(kept)) {
        this.ended(kept.name, { kind: 'unsettled' });
      }
    }
  }

  /** The context whose job made the call `crashed` was let through to failed by it, where it is not over. */
  #crashedInto(crashed: Crashed | undefined): void {
    const known = crashed && this.#of(crashed.by);
    if (known?.kind === 'context' && crashed !== undefined && !isOver(known)) {
      this.#end(
        crashed.by,
        known,
        { state: 'failed', error: { message: crashed.message, trace: [] } },
        { at: this.#failedAt(crashed.by, known.heard, crashed) },
      );
    }
  }

  /** Where the calls of the start `name` wait now. */
  waiting(name: string, waits: readonly WaitTold[]): void {
    const known = this.#of({ start: name });
    if (known === undefined || isOver(known)) {
      return;
    }
    const heard = this.#heard(known.heard, waits);
    const as = { state: waits.length === 0 ? 'running' : 'waiting' } as const;
    this.#set({ ...known, ...as, heard });
    this.#seams.moments.stood(
      { start: name },
      { ran: [], runs: waits.length === 0, ...moved(known.heard, heard), saved: false, as },
    );
  }

  /** The context `name` runs `called`, given `input` first: said with it from now, known or not yet. */
  contextRuns(name: string, called: string, input: RecordedValue | undefined): void {
    this.#running.set(name, { function: called, ...(input === undefined ? {} : { input }) });
    const known = this.#context(name);
    if (known !== undefined) {
      this.#set(known);
    }
  }

  /** A call `by` may wait on was made or changed: it is told again, its waits as they stand now. */
  callChanged(by: RanBy): void {
    const known = this.#of(by);
    if (known !== undefined && known.heard.length > 0) {
      this.#set(known);
    }
  }

  /**
   * `waits` as heard now: each that stood before is the wait it was, keeping when it first was,
   * its cause as told now.
   */
  #heard(before: readonly WaitHeard[], waits: readonly WaitTold[]): readonly WaitHeard[] {
    const since = this.#seams.now();
    return waits.map((wait) => {
      const stood = before.find(
        (heard) => sameCause(heard.wait, wait) || isKnownBetter(heard.wait, wait),
      );
      if (stood === undefined) {
        return { wait, since };
      }
      stood.wait = wait;
      return stood;
    });
  }

  /**
   * The wait among `heard`, those `by` stood on, that `crashed` came into: the one on the call it
   * was let through to, else on the context whose job made that call, else the one it stood on,
   * since what failed as it waited failed where it stood.
   */
  #failedAt(
    by: RanBy,
    heard: readonly WaitHeard[],
    { call, by: made }: Crashed,
  ): WaitTold | undefined {
    const context = 'context' in made ? made.context : undefined;
    const waits = heard.map(({ wait }) => wait);
    return (
      waits.find((wait) => callAwaited(this.awaited(by, wait)) === call) ??
      waits.find((wait) => wait.kind === 'instance' && wait.instance === context) ??
      waitStoodOn(waits)
    );
  }

  /** The context `name` as kept; none where none of that name is known. */
  #context(name: string): KeptOf<'context'> | undefined {
    const known = this.#of({ context: name });
    return known?.kind === 'context' ? known : undefined;
  }

  #set(kept: Kept): void {
    const { heard, ...standing } = kept;
    const by = ranBy(kept);
    this.#streams.set(streamOf(by), kept);
    const waits = heard.map((each) => this.shown(by, each));
    const runs = kept.kind === 'context' ? this.#running.get(kept.name) : undefined;
    const startedBy = kept.kind === 'context' ? this.#startedBy.get(kept.name) : undefined;
    const said = { ...runs, ...(startedBy === undefined ? {} : { startedBy }) };
    this.#seams.emit({ ...standing, ...said, waits } as EventOf<'start'> | EventOf<'context'>);
  }

  /**
   * What `by` awaits by `cause`, as a page is told it: a wait's, or a future's a variable holds.
   * A call is the one filling the future awaited, or its job's.
   */
  awaited(by: RanBy, cause: TimeTold<WaitCause>): Awaited {
    const { calls, standInOf } = this.#seams;
    switch (cause.kind) {
      case 'timer':
        return { kind: 'timer', timer: cause.future, until: cause.until };
      case 'instance':
        return { kind: 'instance', instance: cause.instance };
      case 'call':
      case 'job': {
        const call =
          cause.kind === 'call' ? calls.filling(by, cause.future) : calls.madeByJob(by, cause.job);
        const standIn = call === undefined ? undefined : standInOf(call.key);
        return {
          kind: cause.kind,
          ...(call === undefined ? {} : { call: call.call }),
          ...(standIn === undefined ? {} : { standIn }),
        };
      }
      default:
        return { kind: 'other' };
    }
  }

  /** The wait `heard` of `by`, as a page is told it. */
  shown(by: RanBy, { wait, since }: WaitHeard): WaitShown {
    const set = wait.kind === 'timer' ? this.#seams.timerSet(by, wait.future) : undefined;
    return {
      ...this.awaited(by, wait),
      since,
      site: wait.site,
      waypoint: wait.waypoint,
      ...(wait.frame === undefined ? {} : { frame: wait.frame }),
      ...(set === undefined ? {} : { set }),
    };
  }
}
