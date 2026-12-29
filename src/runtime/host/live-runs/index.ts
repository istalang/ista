/**
 * The live runs a host's starts are running (§17.3): the program each runs and its options. None is
 * ever persisted, so its name tells nothing of which start it is: its random source is told apart
 * from every other by the count of the runtime's starts before it (live-seeds.ts). A live run's
 * step is its stretch between two waits (§14, *Budgets*): its fuel is refilled as the world drives
 * it after it had nothing ready, never as a drive a host cut short goes on.
 *
 * Where a live run's calls wait is told its host after each step that changed it (binding.ts
 * `HostReports.waiting`): it commits nothing, so no commit tells it.
 *
 * A live run's panic is thrown out of the step driving it, and remembered by what was thrown
 * (`failedBy`), so a world of several starts ends the one that failed (entries/paced-run.ts).
 * Rejected: wrapping what is thrown with its run, which every driver of a world would unwrap.
 */

import type { Wait } from '../../instance-state.ts';
import { letGoOfHost } from '../../run/holders/disposal.ts';
import type { Run } from '../../run/run.ts';
import { waitsOf } from '../../run/waits.ts';
import type { HostReports } from '../binding.ts';
import type { CallingProgram } from '../instances/resident.ts';

export class LiveRuns {
  readonly #running = new Map<Run, CallingProgram>();
  readonly #failed = new WeakMap<object, Run>();
  /** Where each run's calls waited as its host was last told, as text, to tell of a change alone. */
  readonly #told = new WeakMap<Run, string>();
  readonly #waiting: HostReports['waiting'];

  /** Live runs telling `waiting`, a host's, where each one's calls wait as that changes. */
  constructor(waiting?: HostReports['waiting']) {
    this.#waiting = waiting;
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
    }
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

  /** Tells the host where `run`'s calls wait now, if it listens and that changed since it was told. */
  #tellWaits(run: Run): void {
    if (this.#waiting === undefined || !this.#running.has(run)) {
      return;
    }
    const waits = waitsOf(run);
    const text = waitsText(waits);
    if (text !== (this.#told.get(run) ?? '[]')) {
      this.#told.set(run, text);
      this.#waiting(run.instance.name, waits);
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
