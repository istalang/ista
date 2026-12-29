/**
 * The starts and contexts of a run, as its session records them (docs/work/playground/design.md
 * §2.2, §2.5): each with its parent and state, where it waits, and its saves.
 *
 * - **A start is live code,** told by the session as it starts it and by its end; a context is
 *   told by its commits, the runtime's bookkeeping among them, which is no save.
 * - **A context waiting on nothing rests:** one a call into it made stays after the call, for the
 *   next. It is told `waiting` with no waits, and holds no run open.
 * - **A wait carries no time** as the runtime tells it, so it is stamped when first heard, and
 *   keeps that time while the same wait is told again.
 * - **A wait on a call** names the open call it is on and the stand-in whose module implements it,
 *   which is the panel it belongs to. A wait on a delegated job is on the call that job's live
 *   code made, known only once that call is: its waits are told again then (`callChanged`).
 */

import type { Site } from '../../../runtime/instance-state.ts';
import type { Wait } from '../../../runtime/run/executions/waits.ts';
import type { EventBody, WaitShown } from '../../protocol/page-events.ts';
import type { ContextState, StartEnd, Told } from '../../protocol/runner-told.ts';
import type { Calls } from './calls.ts';

type ContextShown = Extract<EventBody, { kind: 'context' }>;
type Committed = Extract<Told, { kind: 'committed' }>;

interface ContextSeams {
  readonly emit: (event: EventBody) => void;
  readonly now: () => number;
  readonly calls: Calls;
  /** The stand-in whose module implements the extern `key`, if one does. */
  readonly standInOf: (key: string) => string | undefined;
}

/** A wait as heard, with when it first was. */
interface WaitHeard {
  readonly wait: Wait;
  readonly since: number;
}

const sameWait = (first: Wait, second: Wait) =>
  JSON.stringify(first, bigintAsText) === JSON.stringify(second, bigintAsText);

function bigintAsText(_key: string, value: unknown): unknown {
  return typeof value === 'bigint' ? String(value) : value;
}

const isOver = ({ state }: ContextShown) => state === 'finished' || state === 'failed';

export class Contexts {
  readonly #seams: ContextSeams;
  readonly #contexts = new Map<string, ContextShown>();
  readonly #waits = new Map<string, readonly WaitHeard[]>();

  constructor(seams: ContextSeams) {
    this.#seams = seams;
  }

  /** Whether nothing goes on: every start ended, and every context ended or rests. */
  get allAtRest(): boolean {
    return [...this.#contexts.values()].every((each) => this.#isAtRest(each));
  }

  /** Whether a context, not a start, still goes on. */
  get anyContextGoing(): boolean {
    return [...this.#contexts.values()].some((each) => !(each.live || this.#isAtRest(each)));
  }

  /**
   * Whether `context` ended, or is a context waiting on nothing: one a call made (`runtime.run`)
   * outlives the call, and rests so until another comes.
   */
  #isAtRest(context: ContextShown): boolean {
    const rests = context.state === 'waiting' && (this.#waits.get(context.name) ?? []).length === 0;
    return isOver(context) || (!context.live && rests);
  }

  started(name: string, function_: string): void {
    this.#set({
      kind: 'context',
      name,
      live: true,
      function: function_,
      parent: undefined,
      state: 'running',
    });
  }

  ended(name: string, end: StartEnd): void {
    const known = this.#contexts.get(name);
    if (known === undefined) {
      return;
    }
    this.#told(name, []);
    this.#set({
      ...known,
      ...(end.kind === 'failed'
        ? { state: 'failed', error: { message: end.message, trace: end.trace } }
        : {
            state: 'finished',
            ...(end.kind === 'finished' && end.json !== undefined ? { result: end.json } : {}),
          }),
    });
  }

  /** A context committed: where it stands, where it waits, and a save if the commit is its own. */
  committed({ instance: name, parent, state, waits, own }: Committed): void {
    this.#told(name, waits);
    this.#set({
      kind: 'context',
      name,
      live: false,
      parent: parent ?? this.#contexts.get(name)?.parent,
      ...shownState(state),
    });
    if (own) {
      const at = this.#seams.now();
      this.#seams.emit({ kind: 'save', context: name, at, site: waits[0]?.site });
    }
  }

  /** Where the calls of the start `name` wait now. */
  waiting(name: string, waits: readonly Wait[]): void {
    const known = this.#contexts.get(name);
    if (known?.live === true && !isOver(known)) {
      this.#set({ ...known, state: waits.length === 0 ? 'running' : 'waiting' });
      this.#told(name, waits);
    }
  }

  /** A call `name` may wait on was made or changed: its waits are told as they stand now. */
  callChanged(name: string): void {
    if ((this.#waits.get(name) ?? []).length > 0) {
      this.#emitWaits(name);
    }
  }

  #told(name: string, waits: readonly Wait[]): void {
    const before = this.#waits.get(name) ?? [];
    const now = this.#seams.now();
    this.#waits.set(
      name,
      waits.map(
        (wait) => before.find((heard) => sameWait(heard.wait, wait)) ?? { wait, since: now },
      ),
    );
    this.#emitWaits(name);
  }

  #emitWaits(name: string): void {
    const waits = (this.#waits.get(name) ?? []).map(({ wait, since }) =>
      this.#shown(name, wait, since),
    );
    this.#seams.emit({ kind: 'wait', context: name, waits });
  }

  #shown(name: string, wait: Wait, since: number): WaitShown {
    const { calls, standInOf } = this.#seams;
    const place: { site: Site | undefined; waypoint: string | undefined } = {
      site: wait.site,
      waypoint: wait.waypoint,
    };
    switch (wait.kind) {
      case 'timer':
        return { kind: 'timer', since, until: Number(wait.until), ...place };
      case 'instance':
        return { kind: 'instance', since, instance: wait.instance, ...place };
      case 'call':
      case 'job': {
        const on = wait.kind === 'call' ? { key: wait.extern } : { job: wait.job };
        const call = calls.awaitedBy(name, on);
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

  #set(context: ContextShown): void {
    this.#contexts.set(context.name, context);
    this.#seams.emit(context);
  }
}

function shownState(state: ContextState): Pick<ContextShown, 'state' | 'result' | 'error'> {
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
