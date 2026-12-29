/**
 * What a session records of one run (docs/work/playground/design.md §2.5): its external calls
 * (calls.ts), its starts and contexts (contexts.ts), its logs, and its stand-ins as they stand. A
 * clean start makes a new one, so nothing of a run outlives it here.
 *
 * - **A stand-in is known once its runner loaded** (`loaded`), with which host implements each
 *   extern: a call's host and its stand-in are read from that, whoever answers it.
 * - Each part tells its own events as it changes; this routes what the runner told to the part
 *   it is of.
 */

import type { EventBody } from '../../protocol/page-events.ts';
import type { StandInLoaded, Told } from '../../protocol/runner-told.ts';
import type { BuildHeld } from '../builds.ts';
import { answerCheckOf } from './answer-check.ts';
import { Calls } from './calls.ts';
import { Contexts } from './contexts.ts';

type Loaded = Extract<Told, { kind: 'loaded' }>;

/** What the runner tells that is of the record. */
export type ToldOfRecord = Extract<
  Told,
  {
    kind:
      | 'published'
      | 'needsPerson'
      | 'called'
      | 'described'
      | 'held'
      | 'withdrawn'
      | 'answered'
      | 'delegated'
      | 'committed'
      | 'waiting'
      | 'logged'
      | 'ended';
  }
>;

interface RecordSeams {
  readonly emit: (event: EventBody) => void;
  /** The session's clock. */
  readonly now: () => number;
  /** The build the run is of; none before the first. */
  readonly build: BuildHeld | undefined;
}

/** A stand-in as it stands. */
interface StandIn {
  readonly listed: StandInLoaded;
  state: unknown;
  needsPerson: boolean;
}

export class RunRecord {
  readonly calls: Calls;
  readonly contexts: Contexts;
  readonly #seams: RecordSeams;
  readonly #standIns = new Map<string, StandIn>();
  #loaded: Loaded | undefined;

  constructor(seams: RecordSeams) {
    this.#seams = seams;
    const { emit, now, build } = seams;
    this.calls = new Calls({
      emit,
      now,
      check: build === undefined ? () => undefined : answerCheckOf(build.interface),
      implementer: (key) => this.#implementer(key),
    });
    this.contexts = new Contexts({
      emit,
      now,
      calls: this.calls,
      standInOf: (key) => this.#implementer(key)?.standIn,
    });
  }

  /** What the runner loaded; none until it has. */
  get loaded(): Loaded | undefined {
    return this.#loaded;
  }

  /** Why every start is refused, if any is: what the runner found wrong as it loaded. */
  get refusal(): string | undefined {
    const { unanswered = [], refusals = [] } = this.#loaded ?? {};
    const reasons = [
      ...unanswered.map(
        (key) => `No host module implements ${key}, which can't be left to answer by hand.`,
      ),
      ...refusals,
    ];
    return reasons.length === 0 ? undefined : reasons.join(' ');
  }

  /** Whether a stand-in says something of its own waits for the person. */
  get needsPerson(): boolean {
    return [...this.#standIns.values()].some(({ needsPerson }) => needsPerson);
  }

  /** Whether nothing of the run goes on, or waits for the person. */
  get isOver(): boolean {
    return this.contexts.allAtRest && this.calls.allEnded && !this.needsPerson;
  }

  hasStandIn(id: string): boolean {
    return this.#standIns.has(id);
  }

  /** The runner loaded: its stand-ins stand from now. */
  wasLoaded(loaded: Loaded): void {
    this.#loaded = loaded;
    for (const listed of loaded.standIns) {
      this.#standIns.set(listed.id, { listed, state: undefined, needsPerson: false });
      this.#tellStandIn(listed.id);
    }
  }

  /** Records what the runner told. */
  heard(told: ToldOfRecord): void {
    switch (told.kind) {
      case 'published':
        this.#standInChanged(told.standIn, { state: told.state });
        return;
      case 'needsPerson':
        this.#standInChanged(told.standIn, { needsPerson: told.open });
        return;
      case 'called':
        this.calls.called(told);
        this.contexts.callChanged(told.job?.instance ?? told.instance);
        return;
      case 'described':
        this.calls.described(told.call, told.words);
        return;
      case 'held':
        this.calls.leftForPerson(told.call);
        return;
      case 'withdrawn':
        this.calls.withdrawn(told.call);
        return;
      case 'answered':
        this.calls.answeredByModule(told.call, told.outcome);
        return;
      case 'delegated':
        this.calls.delegated(told.instance, told.job, told.site);
        return;
      case 'committed':
        this.contexts.committed(told);
        return;
      case 'waiting':
        this.contexts.waiting(told.instance, told.waits);
        return;
      case 'logged':
        this.#logged(told.records);
        return;
      default:
        this.contexts.ended(told.start, told.end);
    }
  }

  #logged(records: Extract<Told, { kind: 'logged' }>['records']): void {
    const at = this.#seams.now();
    for (const { instance, level, message, fields, site } of records) {
      this.#seams.emit({ kind: 'log', level, text: message, fields, context: instance, at, site });
    }
  }

  /** The host that implements the extern `key`, and its stand-in's id if it is one. */
  #implementer(key: string): { readonly host: string; readonly standIn?: string } | undefined {
    const host = this.#loaded?.implementers[key];
    if (host === undefined) {
      return undefined;
    }
    const standIn = [...this.#standIns.values()].find(({ listed }) => listed.host === host);
    return { host, ...(standIn === undefined ? {} : { standIn: standIn.listed.id }) };
  }

  #standInChanged(id: string, changed: Partial<Pick<StandIn, 'state' | 'needsPerson'>>): void {
    const standIn = this.#standIns.get(id);
    if (standIn !== undefined) {
      Object.assign(standIn, changed);
      this.#tellStandIn(id);
    }
  }

  #tellStandIn(id: string): void {
    const standIn = this.#standIns.get(id);
    const { build } = this.#seams;
    if (standIn === undefined || build === undefined) {
      return;
    }
    const { listed, state, needsPerson } = standIn;
    const { copy } = build.hosts.find(({ host }) => host === listed.host) ?? {};
    const { name, version } =
      (copy === undefined ? undefined : build.interface.packages[copy]) ?? {};
    this.#seams.emit({
      kind: 'standIn',
      standIn: id,
      host: listed.host,
      package: name === undefined || version === undefined ? undefined : { name, version },
      summary: listed.summary,
      panels: listed.panels,
      state,
      needsPerson,
    });
  }
}
