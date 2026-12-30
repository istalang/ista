/**
 * The starts and contexts of a run, as its session keeps them (docs/arch/playground.md, The
 * run): each with its state, where it waits, and a context's parent; and what each change of
 * them tells as moments (moments.ts).
 *
 * - **Two kinds, kept apart:** a start is live code, told by the session as it starts it, by where
 *   its calls wait and by its end; a context is told by its commits, the runtime's bookkeeping
 *   among them, which is no save. One name may be a start's and a context's (protocol/ran-by.ts).
 * - **A context whose call returned rests,** for the next call: the runtime tells it waiting on
 *   nothing, with no value. Its statement record tells the return (../record/statement-record.ts),
 *   so it stands `returned` with that value, until a call into it runs; `resting` where no return
 *   was told. Neither holds a run open.
 * - **A wait carries no time** as the runtime tells it, so it is stamped when first heard, and
 *   keeps that time while the same wait is told again.
 * - **A wait told `other` and then with its cause, from the same frame at the same line, is one
 *   wait:** a live run is told waiting before the context it called into is known.
 * - **A wait on a call** names the call it is on and the stand-in whose module implements it,
 *   which is the panel it belongs to. A wait on a delegated job is on the call that job's live
 *   code made, known only once that call is: its waits are told again then (`callChanged`).
 */

import { traceLines } from '../../../runtime/run/compiled/traces/trace-lines.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';
import type { Awaited, WaitShown } from '../../protocol/awaited.ts';
import type { EventBody, EventOf, Standing } from '../../protocol/page-events.ts';
import type { RanBy, TimerNamed } from '../../protocol/ran-by.ts';
import type { RecordedValue } from '../../protocol/record/record-protocol.ts';
import type { ContextState, StartEnd, Told, WaitTold } from '../../protocol/runner-told.ts';
import type { TimeTold } from '../../protocol/time-told.ts';
import type { OwnSinceRead } from '../record/statement-record.ts';
import type { Calls } from './calls.ts';
import type { Moments, Stood, WaitHeard } from './moments.ts';

type Committed = Extract<Told, { kind: 'committed' }>;

interface Seams {
  readonly emit: (event: EventBody) => void;
  readonly now: () => number;
  readonly calls: Calls;
  readonly moments: Moments;
  /** The stand-in whose module implements the extern `key`, if one does. */
  readonly standInOf: (key: string) => string | undefined;
  /** What became of the own calls of `of`'s stream since last asked (the record's `ownSince`). */
  readonly ownSince: (of: RanBy) => OwnSinceRead;
}

/** A start or a context as it stands, without its waits, which are kept as heard. */
type Kept<Kind extends 'start' | 'context'> = Omit<EventOf<Kind>, 'waits'> & {
  readonly heard: readonly WaitHeard[];
};

type Ended = Pick<Standing, 'state' | 'result' | 'returned' | 'error'>;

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
  /** The function each call into a context asked for, until the context is told running it. */
  readonly #called = new Map<string, string>();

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

  /** Whether something of the run `timer` is of awaits a timer due by then. */
  awaitsTimer({ of, at }: TimerNamed): boolean {
    const known = 'start' in of ? this.#starts.get(of.start) : this.#contexts.get(of.context);
    return (known?.heard ?? []).some(({ wait }) => wait.kind === 'timer' && wait.until <= at);
  }

  started(name: string, function_: string): void {
    this.#set({ kind: 'start', name, function: function_, state: 'running', heard: [] });
    this.#seams.moments.stood({ start: name }, { ...unmoved, began: { kind: 'began' } });
  }

  ended(name: string, end: StartEnd): void {
    const known = this.#starts.get(name);
    if (known === undefined) {
      return;
    }
    const by = { start: name };
    const { returned } = this.#seams.ownSince(by);
    const { result: _, error: __, ...standing } = known;
    this.#set({ ...standing, ...startEnded(end), heard: [] });
    this.#seams.moments.stood(by, {
      ...moved(known.heard, []),
      end: endOf(end, returned?.value),
      saved: false,
    });
  }

  /** A call into the context `name` was asked, of the function keyed `function_`. */
  calledInto(name: string, function_: string): void {
    this.#called.set(name, function_);
  }

  /** The call that was to make the context `name` was refused as `message` says: it never ran. */
  neverBegan(name: string, message: string): void {
    this.#called.delete(name);
    if (this.#contexts.has(name)) {
      return;
    }
    const error = { message, trace: [] };
    this.#set({ kind: 'context', name, parent: undefined, state: 'failed', error, heard: [] });
    const end = { kind: 'failed', message } as const;
    this.#seams.moments.stood({ context: name }, { ...unmoved, began: { kind: 'began' }, end });
  }

  /** A context committed: where it stands and waits, and the moments that took it there. */
  committed({ instance: name, parent, state, waits, own }: Committed): void {
    const known = this.#contexts.get(name);
    const by = { context: name };
    const { began, returned } = this.#seams.ownSince(by);
    const called = this.#called.get(name);
    // The call asked is the own call the record saw begin; one that makes its context began it.
    const wasCalled = called !== undefined && (known === undefined || began);
    if (wasCalled) {
      this.#called.delete(name);
    }
    const heard = this.#heard(known?.heard ?? [], waits);
    const standing = contextStanding(
      state,
      heard.length > 0,
      returned,
      wasCalled ? undefined : known,
    );
    this.#set({ kind: 'context', name, parent: parent ?? known?.parent, ...standing, heard });
    this.#seams.moments.stood(by, {
      ...beganBy(known === undefined, wasCalled ? called : undefined),
      ...moved(known?.heard ?? [], heard),
      ...contextEnd(standing, returned, state.kind === 'finished'),
      saved: own,
    });
  }

  /** Where the calls of the start `name` wait now. */
  waiting(name: string, waits: readonly WaitTold[]): void {
    const known = this.#starts.get(name);
    if (known === undefined || isOver(known)) {
      return;
    }
    const heard = this.#heard(known.heard, waits);
    this.#set({ ...known, state: waits.length === 0 ? 'running' : 'waiting', heard });
    this.#seams.moments.stood({ start: name }, { ...moved(known.heard, heard), saved: false });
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

  #set(kept: Kept<'start'> | Kept<'context'>): void {
    const { heard, ...standing } = kept;
    const by: RanBy = kept.kind === 'start' ? { start: kept.name } : { context: kept.name };
    if (kept.kind === 'start') {
      this.#starts.set(kept.name, kept);
    } else {
      this.#contexts.set(kept.name, kept);
    }
    const waits = heard.map(({ wait, since }) => this.#shown(by, wait, since));
    const runs = kept.kind === 'context' ? this.#running.get(kept.name) : undefined;
    this.#seams.emit({ ...standing, ...runs, waits } as EventOf<'start'> | EventOf<'context'>);
  }

  /**
   * What `by` awaits by `cause`, as a page is told it: a wait's, or a future's a variable holds.
   * A call is the one filling the future awaited, or its job's.
   */
  awaited(by: RanBy, cause: TimeTold<WaitCause>): Awaited {
    const { calls, standInOf } = this.#seams;
    switch (cause.kind) {
      case 'timer':
        return { kind: 'timer', until: cause.until };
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

  #shown(by: RanBy, wait: WaitTold, since: number): WaitShown {
    return {
      ...this.awaited(by, wait),
      since,
      site: wait.site,
      waypoint: wait.waypoint,
      ...(wait.frame === undefined ? {} : { frame: wait.frame }),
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
}): Ended => ({
  state: 'failed',
  error: { message, trace: traceLines(trace) },
});

type Moved = Pick<Stood, 'gone' | 'waits' | 'awaitsMore'>;

/** How a stream's waits moved from `before` to `now`, each wait that stood the one it was. */
const moved = (before: readonly WaitHeard[], now: readonly WaitHeard[]): Moved => ({
  gone: before.filter((heard) => !now.includes(heard)),
  waits: now,
  awaitsMore: now.some((heard) => !before.includes(heard)),
});

/** A stream standing on no wait, before and now. */
const unmoved = { ...moved([], []), saved: false };

/** How a context came to run by a commit: made by it, or called into at rest, as `called` keys. */
function beganBy(isNew: boolean, called: string | undefined): Pick<Stood, 'began'> {
  if (isNew) {
    return { began: { kind: 'began' } };
  }
  return called === undefined ? {} : { began: { kind: 'called', function: called } };
}

/**
 * How a commit leaving a context standing as `standing` ended its stretch, if it did: failed, its
 * own call `returned`, or the context itself `isEnded`, whatever its record told.
 */
function contextEnd(
  standing: Ended,
  returned: { readonly value: RecordedValue | undefined } | undefined,
  isEnded: boolean,
): Pick<Stood, 'end'> {
  if (standing.state === 'failed') {
    return { end: { kind: 'failed', message: standing.error?.message ?? '' } };
  }
  return returned === undefined && !isEnded
    ? {}
    : { end: { kind: 'returned', value: returned?.value } };
}

function startEnded(end: StartEnd): Ended {
  switch (end.kind) {
    case 'failed':
      return failed(end);
    case 'unsettled':
      return { state: 'unsettled' };
    default:
      return { state: 'returned', ...(end.json === undefined ? {} : { result: end.json }) };
  }
}

/** How a start's end reads as the moment ending its last stretch. */
function endOf(end: StartEnd, value: RecordedValue | undefined): NonNullable<Stood['end']> {
  switch (end.kind) {
    case 'failed':
      return { kind: 'failed', message: end.message };
    case 'unsettled':
      return { kind: 'unsettled' };
    default:
      return { kind: 'returned', value };
  }
}

/**
 * How a context stands by a commit telling `state`: `waits` says it waits on something, `returned`
 * what its own call returned since its last commit, and `rested` how it stood, where no call into
 * it came since (the banner).
 */
function contextStanding(
  state: ContextState,
  waits: boolean,
  returned: { readonly value: RecordedValue | undefined } | undefined,
  rested: Ended | undefined,
): Ended {
  switch (state.kind) {
    case 'ready':
      return { state: 'running' };
    case 'waiting':
      if (waits) {
        return { state: 'waiting' };
      }
      if (returned !== undefined) {
        const { value } = returned;
        return { state: 'returned', ...(value === undefined ? {} : { returned: value }) };
      }
      return rested?.state === 'returned'
        ? {
            state: 'returned',
            ...(rested.returned === undefined ? {} : { returned: rested.returned }),
          }
        : { state: 'resting' };
    case 'finished':
      return { state: 'returned', ...(state.json === undefined ? {} : { result: state.json }) };
    default:
      return failed(state);
  }
}
