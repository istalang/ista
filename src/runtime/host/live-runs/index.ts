/**
 * The live runs a host's starts are running (§17.3): the program each runs and its options. None is
 * ever persisted, so its name tells nothing of which start it is: its random source is told apart
 * from every other by the count of the runtime's starts before it (live-seeds.ts). A live run's
 * step is its stretch between two waits (§14, *Budgets*): its fuel is refilled as the world drives
 * it after it had nothing ready, never as a drive a host cut short goes on.
 *
 * Where a live run's calls wait is told its host after each step that changed it (observer/observer.ts
 * `RunObserver.waiting`): it commits nothing, so no commit tells it. Those of a job it serves are
 * told as the job's, apart from its own (jobs-served.ts).
 *
 * A live run's panic is thrown out of the step driving it, and remembered by what was thrown
 * (`failedBy`), so a world of several starts ends the one that failed (entries/paced-run.ts).
 * Rejected: wrapping what is thrown with its run, which every driver of a world would unwrap.
 */

import type { JobEnd, RunObserver } from '../../observer/observer.ts';
import { type JobRan, type Ran, ranKey } from '../../observer/runs.ts';
import type { Wait } from '../../observer/waits.ts';
import { letGoOfHost } from '../../run/holders/disposal.ts';
import type { Run } from '../../run/run.ts';
import type { CallingProgram } from '../instances/resident.ts';
import type { JobsServed } from './jobs-served.ts';

export class LiveRuns {
  readonly #running = new Map<Run, CallingProgram>();
  readonly #failed = new WeakMap<object, Run>();
  /**
   * Where the calls of each run, and of each job one serves, waited as its host was last told, as
   * text, to tell of a change alone.
   */
  readonly #told = new Map<string, string>();
  readonly #observer: RunObserver | undefined;
  /** The jobs its runs serve: its runtime's. */
  readonly jobs: JobsServed;

  /**
   * Live runs serving `jobs`, where each one's calls wait told `observer`, if the host has one, as
   * it changes.
   */
  constructor(observer: RunObserver | undefined, jobs: JobsServed) {
    this.#observer = observer;
    this.jobs = jobs;
  }

  /** Has `run` run the program and options `start` says, until it ends. */
  began(run: Run, start: CallingProgram): void {
    this.#running.set(run, start);
  }

  /** Lets go of `run`, which ended, ending what a panic left it with its host (§12). */
  ended(run: Run): void {
    try {
      letGoOfHost(run);
    } finally {
      this.#running.delete(run);
      this.#told.delete(ranKey(run.instance.named));
      for (const { job } of this.jobs.of(run)) {
        this.jobEnded(job, 'stopped');
      }
    }
  }

  /** The attempt `job` of a delegated job is over, ended as `how` says. */
  jobEnded(job: JobRan, how: JobEnd): void {
    this.#told.delete(ranKey(job));
    this.jobs.ended(job, how);
  }

  /** How `run` started, while it runs; undefined for any other run. */
  of(run: Run): CallingProgram | undefined {
    return this.#running.get(run);
  }

  /** The live runs running now, in the order they started. */
  get runs(): readonly Run[] {
    return [...this.#running.keys()];
  }

  /**
   * Drives each run until it has nothing ready or `done` says the host's run is done; whether any ran
   * anything.
   */
  drive(done: () => boolean): boolean {
    let busy = false;
    for (const run of this.runs) {
      busy = this.#stepped(run, () => run.takeArrivals(done)) || busy;
      busy = this.#stepped(run, () => run.drain(done)) || busy;
    }
    return busy;
  }

  /** Fires each run's timers due by `now`. */
  fireDue(now: bigint): void {
    for (const run of this.runs) {
      this.fireOf(run, now);
    }
  }

  /** Fires `run`'s timers due by `due`. */
  fireOf(run: Run, due: bigint): void {
    this.#stepped(run, () => run.fireDue(due));
  }

  /** The live run whose step threw `error`; none for what no step of one threw. */
  failedBy(error: unknown): Run | undefined {
    return isObject(error) ? this.#failed.get(error) : undefined;
  }

  /** Tells the host where `run`'s calls wait now, if it watches and that changed since it was told. */
  #tellWaits(run: Run): void {
    if (this.#observer === undefined || !this.#running.has(run)) {
      return;
    }
    const waits = run.waitsWithJobs();
    const serving: readonly Ran[] = [
      run.instance.named,
      ...this.jobs.of(run).map(({ job }) => job),
    ];
    for (const ran of serving) {
      const key = ranKey(ran);
      const job = ran.kind === 'job' ? key : undefined;
      const own = waits.flatMap((each) =>
        (each.job === undefined ? undefined : ranKey(each.job)) === job ? [each.wait] : [],
      );
      const text = waitsText(own);
      if (text !== (this.#told.get(key) ?? '[]')) {
        this.#told.set(key, text);
        this.#observer.waiting(ran, own);
      }
    }
  }

  /** What `step` of `run` gives, its fuel whole if it waited; what it throws is remembered as `run`'s. */
  #stepped<Given>(run: Run, step: () => Given): Given {
    refilledAfterWaiting(run);
    try {
      const given = step();
      this.#tellWaits(run);
      return given;
    } catch (error) {
      if (isObject(error)) {
        this.#failed.set(error, run);
      }
      throw error;
    }
  }
}

/** Canonical enough to compare two readings of one run's waits: a timer's instant as text. */
const waitsText = (waits: readonly Wait[]): string =>
  JSON.stringify(waits, (_, value: unknown) => (typeof value === 'bigint' ? String(value) : value));

const isObject = (thrown: unknown): thrown is object =>
  typeof thrown === 'object' && thrown !== null;

/** Starts `run`'s next step where it waited, having nothing ready: its fuel whole again. */
function refilledAfterWaiting(run: Run): void {
  if (run.queue.empty) {
    run.fuel.refill();
  }
}
