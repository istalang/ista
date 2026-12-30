/**
 * A session's events, numbered, as it holds them for the pages listening and for one that comes
 * back (docs/arch/playground.md).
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
 *   the later alone; of the events telling a passing thing (a log line) the last `passingKept`
 *   are, as the statement record keeps a ring. A page that had not heard one dropped is given
 *   the whole again. A stand-in's last few are held (`standInStatesKept`): its state at a place
 *   looked back at is one it published then, and an older one dropped is that state lost alone.
 * - **Every event of the run itself is held,** in its place: a page drops what it holds of a run
 *   as it hears of another (page/held/projection.ts), so a run's first event has to reach it before
 *   what was told of that run. They are as many as a person's commands, not as a program's steps.
 * - **A clean start drops a run's events** (`dropRun`): what a run told is of that run alone, and
 *   only what outlives a run is kept. Whoever listens hears nothing of the drop: the events of the
 *   new run say it began.
 */

import { LastKept, withLast } from '../../foundation/structures/collections/last-kept.ts';
import {
  type EventBody,
  type EventOf,
  type Hello,
  protocolVersion,
  type SessionEvent,
  standInStatesKept,
} from '../protocol/page-events.ts';

type Heard = (event: Hello | SessionEvent) => void;

/**
 * How the events of one kind are held (the banner): each telling a passing thing, or how one
 * thing stands, which a later one of the same thing replaces.
 */
type Held<Kind extends EventBody['kind']> =
  | 'passing'
  | {
      /** Which thing of its kind `event` tells the standing of; the one there is, where unsaid. */
      readonly of?: (event: EventOf<Kind>) => string;
      /** Whether its standing outlives a run; a run's own is dropped with it. */
      readonly outlivesRun?: true;
      /** How many events of each such thing are held, the latest that many; one, where unsaid. */
      readonly kept?: number;
    };

/** How each kind is held: a kind added to the protocol says here which, or does not compile. */
const held = {
  build: { outlivesRun: true },
  run: { kept: Number.POSITIVE_INFINITY },
  breakpoints: { outlivesRun: true },
  hit: {},
  next: {},
  clock: {},
  timer: {},
  start: { of: ({ name }) => name },
  context: { of: ({ name }) => name },
  call: { of: ({ call }) => String(call) },
  standIn: { of: ({ standIn }) => standIn, kept: standInStatesKept },
  record: { of: ({ stream }) => stream },
  panel: { of: ({ panel }) => panel, outlivesRun: true },
  // Each moment of the run is a thing of its own, so every one is held for the run's life.
  moment: { of: ({ moment }) => String(moment) },
  log: 'passing',
} satisfies { readonly [Kind in EventBody['kind']]: Held<Kind> };

/** How the events of `kind` are held, as one of any kind is read. */
const heldAs = (kind: EventBody['kind']): Held<EventBody['kind']> =>
  held[kind] as Held<EventBody['kind']>;

/** The standing thing `event` tells of; none for one telling a passing thing. */
function standingKey(event: EventBody): string | undefined {
  const how = heldAs(event.kind);
  return how === 'passing' ? undefined : `${event.kind} ${how.of?.(event) ?? ''}`;
}

/** Whether how a thing of `kind` stands outlives a run. */
const outlivesRun = (kind: EventBody['kind']): boolean => {
  const how = heldAs(kind);
  return how !== 'passing' && how.outlivesRun === true;
};

/** How many events of one standing thing of `kind` are held. */
const keptOf = (kind: EventBody['kind']): number => {
  const how = heldAs(kind);
  return how === 'passing' ? 0 : (how.kept ?? 1);
};

/**
 * How many of the events telling a passing thing a log holds, the oldest dropped first. A page
 * holds as many (page/held/projection.ts), so one that stayed and one that came back show the same.
 */
export const passingKept = 10_000;

export class EventLog {
  readonly #session: string;
  readonly #listeners = new Set<Heard>();
  /** What was last told of each standing thing, as text: one that tells nothing new isn't told. */
  readonly #told = new Map<string, string>();
  /** The events held of each standing thing, the latest as many as its kind keeps, oldest first. */
  readonly #standing = new Map<string, readonly SessionEvent[]>();
  /** The last events telling a passing thing, by number. */
  readonly #passing: LastKept<number, SessionEvent>;
  #count = 0;
  /** The number of the last event dropped whose telling nothing held stands for. */
  #lostThrough = 0;

  constructor(session: string, kept = passingKept) {
    this.#session = session;
    this.#passing = new LastKept(kept);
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
      const dropped = this.#passing.keep(this.#count, event);
      this.#lostThrough = dropped === undefined ? this.#lostThrough : dropped[0];
    } else {
      this.#told.set(key, text);
      this.#standing.set(key, withLast(this.#standing.get(key) ?? [], event, keptOf(body.kind)));
    }
    for (const heard of [...this.#listeners]) {
      heard(event);
    }
  }

  /** Tells `heard` the events after the id `after`, then each as it comes; what stops it. */
  listen(after: string | undefined, heard: Heard): () => void {
    const heardLast = this.#heardLast(after);
    heard({
      kind: 'hello',
      protocol: protocolVersion,
      session: this.#session,
      resumed: heardLast !== undefined,
    });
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
    for (const [key, events] of [...this.#standing]) {
      if (!events.some(({ kind }) => outlivesRun(kind))) {
        this.#standing.delete(key);
        this.#told.delete(key);
      }
    }
    this.#passing.clear();
    this.#lostThrough = this.#count;
  }

  /** Every event held, in the order they were told. */
  #held(): readonly SessionEvent[] {
    return [...[...this.#standing.values()].flat(), ...this.#passing.values()].sort(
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
