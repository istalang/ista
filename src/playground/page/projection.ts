/**
 * What a page holds of its session: the one projection of the events it heard
 * (docs/arch/playground.md). A pure fold, so every transport, a second page and a test
 * read the same state from the same events.
 *
 * - **Every event tells the whole of its thing,** so the fold only puts the latest of each in its
 *   place: nothing here decides anything of the run.
 * - **A new run drops the last one's:** the `run` event carries the run's number, and what was
 *   held of another run goes as it is heard. A stream that didn't resume drops everything.
 * - The state is immutable: each event gives a new one, sharing what it didn't change.
 */

import type { EventOf, Hello, SessionEvent } from '../protocol/page-events.ts';

/** What a run told, dropped with it. */
interface RunHeld {
  readonly next: EventOf<'next'> | undefined;
  readonly clock: number | undefined;
  /** Where the run's clean start set the clock. */
  readonly clockStarted: number | undefined;
  readonly timers: EventOf<'timer'>['timers'];
  /** The starts, by name, in the order first heard. */
  readonly starts: ReadonlyMap<string, EventOf<'start'>>;
  /** The contexts, by name, in the order first heard: a start may bear a context's name. */
  readonly contexts: ReadonlyMap<string, EventOf<'context'>>;
  /** The run's moments, in their order: every one, by its number. */
  readonly moments: readonly EventOf<'moment'>[];
  /** The external calls, by number. */
  readonly calls: ReadonlyMap<number, EventOf<'call'>>;
  readonly logs: readonly EventOf<'log'>[];
  readonly standIns: ReadonlyMap<string, EventOf<'standIn'>>;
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
  /** Each changed panel's attempt, by the panel. */
  readonly panels: ReadonlyMap<string, number>;
}

const noRun: RunHeld = {
  next: undefined,
  clock: undefined,
  clockStarted: undefined,
  timers: [],
  starts: new Map(),
  contexts: new Map(),
  moments: [],
  calls: new Map(),
  logs: [],
  standIns: new Map(),
  records: new Map(),
};

/** What a page holds before it heard anything. */
export const nothingProjected: Projected = {
  ...noRun,
  session: undefined,
  last: undefined,
  build: undefined,
  run: undefined,
  panels: new Map(),
};

const withEntry = <Key, Value>(map: ReadonlyMap<Key, Value>, key: Key, value: Value) =>
  new Map(map).set(key, value);

/** `moments` with `moment` at its number: told once and in order, so a new one is the next. */
function withMoment(moments: readonly EventOf<'moment'>[], moment: EventOf<'moment'>) {
  const held = [...moments];
  held[moment.moment] = moment;
  return held;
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
    case 'next':
      return { ...held, next: event };
    case 'clock':
      return { ...held, clock: event.now, clockStarted: event.started };
    case 'timer':
      return { ...held, timers: event.timers };
    case 'start':
      return { ...held, starts: withEntry(held.starts, event.name, event) };
    case 'context':
      return { ...held, contexts: withEntry(held.contexts, event.name, event) };
    case 'moment':
      return { ...held, moments: withMoment(held.moments, event) };
    case 'call':
      return { ...held, calls: withEntry(held.calls, event.call, event) };
    case 'log':
      return { ...held, logs: [...held.logs, event] };
    case 'standIn':
      return { ...held, standIns: withEntry(held.standIns, event.standIn, event) };
    case 'record':
      return { ...held, records: withEntry(held.records, event.stream, event) };
    default:
      return { ...held, panels: withEntry(held.panels, event.panel, event.attempt) };
  }
}
