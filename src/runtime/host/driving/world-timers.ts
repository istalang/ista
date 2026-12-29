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

import type { Run } from '../../run/run.ts';
import type { Residents } from '../instances/residents.ts';
import type { LiveRuns } from '../live-runs/index.ts';

/** A run waiting on a timer: a live run or an instance, and when its earliest timer is due. */
export interface WaitingTimer {
  readonly instance: string;
  readonly live: boolean;
  readonly at: bigint;
}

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

  /** The earliest timer any run waits on. */
  next(): bigint | undefined {
    return this.waiting()[0]?.at;
  }

  /**
   * Each run waiting on a timer, with when its earliest comes due, in the order the world fires
   * them: the earliest first, at one instant the instances before the live runs (§15.1).
   */
  waiting(): readonly WaitingTimer[] {
    const { live, residents, storeWorkRuns } = this.#seams;
    const instances = storeWorkRuns() ? residents.running().map(({ run }) => run) : [];
    const waits = (isLive: boolean) => (run: Run) => {
      const at = run.timers.next();
      return at === undefined ? [] : [{ instance: run.instance.name, live: isLive, at }];
    };
    return [...instances.flatMap(waits(false)), ...live.runs.flatMap(waits(true))].sort(
      (first, second) => (first.at < second.at ? -1 : Number(first.at > second.at)),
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
   * segment starting now; nothing of a run gone since. Live runs are told apart by name, which is
   * their host's to keep so.
   */
  fire({ instance, live, at }: WaitingTimer): void {
    if (live) {
      const run = this.#seams.live.runs.find((each) => each.instance.name === instance);
      if (run !== undefined) {
        this.#seams.live.fireOf(run, at);
      }
    } else {
      this.#seams.residents.get(instance)?.wake(at, this.#seams.now());
    }
  }
}
