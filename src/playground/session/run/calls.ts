/**
 * The external calls of a run, as its session records them (docs/arch/playground-plugins.md),
 * and the answers held: every call and its result, whatever module implements it, with its
 * context, its line, when it was asked and answered, and who answered.
 *
 * - **A call is open, answered and held, or done.** An answer, a module's or a person's, is held
 *   here in the order it was given, and is done once the session lets it through (`take`). A
 *   synchronous call is done as it is told answered: the program never waited for the session.
 * - **Checked before it is held** (build/input-check.ts): a module's answer that doesn't fit its
 *   call's type is held as the crash it would be.
 * - **Unanswered:** a call open as the run ended was never answered, and so is one the
 *   program let go of once a crash was let through: that is the crash unwinding what awaited
 *   beside it, not the program choosing.
 * - **Where it was made** is the context that delegated the job whose live code called, where one
 *   did, at the line of the call itself, else of that `delegate`. The author's line that led to
 *   it is read the same way: a job's own code is often a library's alone, and the line of theirs
 *   that had it delegated is up the stack of the `delegate`.
 * - **Where in the run it was asked, and ended** (protocol/ran-by.ts `Where`): at the step its
 *   stream stood at as the runner told of it, which it tells at once. A job's live code is no
 *   stream's: its call was asked where its `delegate` stood, as the wait on the job says it was,
 *   and ends by no stream's code. A job run again, its first call let go, asks anew where the
 *   run stands then: the `delegate`'s place is its first call's alone. An answer is let through with nothing running.
 */

import { functionName } from '../../../definition/keys/spelled-names.ts';
import type { Delegation, JobLink } from '../../../runtime/observer/jobs.ts';
import type { InputChecks } from '../../build/input-check.ts';
import type { Answerer, EventOf } from '../../protocol/page-events.ts';
import { type RanBy, streamOf, type Where } from '../../protocol/ran-by.ts';
import { listedOf } from '../../protocol/runner/call-listed.ts';
import type { CallWords, Outcome, Told } from '../../protocol/runner/runner-told.ts';

type CallShown = EventOf<'call'>;
type Called = Extract<Told, { kind: 'called' }>;

/** What the calls read of their session. */
interface CallSeams {
  readonly emit: (event: CallShown) => void;
  readonly now: () => number;
  /** The next number of the run's one order of what a page lists by it: a call asked, a line logged. */
  readonly order: () => number;
  /** Where in the run what happens now does: by the code of `by` as its stream stands, by no stream's with none. */
  readonly where: (by: RanBy | undefined) => Where;
  readonly check: InputChecks['answer'];
  /** The host that implements the extern `key`, and its stand-in's id if it is one. */
  readonly implementer: (
    key: string,
  ) => { readonly host: string; readonly standIn?: string } | undefined;
}

const jobKey = ({ instance, job }: JobLink) => `${instance} ${job}`;
const fillingKey = (of: RanBy, future: number) => `${streamOf(of)} ${future}`;

/** A crash let through to the call `call`, which `by` made, with the crash's words. */
export interface Crashed {
  readonly call: number;
  readonly by: RanBy;
  readonly message: string;
}

export class Calls {
  readonly #seams: CallSeams;
  readonly #calls = new Map<number, CallShown>();
  /** The calls answered and held, in the order they were. */
  readonly #held: number[] = [];
  /** Where each delegated job's `delegate` stood, its lines and its place in the run. */
  readonly #delegations = new Map<string, Delegation & { readonly where: Where }>();
  /** The calls each job's live code made, in order: a wait on the job is tied to the last not let go of. */
  readonly #madeBy = new Map<string, number[]>();
  /** The calls a job's live code made: no stream's code stands where one happens. */
  readonly #byJobs = new Set<number>();
  /** How many calls stand in each state, counted as they change: asked at every pace. */
  readonly #counts = new Map<CallShown['state'], number>();
  /** The call filling each future, by the runs it is of and its id there. */
  readonly #fillings = new Map<string, number>();
  /** The call a crash was let through to, once one was. */
  #crashedBy: number | undefined;

  constructor(seams: CallSeams) {
    this.#seams = seams;
  }

  /** The call a crash was let through to: its run ends once the program has it. */
  get crashedBy(): number | undefined {
    return this.#crashedBy;
  }

  /** The call a crash was let through to, by who made it, with the crash's words. */
  get crashed(): Crashed | undefined {
    if (this.#crashedBy === undefined) {
      return undefined;
    }
    const { by, outcome } = this.#calls.get(this.#crashedBy) ?? {};
    return by === undefined || outcome?.kind !== 'crash'
      ? undefined
      : { call: this.#crashedBy, by, message: outcome.message };
  }

  /** The calls answered and held that a step lets through, in the order they will pass. */
  get held(): readonly number[] {
    return this.#held.filter((call) => !this.#isPlumbing(call));
  }

  /**
   * The first call held that its stand-in described as plumbing of its own (`CallWords.listed` nowhere):
   * no line of the program's, so no stop, and its answer passes by itself.
   */
  get plumbingHeld(): number | undefined {
    return this.#held.find((call) => this.#isPlumbing(call));
  }

  #isPlumbing(call: number): boolean {
    return listedOf(this.#calls.get(call)?.words) === 'nowhere';
  }

  /** Whether a call is open: one its module, or the person, may still answer. */
  get anyOpen(): boolean {
    return this.#count('open') > 0;
  }

  /** The calls open and not left for the person: their module may still answer each. */
  get withModules(): readonly CallShown[] {
    return [...this.#calls.values()].filter(({ state, toAnswer }) => state === 'open' && !toAnswer);
  }

  /** Every call of the run, by its number. */
  get all(): ReadonlyMap<number, CallShown> {
    return this.#calls;
  }

  /** Whether a call is left for the person to answer. */
  get anyForPerson(): boolean {
    return [...this.#calls.values()].some(({ state, toAnswer }) => state === 'open' && toAnswer);
  }

  /** Whether every call has ended: done, let go of, or never answered. */
  get allEnded(): boolean {
    return this.#count('open') + this.#count('held') === 0;
  }

  #count(state: CallShown['state']): number {
    return this.#counts.get(state) ?? 0;
  }

  /** How the call `call` was answered, once its answer passed to the program. */
  passed(call: number): Outcome | undefined {
    const known = this.#calls.get(call);
    return known?.state === 'done' ? known.outcome : undefined;
  }

  of(call: number): CallShown | undefined {
    return this.#calls.get(call);
  }

  /** The call filling the future `future` of the runs of `of`: what a wait on it, or a value, names. */
  filling(of: RanBy, future: number): CallShown | undefined {
    const call = this.#fillings.get(fillingKey(of, future));
    return call === undefined ? undefined : this.#calls.get(call);
  }

  /**
   * The last call the live code of `by`'s job `job` made that the program did not let go of: the
   * one a wait on the job is on, open or answered; none of a start's, which delegates none.
   */
  madeByJob(by: RanBy, job: number): CallShown | undefined {
    const delegated = 'context' in by ? jobKey({ instance: by.context, job }) : undefined;
    if (delegated === undefined) {
      return undefined;
    }
    return (this.#madeBy.get(delegated) ?? [])
      .map((call) => this.#calls.get(call))
      .findLast((call) => call !== undefined && call.state !== 'withdrawn');
  }

  delegated(delegation: Delegation): void {
    const where = this.#seams.where({ context: delegation.instance });
    this.#delegations.set(jobKey(delegation), { ...delegation, where });
  }

  called({ call, key, arguments: passed, by, job, waits, fills, ...stood }: Called): void {
    const delegated = job === undefined ? undefined : jobKey(job);
    const delegation = delegated === undefined ? undefined : this.#delegations.get(delegated);
    // A job run again asks anew, where the run then stands: only its first call is its `delegate`'s.
    const made = delegated === undefined ? undefined : (this.#madeBy.get(delegated) ?? []);
    const isFirst = made === undefined || made.length === 0;
    if (delegated !== undefined && made !== undefined) {
      this.#madeBy.set(delegated, [...made, call]);
      this.#byJobs.add(call);
    }
    if (fills !== undefined) {
      this.#fillings.set(fillingKey(fills.in, fills.future), call);
    }
    this.#set({
      kind: 'call',
      call,
      order: this.#seams.order(),
      state: 'open',
      toAnswer: false,
      key,
      waits,
      arguments: passed,
      asked: this.#seams.now(),
      askedWhere:
        (isFirst ? delegation?.where : undefined) ??
        this.#seams.where(job === undefined ? by : undefined),
      host: this.#seams.implementer(key)?.host,
      by,
      site: stood.site ?? delegation?.site,
      authorSite: stood.authorSite ?? delegation?.authorSite,
    });
  }

  /** The call is left for the person. */
  leftForPerson(call: number): void {
    this.#change(call, () => ({ toAnswer: true }));
  }

  described(call: number, words: CallWords): void {
    this.#change(call, (known) => ({ words: { ...known.words, ...words } }));
  }

  withdrawn(call: number): void {
    this.#unhold(call);
    const state = this.#crashedBy === undefined ? 'withdrawn' : 'unanswered';
    // Whose it was stays as it was left: its state says it is nobody's from here, and a page
    // looking at an earlier place, where it was open, still knows whom it waited for.
    this.#change(call, (known) =>
      known.endedWhere === undefined ? { state, endedWhere: this.#whereNow(known) } : {},
    );
  }

  /** The run ended: every call still open was never answered. */
  runEnded(): void {
    for (const { call, state } of [...this.#calls.values()]) {
      if (state === 'open') {
        this.#change(call, () => ({
          state: 'unanswered',
          endedWhere: this.#seams.where(undefined),
        }));
      }
    }
  }

  /** The module of the call answered it. */
  answeredByModule(call: number, outcome: Outcome): void {
    const known = this.#calls.get(call);
    const implementer = known === undefined ? undefined : this.#seams.implementer(known.key);
    if (known === undefined || implementer === undefined) {
      return;
    }
    const { host, standIn } = implementer;
    const wrong = outcome.kind === 'value' ? this.#seams.check(known.key, outcome.json) : undefined;
    this.#answered(
      known,
      wrong === undefined
        ? outcome
        : {
            kind: 'crash',
            message: `${host} gave what doesn't fit ${functionName(known.key)}: ${wrong}`,
          },
      standIn === undefined ? { kind: 'service', host } : { kind: 'standIn', host, standIn },
    );
  }

  /** The person answers the open call `call`; why not, where it is refused. */
  answeredByPerson(call: number, outcome: Outcome): string | undefined {
    const known = this.#calls.get(call);
    if (known === undefined || known.state !== 'open' || !known.waits) {
      return 'No such call is open.';
    }
    const wrong = outcome.kind === 'value' ? this.#seams.check(known.key, outcome.json) : undefined;
    if (wrong === undefined) {
      this.#answered(known, outcome, { kind: 'person' });
    }
    return wrong;
  }

  /** The answer held of the call `call`, taken to be let through: its call is done. */
  take(call: number): { readonly call: number; readonly outcome: Outcome } | undefined {
    const { outcome } = (this.#held.includes(call) ? this.#calls.get(call) : undefined) ?? {};
    if (outcome === undefined) {
      return undefined;
    }
    this.#unhold(call);
    this.#change(call, () => ({ state: 'done', endedWhere: this.#seams.where(undefined) }));
    if (outcome.kind === 'crash') {
      this.#crashedBy = call;
    }
    return { call, outcome };
  }

  #answered(known: CallShown, outcome: Outcome, answerer: Answerer): void {
    if (known.state !== 'open') {
      return;
    }
    // A module answers as its call is made, in the code that made it; a person with nothing running.
    const answeredWhere =
      answerer.kind === 'person' ? this.#seams.where(undefined) : this.#whereNow(known);
    const answered = {
      outcome,
      answerer,
      answered: this.#seams.now(),
      answeredWhere,
      toAnswer: false,
    };
    if (known.waits) {
      this.#held.push(known.call);
    }
    this.#set(
      known.waits
        ? { ...known, ...answered, state: 'held' }
        : { ...known, ...answered, state: 'done', endedWhere: answeredWhere },
    );
  }

  /** Where in the run the code that made `call` stands now. */
  #whereNow({ call, by }: CallShown): Where {
    return this.#seams.where(this.#byJobs.has(call) ? undefined : by);
  }

  #unhold(call: number): void {
    const at = this.#held.indexOf(call);
    if (at >= 0) {
      this.#held.splice(at, 1);
    }
  }

  #change(call: number, changed: (known: CallShown) => Partial<CallShown>): void {
    const known = this.#calls.get(call);
    if (known !== undefined) {
      this.#set({ ...known, ...changed(known) });
    }
  }

  #set(call: CallShown): void {
    const before = this.#calls.get(call.call)?.state;
    if (before !== undefined) {
      this.#counts.set(before, this.#count(before) - 1);
    }
    this.#counts.set(call.state, this.#count(call.state) + 1);
    this.#calls.set(call.call, call);
    this.#seams.emit(call);
  }
}
