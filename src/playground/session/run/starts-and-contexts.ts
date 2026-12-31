/**
 * The starts and contexts of a run, as its session keeps them (docs/arch/playground.md, The
 * run): each with its state, where it waits, and a context's parent; and what each change of
 * them tells as moments (moments.ts).
 *
 * - **Two kinds, kept apart:** a start is live code, told by the session as it starts it, by where
 *   its calls wait and by its end; a context is told by its commits, the runtime's bookkeeping
 *   among them, which is no save. One name may be a start's and a context's (protocol/ran-by.ts).
 * - **A context whose call returned rests,** for the next call: its commit says the call returned
 *   and what (runtime `Commit.calls`), so it stands `returned` with that value until a call into
 *   it begins; `resting` where it waits on nothing and no return was told. Neither holds a run
 *   open. One whose commit says a call into it is still open (runtime `Commit.open`) runs, though
 *   the runtime says it waits and names no wait: the std finishes the call under an await of its
 *   own (a block's of its one call), which is no wait of the person's.
 * - **What a run's end leaves open is told as it ends** (`runEnded`), standing on what it
 *   awaited: a start not over is `unsettled` at its wait, its waits kept as a context left open
 *   keeps its own, never at its record's last step, which may be a job's. A crash let through to a call a context's job made failed that context's
 *   stretch, which the runtime, whose live code panicked, tells of the start alone.
 * - **A crash fails what it came into where that waited** (`#failedAt`): the context at its wait
 *   on the job, the start whose live code served the job at its wait on that context. Each is
 *   told failed at that wait's line, its error naming the wait's frame, as a wait names its own:
 *   a start's stream holds its contexts' jobs too, so its last step is whichever ran last.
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
import { traceLines } from '../../../runtime/observer/traces.ts';
import type { WaitCause } from '../../../runtime/observer/waits.ts';
import { callAwaited } from '../../history/person-awaited.ts';
import type { Awaited, TimerSet, WaitShown } from '../../protocol/awaited.ts';
import type { EventBody, EventOf, Standing } from '../../protocol/page-events.ts';
import type { RanBy, StartedBy, TimerNamed } from '../../protocol/ran-by.ts';
import type { RecordedValue } from '../../protocol/record/record-protocol.ts';
import type { ContextState, StartEnd, Told, WaitTold } from '../../protocol/runner/runner-told.ts';
import type { TimeTold } from '../../protocol/time-told.ts';
import type { Calls, Crashed } from './calls.ts';
import type { Moments, Ran, Stood, StoodAs, WaitHeard } from './moments.ts';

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
  /** Where and when the timer of `of` due at `at` was made, where its record told. */
  readonly timerSet: (of: RanBy, at: number) => TimerSet | undefined;
  /** The function a call of the function numbered `started` calls, by name. */
  readonly functionCalled: (started: number) => string;
}

/** A start or a context as it stands, without its waits, which are kept as heard. */
type Kept<Kind extends 'start' | 'context'> = Omit<EventOf<Kind>, 'waits'> & {
  readonly heard: readonly WaitHeard[];
};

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

export class StartsAndContexts {
  readonly #seams: Seams;
  readonly #starts = new Map<string, Kept<'start'>>();
  readonly #contexts = new Map<string, Kept<'context'>>();
  /** What each context runs, as its record said (../record/statement-record.ts). */
  readonly #running = new Map<string, Pick<EventOf<'context'>, 'function' | 'input'>>();
  /** Who asked the start that makes each context a start of the session's makes. */
  readonly #startedBy = new Map<string, StartedBy>();

  constructor(seams: Seams) {
    this.#seams = seams;
  }

  /** Whether nothing goes on: every start ended, and every context ended or rests. */
  get allAtRest(): boolean {
    return [...this.#starts.values()].every(isOver) && !this.anyContextGoing;
  }

  /** Whether a context still goes on. */
  get anyContextGoing(): boolean {
    return [...this.#contexts.values()].some((context) => !rests(context));
  }

  /** Whether the context `name` stands at rest or is over. */
  isAtRest(name: string): boolean {
    const known = this.#contexts.get(name);
    return known !== undefined && rests(known);
  }

  /** Whether nothing more runs of `of` by itself: it ended, or rests. */
  isDone(of: RanBy): boolean {
    const start = 'start' in of ? this.#starts.get(of.start) : undefined;
    return 'context' in of ? this.isAtRest(of.context) : start !== undefined && isOver(start);
  }

  /** Whether something of the run `timer` is of awaits a timer due by then. */
  awaitsTimer({ of, at }: TimerNamed): boolean {
    const known = 'start' in of ? this.#starts.get(of.start) : this.#contexts.get(of.context);
    return (known?.heard ?? []).some(({ wait }) => wait.kind === 'timer' && wait.until <= at);
  }

  /** What `of` waits for now. */
  awaitedBy(of: RanBy): readonly Awaited[] {
    const known = 'start' in of ? this.#starts.get(of.start) : this.#contexts.get(of.context);
    return (known?.heard ?? []).map(({ wait }) => this.awaited(of, wait));
  }

  started(name: string, function_: string): void {
    this.#set({ kind: 'start', name, function: function_, state: 'running', heard: [] });
    const stood: Stood = { ...begun, runs: true, as: { state: 'running' } };
    this.#seams.moments.stood({ start: name }, stood);
  }

  /** A start `by` asked is to make the context `name`: said of it once it is known. */
  contextStartedBy(name: string, by: StartedBy): void {
    this.#startedBy.set(name, by);
  }

  ended(name: string, end: StartEnd): void {
    const known = this.#starts.get(name);
    if (known === undefined || isOver(known)) {
      return;
    }
    const by = { start: name };
    const returned = end.kind === 'finished' ? this.#seams.shown(by, end.value) : undefined;
    const crashed = end.kind === 'failed' ? this.#seams.calls.crashed : undefined;
    const failedAt = crashed && this.#failedAt(by, known.heard, crashed);
    // What ended with its work open stands on what it awaited (the banner).
    const heard = end.kind === 'unsettled' ? known.heard : [];
    const endedAt = failedAt ?? heard.find(({ wait }) => wait.frame !== undefined) ?? heard[0];
    const { returned: _, error: __, ...standing } = known;
    const as = failedIn(startEnded(end, returned), failedAt);
    this.#set({ ...standing, ...as, heard });
    this.#seams.moments.stood(by, {
      ...moved(known.heard, heard),
      ...startEndStood(end, returned),
      ...(endedAt === undefined ? {} : { endedAt }),
      runs: false,
      saved: false,
      as,
    });
  }

  /** The call that was to make the context `name` was refused as `message` says: it never ran. */
  neverBegan(name: string, message: string): void {
    if (this.#contexts.has(name)) {
      return;
    }
    const as = { state: 'failed', error: { message, trace: [] } } as const;
    this.#set({ kind: 'context', name, parent: undefined, ...as, heard: [] });
    const end = { kind: 'failed', message } as const;
    this.#seams.moments.stood({ context: name }, { ...begun, end, as });
  }

  /** A context committed: where it stands and waits, and the moments that took it there. */
  committed({ instance: name, parent, state, waits, own, calls, open }: Committed): void {
    const known = this.#contexts.get(name);
    const by = { context: name };
    const { shown, functionCalled } = this.#seams;
    const ran: Ran[] = calls.map((call) =>
      call.kind === 'began'
        ? { kind: 'called', function: functionCalled(call.function) }
        : { kind: 'returned', value: shown(by, call.value) },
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
      ...(standing.state === 'failed'
        ? { end: { kind: 'failed', message: standing.error?.message ?? '' } }
        : {}),
      saved: own,
      as: standing,
    });
  }

  /**
   * The run ended, a crash let through to the call `crashed` having ended it where one did: what
   * it left open is told (the banner).
   */
  runEnded(crashed: Crashed | undefined): void {
    const failed =
      crashed !== undefined && 'context' in crashed.by ? crashed.by.context : undefined;
    const known = failed === undefined ? undefined : this.#contexts.get(failed);
    if (known !== undefined && crashed !== undefined && !isOver(known)) {
      const { message } = crashed;
      const failedAt = this.#failedAt(crashed.by, known.heard, crashed);
      const { returned: _, ...standing } = known;
      const as = failedIn({ state: 'failed', error: { message, trace: [] } }, failedAt);
      this.#set({ ...standing, ...as, heard: [] });
      const end = { kind: 'failed', message } as const;
      this.#seams.moments.stood(crashed.by, {
        ran: [],
        runs: false,
        ...moved(known.heard, []),
        end,
        ...(failedAt === undefined ? {} : { endedAt: failedAt }),
        saved: false,
        as,
      });
    }
    for (const start of [...this.#starts.values()].filter((each) => !isOver(each))) {
      this.ended(start.name, { kind: 'unsettled' });
    }
  }

  /** Where the calls of the start `name` wait now. */
  waiting(name: string, waits: readonly WaitTold[]): void {
    const known = this.#starts.get(name);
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
    const known = this.#contexts.get(name);
    if (known !== undefined) {
      this.#set(known);
    }
  }

  /** A call `by` may wait on was made or changed: it is told again, its waits as they stand now. */
  callChanged(by: RanBy): void {
    const known = 'start' in by ? this.#starts.get(by.start) : this.#contexts.get(by.context);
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
   * was let through to, else on the context whose job made that call, else the first naming a
   * frame, since what failed as it waited failed where it stood.
   */
  #failedAt(
    by: RanBy,
    heard: readonly WaitHeard[],
    { call, by: made }: Crashed,
  ): WaitHeard | undefined {
    const context = 'context' in made ? made.context : undefined;
    return (
      heard.find(({ wait }) => callAwaited(this.awaited(by, wait)) === call) ??
      heard.find(({ wait }) => wait.kind === 'instance' && wait.instance === context) ??
      heard.find(({ wait }) => wait.frame !== undefined)
    );
  }

  #set(kept: Kept<'start'> | Kept<'context'>): void {
    const { heard, ...standing } = kept;
    const by: RanBy = kept.kind === 'start' ? { start: kept.name } : { context: kept.name };
    if (kept.kind === 'start') {
      this.#starts.set(kept.name, kept);
    } else {
      this.#contexts.set(kept.name, kept);
    }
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
    const set = wait.kind === 'timer' ? this.#seams.timerSet(by, wait.until) : undefined;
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

/** A failure as a page shows it: its trace read once, here, into the lines it names. */
const failed = ({
  message,
  trace,
}: {
  readonly message: string;
  readonly trace: string;
}): StoodAs => ({
  state: 'failed',
  error: { message, trace: traceLines(trace) },
});

/** `ended`, a failure naming the frame of the wait it came in at, where it did at one. */
const failedIn = (ended: StoodAs, at: WaitHeard | undefined): StoodAs =>
  ended.error === undefined || at?.wait.frame === undefined
    ? ended
    : { ...ended, error: { ...ended.error, frame: at.wait.frame } };

type Moved = Pick<Stood, 'gone' | 'waits' | 'awaitsMore'>;

/** How a stream's waits moved from `before` to `now`, each wait that stood the one it was. */
const moved = (before: readonly WaitHeard[], now: readonly WaitHeard[]): Moved => ({
  gone: before.filter((heard) => !now.includes(heard)),
  waits: now,
  awaitsMore: now.some((heard) => !before.includes(heard)),
});

/** A stream that began, standing on no wait before or now. */
const begun = { ran: [{ kind: 'began' }], runs: false, ...moved([], []), saved: false } as const;

/** How a start's end reads as what ended its last stretch: a return of `returned`, or its end. */
function startEndStood(
  end: StartEnd,
  returned: RecordedValue | undefined,
): Pick<Stood, 'ran' | 'end'> {
  switch (end.kind) {
    case 'failed':
      return { ran: [], end: { kind: 'failed', message: end.message } };
    case 'unsettled':
      return { ran: [], end: { kind: 'unsettled' } };
    default:
      return { ran: [{ kind: 'returned', value: returned }] };
  }
}

function startEnded(end: StartEnd, returned: RecordedValue | undefined): StoodAs {
  switch (end.kind) {
    case 'failed':
      return failed(end);
    case 'unsettled':
      return { state: 'unsettled' };
    default:
      return { state: 'returned', ...(returned === undefined ? {} : { returned }) };
  }
}

/**
 * How a context stands by a commit telling `state`: whether it `waits` on something and has a call
 * `open`, `ran` what ran in it since its last commit, and `stood` how it stood then. One with
 * neither stands by its last call: `returned` with what that gave, the one before where none ran
 * since.
 */
function contextStanding(
  state: ContextState,
  { waits, open }: { readonly waits: boolean; readonly open: boolean },
  ran: readonly Ran[],
  stood: StoodAs | undefined,
): StoodAs {
  if (state.kind === 'panicked' || state.kind === 'terminated') {
    return failed(state);
  }
  if (state.kind === 'waiting' && waits) {
    return { state: 'waiting' };
  }
  if (state.kind === 'ready' || (state.kind === 'waiting' && open)) {
    return { state: 'running' };
  }
  const last = ran.findLast((each) => each.kind === 'returned');
  if (state.kind !== 'finished' && last === undefined && stood?.state !== 'returned') {
    return { state: 'resting' };
  }
  const value = last === undefined ? stood?.returned : last.value;
  return { state: 'returned', ...(value === undefined ? {} : { returned: value }) };
}
