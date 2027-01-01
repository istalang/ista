/**
 * What a page holds of its session: the one projection of the events it heard
 * (docs/arch/playground.md). A pure fold, so every transport, a second page and a test
 * read the same state from the same events.
 *
 * - **Every event tells the whole of its thing,** so the fold only puts the latest of each in its
 *   place: nothing here decides anything of the run.
 * - **A new run drops the last one's:** the `run` event carries the run's number, and what was
 *   held of another run goes as it is heard. A stream that didn't resume drops everything.
 * - **As much is held as the session holds** (session/event-log.ts): the last logs, and what a
 *   stand-in told last, so a page that stayed and one that came back show one history.
 * - The state is immutable: each event gives a new one, sharing what it didn't change.
 */

import { withLast } from '../../../foundation/structures/collections/last-kept.ts';
import { passingKept, standInStatesKept } from '../../protocol/agreed.ts';
import type { EventOf, Hello, SessionEvent } from '../../protocol/page-events.ts';
import { ranOfStanding, streamOf } from '../../protocol/ran-by.ts';

/** What a run told, dropped with it. */
interface RunHeld {
  /** The breakpoint the run stopped at last; none once it went on. */
  readonly hit: EventOf<'hit'>['place'];
  /** Whether a breakpoint may have been passed unseen (`hit`). */
  readonly missedHits: boolean;
  /** Where a move of the clock was going as the breakpoint stood at ended it (`hit`). */
  readonly cutMove: number | undefined;
  readonly next: EventOf<'next'> | undefined;
  readonly clock: number | undefined;
  /** The starts, by name, in the order first heard. */
  readonly starts: ReadonlyMap<string, EventOf<'start'>>;
  /** The contexts, by name, in the order first heard: a start may bear a context's name. */
  readonly contexts: ReadonlyMap<string, EventOf<'context'>>;
  /** Each attempt of a job a context delegated, by its stream's name, in the order first heard. */
  readonly jobs: ReadonlyMap<string, EventOf<'job'>>;
  /** The run's moments, in their order: every one, by its number, with no hole. */
  readonly moments: readonly EventOf<'moment'>[];
  /** The external calls, by number. */
  readonly calls: ReadonlyMap<number, EventOf<'call'>>;
  /**
   * The last of the logs (`passingKept`), oldest first, each with its event's id: what tells a
   * line from another, where its place among those held moves as the oldest are dropped.
   */
  readonly logs: readonly (EventOf<'log'> & Pick<SessionEvent, 'id'>)[];
  readonly standIns: ReadonlyMap<string, EventOf<'standIn'>>;
  /**
   * What each stand-in told before what it tells now, oldest first: with that, as many as are
   * kept (`standInStatesKept`). Its state at a place looked back at is read off them
   * (run-there.ts).
   */
  readonly standInsBefore: ReadonlyMap<string, readonly EventOf<'standIn'>[]>;
  readonly records: ReadonlyMap<string, EventOf<'record'>>;
}

/** What a page holds of its session. */
export interface Projected extends RunHeld {
  /** The session heard from; none before its hello. */
  readonly session: string | undefined;
  /** The id of the last event heard, which a stream asked again goes on from. */
  readonly last: string | undefined;
  readonly build: EventOf<'build'> | undefined;
  readonly run: EventOf<'run'> | undefined;
  /** The lines the run stops at, and whether it stops at any. */
  readonly breakpoints: Pick<EventOf<'breakpoints'>, 'at' | 'on'>;
  /** Each changed panel's attempt, by the panel. */
  readonly panels: ReadonlyMap<string, number>;
  /** How many times the project's files moved on the disk, as the session counts them. */
  readonly disk: number;
}

const noRun: RunHeld = {
  hit: undefined,
  missedHits: false,
  cutMove: undefined,
  next: undefined,
  clock: undefined,
  starts: new Map(),
  contexts: new Map(),
  jobs: new Map(),
  moments: [],
  calls: new Map(),
  logs: [],
  standIns: new Map(),
  standInsBefore: new Map(),
  records: new Map(),
};

/** What a page holds before it heard anything. */
export const nothingProjected: Projected = {
  ...noRun,
  session: undefined,
  last: undefined,
  build: undefined,
  run: undefined,
  breakpoints: { at: [], on: true },
  panels: new Map(),
  disk: 0,
};

const withEntry = <Key, Value>(map: ReadonlyMap<Key, Value>, key: Key, value: Value) =>
  new Map(map).set(key, value);

/**
 * `moments` with `moment`: the next, each being told once and in order from the run's first (its
 * session keeps every one), or the one of its number heard again. So the list has no hole, and a
 * moment's place in it is its number.
 */
const withMoment = (moments: readonly EventOf<'moment'>[], moment: EventOf<'moment'>) =>
  moment.moment < moments.length ? moments.with(moment.moment, moment) : [...moments, moment];

/** What the stand-in `event` is of told before it, as `held` has it: what it tells now the last. */
function toldBefore(
  { standIns, standInsBefore }: Projected,
  { standIn }: EventOf<'standIn'>,
): readonly EventOf<'standIn'>[] {
  const latest = standIns.get(standIn);
  const before = standInsBefore.get(standIn) ?? [];
  return latest === undefined ? before : withLast(before, latest, standInStatesKept - 1);
}

/** `held` after `heard`. */
export function projected(held: Projected, heard: Hello | SessionEvent): Projected {
  if (heard.kind === 'hello') {
    return heard.resumed && heard.session === held.session
      ? held
      : { ...nothingProjected, session: heard.session };
  }
  return { ...folded(held, heard), last: heard.id };
}

function folded(held: Projected, event: SessionEvent): Projected {
  switch (event.kind) {
    case 'build':
      return { ...held, build: event };
    case 'run':
      return { ...held, ...(held.run?.run === event.run ? {} : noRun), run: event };
    case 'breakpoints':
      return { ...held, breakpoints: { at: event.at, on: event.on } };
    case 'hit':
      return { ...held, hit: event.place, missedHits: event.missed, cutMove: event.cutMove };
    case 'next':
      return { ...held, next: event };
    case 'clock':
      return { ...held, clock: event.now };
    case 'start':
      return { ...held, starts: withEntry(held.starts, event.name, event) };
    case 'context':
      return { ...held, contexts: withEntry(held.contexts, event.name, event) };
    case 'job':
      return { ...held, jobs: withEntry(held.jobs, streamOf(ranOfStanding(event)), event) };
    case 'moment':
      return { ...held, moments: withMoment(held.moments, event) };
    case 'call':
      return { ...held, calls: withEntry(held.calls, event.call, event) };
    case 'log':
      return { ...held, logs: withLast(held.logs, event, passingKept) };
    case 'standIn':
      return {
        ...held,
        standIns: withEntry(held.standIns, event.standIn, event),
        standInsBefore: withEntry(held.standInsBefore, event.standIn, toldBefore(held, event)),
      };
    case 'record':
      return { ...held, records: withEntry(held.records, event.stream, event) };
    case 'panel':
      return { ...held, panels: withEntry(held.panels, event.panel, event.attempt) };
    default:
      return { ...held, disk: event.moves };
  }
}
