/**
 * The starts and contexts of a run, as its session keeps them (docs/work/playground/design.md
 * §2.2, §2.5): each with its state, where it waits, and a context's parent and saves.
 *
 * - **Two kinds, kept apart:** a start is live code, told by the session as it starts it, by where
 *   its calls wait and by its end; a context is told by its commits, the runtime's bookkeeping
 *   among them, which is no save. One name may be a start's and a context's (protocol/ran-by.ts).
 * - **A context waiting on nothing rests:** one a call into it made stays after the call, for the
 *   next. It is told `waiting` with no waits, and holds no run open.
 * - **A wait carries no time** as the runtime tells it, so it is stamped when first heard, and
 *   keeps that time while the same wait is told again.
 * - **A wait on a call** names the open call it is on and the stand-in whose module implements it,
 *   which is the panel it belongs to. A wait on a delegated job is on the call that job's live
 *   code made, known only once that call is: its waits are told again then (`callChanged`).
 */

import type { EventBody, EventOf, Standing, WaitShown } from '../../protocol/page-events.ts';
import type { RanBy } from '../../protocol/ran-by.ts';
import type { ContextState, StartEnd, Told, WaitTold } from '../../protocol/runner-told.ts';
import type { Calls } from './calls.ts';

type Committed = Extract<Told, { kind: 'committed' }>;

interface Seams {
  readonly emit: (event: EventBody) => void;
  readonly now: () => number;
  readonly calls: Calls;
  /** The stand-in whose module implements the extern `key`, if one does. */
  readonly standInOf: (key: string) => string | undefined;
}

/** A wait as heard, with when it first was. */
interface WaitHeard {
  readonly wait: WaitTold;
  readonly since: number;
}

/** A start or a context as it stands, without its waits, which are kept as heard. */
type Kept<Kind extends 'start' | 'context'> = Omit<EventOf<Kind>, 'waits'> & {
  readonly heard: readonly WaitHeard[];
};

type Ended = Pick<Standing, 'state' | 'result' | 'error'>;

const sameWait = (first: WaitTold, second: WaitTold) =>
  JSON.stringify(first) === JSON.stringify(second);

const isOver = ({ state }: Pick<Standing, 'state'>) => state === 'finished' || state === 'failed';

/** Whether a context ended, or waits on nothing: it rests so until a call comes. */
const rests = (context: Kept<'context'>) =>
  isOver(context) || (context.state === 'waiting' && context.heard.length === 0);

export class StartsAndContexts {
  readonly #seams: Seams;
  readonly #starts = new Map<string, Kept<'start'>>();
  readonly #contexts = new Map<string, Kept<'context'>>();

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

  started(name: string, function_: string): void {
    this.#set({ kind: 'start', name, function: function_, state: 'running', heard: [] });
  }

  ended(name: string, end: StartEnd): void {
    const known = this.#starts.get(name);
    if (known !== undefined) {
      const { result: _, error: __, ...standing } = known;
      this.#set({ ...standing, ...startEnded(end), heard: [] });
    }
  }

  /** A context committed: where it stands, where it waits, and a save if the commit is its own. */
  committed({ instance: name, parent, state, waits, own }: Committed): void {
    const known = this.#contexts.get(name);
    this.#set({
      kind: 'context',
      name,
      parent: parent ?? known?.parent,
      ...contextStanding(state),
      heard: this.#heard(known?.heard ?? [], waits),
    });
    if (own) {
      const at = this.#seams.now();
      this.#seams.emit({ kind: 'save', context: name, at, site: waits[0]?.site });
    }
  }

  /** Where the calls of the start `name` wait now. */
  waiting(name: string, waits: readonly WaitTold[]): void {
    const known = this.#starts.get(name);
    if (known !== undefined && !isOver(known)) {
      this.#set({
        ...known,
        state: waits.length === 0 ? 'running' : 'waiting',
        heard: this.#heard(known.heard, waits),
      });
    }
  }

  /** A call `by` may wait on was made or changed: it is told again, its waits as they stand now. */
  callChanged(by: RanBy): void {
    const known = 'start' in by ? this.#starts.get(by.start) : this.#contexts.get(by.context);
    if (known !== undefined && known.heard.length > 0) {
      this.#set(known);
    }
  }

  /** `waits` as heard now, each keeping when it first was while it stands unchanged. */
  #heard(before: readonly WaitHeard[], waits: readonly WaitTold[]): readonly WaitHeard[] {
    const since = this.#seams.now();
    return waits.map(
      (wait) => before.find((heard) => sameWait(heard.wait, wait)) ?? { wait, since },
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
    const waits = heard.map(({ wait, since }) => this.#shown(by, wait, since));
    this.#seams.emit({ ...standing, waits } as EventOf<'start'> | EventOf<'context'>);
  }

  #shown(by: RanBy, wait: WaitTold, since: number): WaitShown {
    const { calls, standInOf } = this.#seams;
    const place = { site: wait.site, waypoint: wait.waypoint };
    switch (wait.kind) {
      case 'timer':
        return { kind: 'timer', since, until: wait.until, ...place };
      case 'instance':
        return { kind: 'instance', since, instance: wait.instance, ...place };
      case 'call':
      case 'job': {
        const on = wait.kind === 'call' ? { key: wait.extern } : { job: wait.job };
        const call = calls.awaitedBy(by, on);
        const standIn = call === undefined ? undefined : standInOf(call.key);
        return {
          kind: wait.kind,
          since,
          ...(call === undefined ? {} : { call: call.call }),
          ...(standIn === undefined ? {} : { standIn }),
          ...place,
        };
      }
      default:
        return { kind: 'other', since, ...place };
    }
  }
}

function startEnded(end: StartEnd): Ended {
  if (end.kind === 'failed') {
    return { state: 'failed', error: { message: end.message, trace: end.trace } };
  }
  const result = end.kind === 'finished' ? end.json : undefined;
  return { state: 'finished', ...(result === undefined ? {} : { result }) };
}

function contextStanding(state: ContextState): Ended {
  switch (state.kind) {
    case 'ready':
      return { state: 'running' };
    case 'waiting':
      return { state: 'waiting' };
    case 'finished':
      return { state: 'finished', ...(state.json === undefined ? {} : { result: state.json }) };
    default:
      return { state: 'failed', error: { message: state.message, trace: state.trace } };
  }
}
