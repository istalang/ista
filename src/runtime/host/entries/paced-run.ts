/**
 * A paced run: one world holding every start and context call of a host, driven by an admission
 * the host gives (../driving/world-driving.ts `Admit`).
 *
 * - **One world.** `deployed`'s calls each run in a world of their own (entry-worlds.ts); a paced
 *   run's share one, so a start joins the contexts an earlier one began, and no context runs in two
 *   worlds at once.
 * - **A host's own start is its plainest case** (programs.ts `started`): one start, let on by the
 *   clock and the host's answers, driven until it ends. A host that decides what happens next (a
 *   playground's runner) gives an admission of its own: it settles one answer its externs held, or
 *   fires one run's timers of one instant (`timers`, `fire`), and the world runs what that readied.
 * - **Each start ends by itself,** told as it does: its outcome settling ends it finished, and its
 *   live run's panic ends it failed, the others going on. What no start threw fails the drive.
 * - **Contexts outlive the starts** only while something serves them (`serve`): with no live code
 *   of the program's holding a runtime open, their timers wait and their jobs are not run (§17.1).
 * - The names of a paced run's starts are its host's to keep apart: a timer is fired by its run's.
 * - Rejected: pacing through the clock and wrapped externs alone, with a world per start. Every
 *   timer due at the released time fires at once, across instances, and a second start runs the
 *   contexts twice.
 */

import type { LiveEnd } from '../../../definition/run/live-ends.ts';
import type { Answer, LogRecord } from '../../instance-state.ts';
import type { Shown } from '../../observer/record.ts';
import type { TimersFired, WaitingTimer } from '../../observer/waits.ts';
import type { Future } from '../../run/objects/future.ts';
import type { Run } from '../../run/run.ts';
import { type Admit, type Driven, runUntil } from '../driving/world-driving.ts';
import type { DurableWorld } from '../durable-world.ts';
import type { WorldProgram } from '../programs/program.ts';
import { called, type HostContextCall, servingJobs } from './activation.ts';
import { endOf, type Started, type StartRequest, starting } from './live-start.ts';

/** What a paced run tells its host, beside what its world reports (../binding.ts). */
export interface PacedTold {
  /**
   * A start ended, by its name; `returned` is what it gave as its run's record shows a value, at a result's own size, none
   * where it gave nothing or its run tells no record.
   */
  readonly ended: (start: string, end: LiveEnd, returned: Shown | undefined) => void;
  /** Live code logged a record, told as it logs it: no commit holds a live run's records back. */
  readonly logged: (record: LogRecord) => void;
  /** A host's call into a context ended, told once the context committed it. */
  readonly answered?: (answer: Answer) => void;
}

/** A start still running: its body, what its root call gave, and its live run. */
interface Going extends Started {
  readonly name: string;
  readonly given: Future;
}

export class PacedRun {
  readonly #world: DurableWorld;
  readonly #program: WorldProgram;
  readonly #told: PacedTold;
  readonly #going = new Set<Going>();

  /** A paced run of `program` in `world`, which it alone drives. */
  constructor(world: DurableWorld, program: WorldProgram, told: PacedTold) {
    this.#world = world;
    this.#program = program;
    this.#told = told;
  }

  /**
   * Starts the function `request` names, `main` by default, as the live run `name`. One the runtime
   * refuses (../../refusal.ts: no such start, arguments its codecs don't take) throws so, nothing
   * of it left running: its host tells that one start failed, and drives on.
   */
  start(name: string, request: StartRequest = {}): void {
    const { logged } = this.#told;
    const { run, steps } = starting(this.#world, this.#program, { ...request, name, logged });
    const pending = steps.next();
    if (pending.done === true) {
      // Refused, or simple code, which gave its outcome at once.
      this.#tellEnd(name, run, pending.value);
    } else {
      this.#going.add({ name, steps, given: pending.value, run });
    }
  }

  /** Makes the host's `call` into `context`, which it makes if the call may and none is held. */
  call(context: string, call: HostContextCall): void {
    called(this.#world, this.#program, context, {
      call,
      held: this.#world.residents.held(context),
    });
  }

  /**
   * Keeps the contexts running with no live code of the program's holding a runtime open, their
   * jobs served by a live run named `name`; what stops it.
   */
  serve(name: string): () => void {
    const stopServing = servingJobs(this.#world, this.#program, name);
    if (stopServing !== undefined) {
      return stopServing;
    }
    // A program that delegates nothing has no loop to serve, and its contexts' timers still need a runtime open.
    const runtime = this.#world.openServing(this.#program);
    return () => this.#world.close(runtime);
  }

  /** The names of the starts still running. */
  get running(): readonly string[] {
    return [...this.#going].map(({ name }) => name);
  }

  /**
   * Each run waiting on a timer, in the order the clock would fire them
   * (../driving/world-timers.ts).
   */
  timers(): readonly WaitingTimer[] {
    return this.#world.timers.waiting();
  }

  /** Fires the timers of the run `timer` names alone, those due by its instant: one admission. */
  fire(timer: TimersFired): void {
    this.#world.timers.fire(timer);
  }

  /**
   * Drives the world, letting in what `admit` does, each start ending as its outcome settles or its
   * live run panics, until `until` says so after one did, or `admit` stops it; why it stopped.
   */
  async drive(admit: Admit, until: () => boolean = () => false): Promise<Driven> {
    while (!until()) {
      let driven: Driven = 'done';
      try {
        // biome-ignore lint/performance/noAwaitInLoops: each turn runs what the last one's admission readied.
        driven = await runUntil(this.#world, () => this.#anySettled(), {
          admit: (world, done) => {
            this.#tellAnswers();
            return admit(world, done);
          },
        });
      } catch (error) {
        const failed = this.#startOf(this.#world.failedLive(error));
        if (failed === undefined) {
          throw error;
        }
        this.#end(failed, failed.steps.throw(error));
      }
      for (const each of [...this.#going]) {
        if (each.given.settled) {
          this.#end(each, each.steps.next(each.given.value));
        }
      }
      // The instances an ended start reached go on as far as they can without waiting.
      this.#world.drain();
      this.#tellAnswers();
      if (driven !== 'done') {
        return driven;
      }
    }
    return 'done';
  }

  /** Whether a start's outcome settled: asked at every step of the world, so it makes nothing. */
  #anySettled(): boolean {
    for (const { given } of this.#going) {
      if (given.settled) {
        return true;
      }
    }
    return false;
  }

  /** Ends every start still running as unsettled: its driver waits for it no longer. */
  leaveUnsettled(): void {
    for (const each of [...this.#going]) {
      this.#end(each, each.steps.next(undefined));
    }
  }

  #end(start: Going, step: IteratorResult<Future, LiveEnd>): void {
    this.#going.delete(start);
    this.#tellEnd(start.name, start.run, endOf(step, 'A start yields its future once.'));
  }

  #tellEnd(name: string, run: Run, end: LiveEnd): void {
    const returned = end.kind === 'finished' ? run.recorder?.shownResult(end.value) : undefined;
    this.#told.ended(name, end, returned);
  }

  #startOf(run: Run | undefined): Going | undefined {
    return run === undefined ? undefined : [...this.#going].find((each) => each.run === run);
  }

  #tellAnswers(): void {
    for (const answer of this.#world.answers.splice(0)) {
      this.#told.answered?.(answer);
    }
  }
}
