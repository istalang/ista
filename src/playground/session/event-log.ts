/**
 * A session's events, numbered, as it holds them for the pages listening and for one that comes
 * back (docs/work/playground/design.md §3).
 *
 * - **Numbered from one, by one,** for the session's life, whatever is dropped: an id is
 *   `<session>:<n>`.
 * - **A page asks from the last id it heard.** It is given what follows, `resumed`, while the log
 *   still holds the event after that one; else everything the log holds, not resumed, which is
 *   the whole of what stands: every event carries all of what it tells, so the latest of each is
 *   the state.
 * - **Told only when it changed:** an event telling how a thing stands, exactly as the last of it
 *   did, is not told again, so whoever keeps a record tells it whenever it may have changed.
 * - **A clean start drops a run's events** (`dropRun`): what a run told is of that run alone, and
 *   only what outlives a run is kept, the latest of each. Whoever listens hears nothing of the
 *   drop: the events of the new run say it began.
 */

import type { EventBody, EventOf, Hello, SessionEvent } from '../protocol/page-events.ts';

type Heard = (event: Hello | SessionEvent) => void;

/**
 * What an event tells the standing of, for the kinds that tell how something stands now: a later
 * one of the same replaces it. The others (a log line, a save) each tell of a moment.
 */
const standingOf: { readonly [Kind in EventBody['kind']]?: (event: never) => string } = {
  build: () => '',
  run: () => '',
  next: () => '',
  clock: () => '',
  timer: () => '',
  start: ({ name }: EventOf<'start'>) => name,
  context: ({ name }: EventOf<'context'>) => name,
  call: ({ call }: EventOf<'call'>) => String(call),
  standIn: ({ standIn }: EventOf<'standIn'>) => standIn,
  record: ({ stream }: EventOf<'record'>) => stream,
  panel: ({ panel }: EventOf<'panel'>) => panel,
};

/** The kinds whose standing outlives a run. */
const outlivingRun: ReadonlySet<EventBody['kind']> = new Set(['build', 'panel']);

function standingKey(event: EventBody): string | undefined {
  const of = standingOf[event.kind] as ((event: EventBody) => string) | undefined;
  return of && `${event.kind} ${of(event)}`;
}

export class EventLog {
  readonly #session: string;
  readonly #listeners = new Set<Heard>();
  /** What was last told of each standing thing, as text: one that tells nothing new isn't told. */
  readonly #standing = new Map<string, string>();
  #events: SessionEvent[] = [];
  #count = 0;

  constructor(session: string) {
    this.#session = session;
  }

  /** Numbers `body` and tells it to every listener, unless it tells how a thing already stands. */
  emit(body: EventBody): void {
    const key = standingKey(body);
    if (key !== undefined) {
      const text = JSON.stringify(body);
      if (this.#standing.get(key) === text) {
        return;
      }
      this.#standing.set(key, text);
    }
    this.#count += 1;
    const event = { ...body, id: `${this.#session}:${this.#count}` };
    this.#events.push(event);
    for (const heard of [...this.#listeners]) {
      heard(event);
    }
  }

  /** Tells `heard` the events after the id `after`, then each as it comes; what stops it. */
  listen(after: string | undefined, heard: Heard): () => void {
    const from = this.#following(after);
    heard({ kind: 'hello', session: this.#session, resumed: from !== undefined });
    for (const event of from ?? this.#events) {
      heard(event);
    }
    this.#listeners.add(heard);
    return () => {
      this.#listeners.delete(heard);
    };
  }

  /** Drops what was told of a run, keeping how each thing that outlives one stands. */
  dropRun(): void {
    const latest = new Map<string, SessionEvent>();
    for (const event of this.#events) {
      const key = outlivingRun.has(event.kind) ? standingKey(event) : undefined;
      if (key !== undefined) {
        latest.set(key, event);
      }
    }
    for (const key of [...this.#standing.keys()]) {
      if (!latest.has(key)) {
        this.#standing.delete(key);
      }
    }
    this.#events = [...latest.values()].sort((first, second) => numberOf(first) - numberOf(second));
  }

  /** The events after the one `after` names, while the log holds the very next; else undefined. */
  #following(after: string | undefined): readonly SessionEvent[] | undefined {
    const heardLast = after === undefined ? Number.NaN : numberOf({ id: after });
    const session = after?.slice(0, after.lastIndexOf(':'));
    if (session !== this.#session || !Number.isInteger(heardLast) || heardLast > this.#count) {
      return undefined;
    }
    const following = this.#events.filter((event) => numberOf(event) > heardLast);
    const [next] = following;
    // Nothing follows, or the very next event is held: nothing between was dropped.
    const isWhole =
      next === undefined ? heardLast === this.#count : numberOf(next) === heardLast + 1;
    return isWhole ? following : undefined;
  }
}

/** The number of the event `id` names: what follows its last colon, a session's id holding any. */
const numberOf = ({ id }: Pick<SessionEvent, 'id'>): number =>
  Number(id.slice(id.lastIndexOf(':') + 1));
