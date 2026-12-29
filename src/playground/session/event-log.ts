/**
 * A session's events, numbered, as it holds them for the pages listening and for one that comes
 * back (docs/work/playground/design.md §3).
 *
 * - **Numbered from one, by one,** for the session's life, whatever is dropped: an id is
 *   `<session>:<n>`.
 * - **A page asks from the last id it heard.** It is given what follows, `resumed`, while nothing
 *   it has not heard was lost; else everything the log holds, not resumed, which is the whole of
 *   what stands: every event carries all of what it tells, so the latest of each is the state.
 * - **Told only when it changed:** an event telling how a thing stands, exactly as the last of it
 *   did, is not told again, so whoever keeps a record tells it whenever it may have changed.
 * - **What is held is bounded by what stands,** not by how long a run went on: of a standing
 *   thing only the latest event is held, since a page that heard an earlier one loses nothing by
 *   the later alone; of the events telling a moment (a log line, a save) the last `momentsKept`
 *   are, as the statement record keeps a ring. A page that had not heard a moment dropped is
 *   given the whole again.
 * - **Every event of the run itself is held,** in its place: a page drops what it holds of a run
 *   as it hears of another (page/projection.ts), so a run's first event has to reach it before
 *   what was told of that run. They are as many as a person's commands, not as a program's steps.
 * - **A clean start drops a run's events** (`dropRun`): what a run told is of that run alone, and
 *   only what outlives a run is kept. Whoever listens hears nothing of the drop: the events of the
 *   new run say it began.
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

/** The standing kinds of which every event is held, not the latest alone (the banner). */
const heldWhole: ReadonlySet<EventBody['kind']> = new Set(['run']);

function standingKey(event: EventBody): string | undefined {
  const of = standingOf[event.kind] as ((event: EventBody) => string) | undefined;
  return of && `${event.kind} ${of(event)}`;
}

/** How many of the events telling a moment a log holds, the oldest dropped first. */
const momentsKeptByDefault = 10_000;

export class EventLog {
  readonly #session: string;
  readonly #momentsKept: number;
  readonly #listeners = new Set<Heard>();
  /** What was last told of each standing thing, as text: one that tells nothing new isn't told. */
  readonly #told = new Map<string, string>();
  /** The latest event of each standing thing whose latest alone is held. */
  readonly #latest = new Map<string, SessionEvent>();
  /** Every event of the kinds held whole, and the events telling a moment, each oldest first. */
  #whole: SessionEvent[] = [];
  #moments: SessionEvent[] = [];
  #count = 0;
  /** The number of the last event dropped whose telling nothing held stands for. */
  #lostThrough = 0;

  constructor(session: string, momentsKept = momentsKeptByDefault) {
    this.#session = session;
    this.#momentsKept = momentsKept;
  }

  /** Numbers `body` and tells it to every listener, unless it tells how a thing already stands. */
  emit(body: EventBody): void {
    const key = standingKey(body);
    const text = key === undefined ? undefined : JSON.stringify(body);
    if (key !== undefined && this.#told.get(key) === text) {
      return;
    }
    this.#count += 1;
    const event = { ...body, id: `${this.#session}:${this.#count}` };
    if (key === undefined || text === undefined) {
      this.#moments.push(event);
      const dropped = this.#moments.length > this.#momentsKept ? this.#moments.shift() : undefined;
      this.#lostThrough = dropped === undefined ? this.#lostThrough : numberOf(dropped);
    } else {
      this.#told.set(key, text);
      if (heldWhole.has(body.kind)) {
        this.#whole.push(event);
      } else {
        this.#latest.set(key, event);
      }
    }
    for (const heard of [...this.#listeners]) {
      heard(event);
    }
  }

  /** Tells `heard` the events after the id `after`, then each as it comes; what stops it. */
  listen(after: string | undefined, heard: Heard): () => void {
    const heardLast = this.#heardLast(after);
    heard({ kind: 'hello', session: this.#session, resumed: heardLast !== undefined });
    for (const event of this.#held()) {
      if (numberOf(event) > (heardLast ?? 0)) {
        heard(event);
      }
    }
    this.#listeners.add(heard);
    return () => {
      this.#listeners.delete(heard);
    };
  }

  /** Drops what was told of a run, keeping how each thing that outlives one stands. */
  dropRun(): void {
    for (const [key, { kind }] of [...this.#latest]) {
      if (!outlivingRun.has(kind)) {
        this.#latest.delete(key);
      }
    }
    for (const key of [...this.#told.keys()]) {
      if (!this.#latest.has(key)) {
        this.#told.delete(key);
      }
    }
    this.#whole = [];
    this.#moments = [];
    this.#lostThrough = this.#count;
  }

  /** Every event held, in the order they were told. */
  #held(): readonly SessionEvent[] {
    return [...this.#latest.values(), ...this.#whole, ...this.#moments].sort(
      (first, second) => numberOf(first) - numberOf(second),
    );
  }

  /**
   * The number of the event `after` names, where a page that heard through it is told the rest
   * by what follows it here: it is this session's, and nothing lost came after it.
   */
  #heardLast(after: string | undefined): number | undefined {
    const heardLast = after === undefined ? Number.NaN : numberOf({ id: after });
    const session = after?.slice(0, after.lastIndexOf(':'));
    const isOurs = session === this.#session && Number.isInteger(heardLast);
    return isOurs && heardLast >= this.#lostThrough && heardLast <= this.#count
      ? heardLast
      : undefined;
  }
}

/** The number of the event `id` names: what follows its last colon, a session's id holding any. */
const numberOf = ({ id }: Pick<SessionEvent, 'id'>): number =>
  Number(id.slice(id.lastIndexOf(':') + 1));
