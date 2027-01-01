/**
 * What a session keeps of one run (docs/arch/playground.md, The run): its external calls
 * (calls.ts), its starts and contexts (starts-and-contexts.ts), its moments (moments.ts), its statement record
 * (../record/statement-record.ts), its logs, and its stand-ins as they stand. A clean start makes
 * a new one, so nothing of a run outlives it here.
 *
 * - **One order of the calls asked and the lines logged** (`order`), numbered here as each is first heard: a page
 *   lists both in one list, and an event's id is no such order, a call being told again as its standing changes.
 *   A context's lines are heard at its commit, and its calls are a job's, delegated after it: heard in the order written.
 *
 * - **A stand-in is known once its runner loaded** (`loaded`), with which host implements each
 *   extern: a call's host and its stand-in are read from that, whoever answers it.
 * - Each part tells its own events as it changes; this routes what the runner told to the part
 *   it is of.
 * - **A log says where it was written by what its run said of its record** (runtime
 *   `LogRecord.recorded`): a context's are told at its commit, its stream steps further by then. A
 *   stand-in's publishing is no stream's doing.
 */

import { type InputChecks, inputChecksOf } from '../../build/input-check.ts';
import { personAwaited } from '../../history/person-awaited.ts';
import type { TimerNamed } from '../../protocol/awaited.ts';
import type { EventBody } from '../../protocol/page-events.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';
import type { StandInLoaded, Told } from '../../protocol/runner/runner-told.ts';
import type { Turn } from '../../protocol/runner/runner-turns.ts';
import type { Where } from '../../protocol/seen/place.ts';
import type { StepsKept } from '../../record/stream-steps.ts';
import type { BuildHeld } from '../builds.ts';
import { StatementRecord } from '../record/statement-record.ts';
import { Calls } from './calls.ts';
import { Moments } from './moments.ts';
import { PlacesStepped } from './places-stepped.ts';
import { StartsAndContexts } from './starts-and-contexts.ts';

type Loaded = Extract<Told, { kind: 'loaded' }>;

/** What the runner tells that is kept of the run. */
export type ToldOfRun = Extract<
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
      | 'served'
      | 'logged'
      | 'recorded'
      | 'recordStands'
      | 'ended';
  }
>;

interface KeptSeams {
  readonly emit: (event: EventBody) => void;
  /** The session's clock. */
  readonly now: () => number;
  /** The build the run is of; none before the first. */
  readonly build: BuildHeld | undefined;
  /** How many steps of each window of each stream of the statement record are kept, where said. */
  readonly stepsKept: number | undefined;
}

/** A stand-in as it stands. */
interface StandIn {
  readonly listed: StandInLoaded;
  state: unknown;
  /** Where in the run it published `state`. */
  where: Where;
  needsPerson: boolean;
}

/**
 * How many steps of each stream of the statement record are kept, unless the session says. The
 * others' window is the larger: a library runs thousands of steps under a line of the person's.
 * The ORM example's shop, the largest example, tells 53,372 steps in `main`, nearly all a
 * library's and the std's (its jobs are streams of their own, the largest 19,451), so 100,000
 * holds it whole. What a window costs grows with it: reading a stack walks every step held once
 * (7 ms at 25,000, 20 at 77,000), then goes on from there; and a step is about half a kilobyte
 * (37 MB at 77,000), of each stream, on each side of the runner's channel.
 */
const stepsKeptUnlessSaid: StepsKept = { authors: 10_000, others: 100_000 };

type LoadTurn = Extract<Turn, { kind: 'load' }>;

export class RunKept {
  readonly calls: Calls;
  readonly standing: StartsAndContexts;
  readonly moments: Moments;
  readonly record: StatementRecord;
  /** Where a step of the person's stands, by what ran so far. */
  readonly places: PlacesStepped;
  /** The checks of what is given to the build it runs, one reader for every input of the run. */
  readonly checks: InputChecks | undefined;
  readonly #seams: KeptSeams;
  readonly #stepsKept: StepsKept;
  readonly #standIns = new Map<string, StandIn>();
  #loaded: Loaded | undefined;
  /** How many calls asked and lines logged were numbered. */
  #ordered = 0;

  constructor(seams: KeptSeams) {
    this.#seams = seams;
    const { emit, now, build } = seams;
    const { stepsKept } = seams;
    this.#stepsKept =
      stepsKept === undefined ? stepsKeptUnlessSaid : { authors: stepsKept, others: stepsKept };
    this.checks = build && inputChecksOf(build.interface);
    this.calls = new Calls({
      emit,
      now,
      order: () => this.#order(),
      where: (by) => this.#where(by && this.record.stepNow(by), by),
      check: this.checks?.answer ?? (() => undefined),
      implementer: (key) => this.#implementer(key),
    });
    this.moments = new Moments({
      emit,
      now,
      momentAt: (of, frame) => this.record.momentAt(of, frame),
      linesBegun: (of) => this.record.linesBegun(of),
      awaited: (of, wait) => this.standing.awaited(of, wait),
      shown: (of, heard) => this.standing.shown(of, heard),
      passed: (call) => this.calls.passed(call),
      isAtRest: (name) => this.standing.isAtRest(name),
      lineWithNone: (of) =>
        'job' in of ? this.calls.delegatedAt(of.job.context, of.job.number) : undefined,
    });
    this.standing = new StartsAndContexts({
      emit,
      now,
      calls: this.calls,
      moments: this.moments,
      standInOf: (key) => this.#implementer(key)?.standIn,
      shown: (of, value) => this.record.shown(of, value),
      functionCalled: (started) => this.record.functionCalled(started),
    });
    this.record = new StatementRecord({
      emit,
      names: build?.record,
      size: this.#stepsKept,
      awaited: (of, cause) => this.standing.awaited(of, cause),
      runs: (of, called, inputs) => this.standing.runs(of, called, inputs),
    });
    this.places = new PlacesStepped({
      moments: () => this.moments.told,
      outline: (stream) => this.record.outline(stream),
      stackAt: (stream, step) => this.record.framesAt(stream, step),
      delegatedAfter: ({ context, number }) => this.calls.delegatedAfter(context, number),
      madeBy: (context) => this.standing.madeBy(context),
    });
  }

  /** The turn that loads `build` into this run's runner, the real time `now`. */
  loading({ module, interface: described, hosts }: BuildHeld, now: number): LoadTurn {
    return {
      kind: 'load',
      program: module,
      interface: described,
      hosts,
      now,
      stepsKept: this.#stepsKept,
    };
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

  /** The hosts whose stand-in says it waits for the person. */
  get #asking(): readonly string[] {
    return [...this.#standIns.values()]
      .filter(({ needsPerson }) => needsPerson)
      .map(({ listed }) => listed.host);
  }

  /** The calls a module may be answering by itself, its stand-in not waiting for the person. */
  get answering(): readonly number[] {
    const asking = this.#asking;
    return this.calls.withModules
      .filter(({ host }) => host === undefined || !asking.includes(host))
      .map(({ call }) => call);
  }

  /** The person's call that holds back a step of `of`, by itself or through the contexts it awaits. */
  personAwaited(of: RanBy): ReturnType<typeof personAwaited> {
    return personAwaited(of, {
      awaitedBy: (each) => this.standing.awaitedBy(each),
      calls: this.calls.all,
      asking: this.#asking,
    });
  }

  /** Whether nothing of the run goes on, or waits for the person. */
  get isOver(): boolean {
    return this.standing.allAtRest && this.calls.allEnded && !this.needsPerson;
  }

  /**
   * The session fired `timer`: the timers due by then passed of everyone they fire as one with
   * (`StartsAndContexts.firedWith`), who are given, so none of them is told answered by a call
   * its `select` let go of.
   */
  fired({ of, at }: TimerNamed): readonly RanBy[] {
    const together = this.standing.firedWith(of);
    for (const each of together) {
      this.moments.fired({ of: each, at });
    }
    return together;
  }

  /** The run ended: what happened is told, and what was open was never answered. */
  ended(): void {
    this.standing.runEnded(this.calls.crashed);
    this.moments.tell();
    this.calls.runEnded();
  }

  hasStandIn(id: string): boolean {
    return this.#standIns.has(id);
  }

  /** The runner loaded: its stand-ins stand from now. */
  wasLoaded(loaded: Loaded): void {
    this.#loaded = loaded;
    for (const listed of loaded.standIns) {
      const where = this.#where();
      this.#standIns.set(listed.id, { listed, state: undefined, where, needsPerson: false });
      this.#tellStandIn(listed.id);
    }
  }

  /** Keeps what the runner told. */
  heard(told: ToldOfRun): void {
    switch (told.kind) {
      case 'published':
        this.#standInChanged(told.standIn, { state: told.state, where: this.#where() });
        return;
      case 'needsPerson':
        this.#standInChanged(told.standIn, { needsPerson: told.open });
        return;
      case 'called':
        this.calls.called(told);
        this.standing.callChanged(told.by);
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
        this.calls.delegated(told);
        return;
      case 'committed':
        this.standing.committed(told);
        return;
      case 'waiting':
        this.standing.waiting(told.of, told.waits);
        return;
      case 'served':
        this.standing.served(told.job, told.life);
        return;
      case 'logged':
        this.#logged(told.records);
        return;
      case 'recorded':
        this.record.heard(told.of, told.events);
        return;
      case 'recordStands':
        this.record.stands(told.of, told.state);
        return;
      default:
        this.standing.ended(told.start, told.end);
    }
  }

  #logged(records: Extract<Told, { kind: 'logged' }>['records']): void {
    const at = this.#seams.now();
    for (const { by, level, message, fields, site, recorded: events } of records) {
      const step = events === undefined ? undefined : this.record.stepToldBy(by, events);
      const where = this.#where(step, by);
      const recorded = step === undefined ? undefined : this.record.fieldsLogged(by, step);
      const order = this.#order();
      const told = {
        kind: 'log',
        order,
        level,
        text: message,
        fields,
        by,
        at,
        where,
        site,
      } as const;
      this.#seams.emit(recorded === undefined ? told : { ...told, recorded });
    }
  }

  #order(): number {
    this.#ordered += 1;
    return this.#ordered;
  }

  /**
   * Where in the run what happens now does (protocol/seen/place.ts `Where`): before the next moment
   * to happen, and at the step `step` of the stream of `by` where its code did it.
   */
  #where(step?: number, by?: RanBy): Where {
    const before = this.moments.next;
    return step === undefined || by === undefined
      ? { before }
      : { before, ran: { stream: streamOf(by), step } };
  }

  /** The stand-in `standIn` has `text` to say of its own, which no code of the program logged. */
  standInSaid(standIn: string, text: string): void {
    const at = this.#seams.now();
    this.#seams.emit({
      kind: 'log',
      order: this.#order(),
      level: 'error',
      text,
      fields: '{}',
      by: { standIn },
      at,
      where: this.#where(),
      site: undefined,
    });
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

  #standInChanged(
    id: string,
    changed: Pick<StandIn, 'state' | 'where'> | Pick<StandIn, 'needsPerson'>,
  ): void {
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
    const { listed, state, where, needsPerson } = standIn;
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
      where,
      needsPerson,
    });
  }
}
