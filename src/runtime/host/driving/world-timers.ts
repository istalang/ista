/**
 * The timers a world's runs wait on (§15.1): which is next, and which are due.
 *
 * - A resident's timers count, and fire, only while the store's work runs (../durable-world.ts
 *   `#storeWorkRuns`): no runtime open over the store, its instances wait.
 * - A resident's due timers fire as a segment of its own, which the world then runs and commits.
 * - **One run's timers of one instant** fire alone (`fire`) for a host that paces its world
 *   (entries/paced-run.ts): they settle as one event (§15.2), and firing less would let a `select`
 *   decide as no run on a clock could.
 */

import type { TimersFired, WaitingTimer } from '../../observer/waits.ts';
import type { Run } from '../../run/run.ts';
import type { Residents } from '../instances/residents.ts';
import type { LiveRuns } from '../live-runs/index.ts';

/** What the timers read of their world. */
interface TimerSeams {
  readonly live: LiveRuns;
  readonly residents: Residents;
  readonly storeWorkRuns: () => boolean;
  /** The world's clock's time, which a segment a late timer starts reads. */
  readonly now: () => bigint;
}

export class WorldTimers {
  readonly #seams: TimerSeams;

  constructor(seams: TimerSeams) {
    this.#seams = seams;
  }

  /** The earliest timer any run waits on: asked at every wait of the world, so it makes no list. */
  next(): bigint | undefined {
    let earliest: bigint | undefined;
    for (const run of this.#runs()) {
      const at = run.timers.next();
      if (at !== undefined && (earliest === undefined || at < earliest)) {
        earliest = at;
      }
    }
    return earliest;
  }

  /** The runs whose timers count, instances before live runs, as they fire at one instant (§15.1). */
  *#runs(): Generator<Run> {
    const { live, residents, storeWorkRuns } = this.#seams;
    if (storeWorkRuns()) {
      for (const { run } of residents.running()) {
        yield run;
      }
    }
    yield* live.runs;
  }

  /**
   * Each run waiting on a timer, with when its earliest comes due, in the order the world fires
   * them: the earliest first, at one instant the instances before the live runs (§15.1).
   */
  waiting(): readonly WaitingTimer[] {
    const waits = [...this.#runs()].flatMap((run) => {
      const at = run.timers.next();
      return at === undefined ? [] : [{ of: run.instance.named, at }];
    });
    return waits.sort((first, second) =>
      first.at < second.at ? -1 : Number(first.at > second.at),
    );
  }

  /** Starts a segment of each running resident with a timer due by `now`; whether any had one. */
  wakeDue(now: bigint): boolean {
    let woke = false;
    for (const resident of this.#seams.residents.running()) {
      woke = resident.wake(now) || woke;
    }
    return woke;
  }

  /**
   * Fires the timers of the run `timer` names alone, those due by its instant, a resident's in a
   * segment starting now, a job's those of the live run serving it; nothing of a run gone since.
   * Live runs are told apart by name, which is their host's to keep so.
   */
  fire({ of, at }: TimersFired): void {
    if (of.kind === 'instance') {
      this.#seams.residents.get(of.name)?.wake(at, this.#seams.now());
    } else {
      const { live } = this.#seams;
      const run =
        of.kind === 'job'
          ? live.jobs.servedBy(of)
          : live.runs.find((each) => each.instance.name === of.name);
      if (run !== undefined) {
        live.fireOf(run, at);
      }
    }
  }
}
