/**
 * The moments playing stays where it is before the clock moves (pacing/index.ts), each for
 * something: the jump about to be made, a call a module may be answering. Each is stayed for by
 * itself, for real time, and once for as long as it is asked about: it is called off, and
 * forgotten, as soon as it is no longer what is stayed for, so none outlives its reason and what
 * comes after it gets a whole one. A pause forgets them all: playing again stays anew.
 */

import type { Watching } from '../runner-link.ts';

type Stay = { readonly isOver: true } | { readonly isOver: false; readonly callOff: () => void };

export class Stays<Reason> {
  readonly #every: Watching['every'];
  readonly #stays = new Map<Reason, Stay>();

  constructor(every: Watching['every']) {
    this.#every = every;
  }

  /**
   * Whether each of `reasons` was stayed for, `milliseconds` each, 0 none. One that wasn't yet is
   * from now, `then` done as it ends; one stayed for that is not among them is called off.
   */
  areOver(reasons: readonly Reason[], milliseconds: number, then: () => void): boolean {
    for (const reason of [...this.#stays.keys()].filter((each) => !reasons.includes(each))) {
      this.#callOff(reason);
    }
    if (milliseconds === 0) {
      return true;
    }
    for (const reason of reasons.filter((each) => !this.#stays.has(each))) {
      const callOff = this.#every(milliseconds, () => {
        callOff();
        this.#stays.set(reason, { isOver: true });
        then();
      });
      this.#stays.set(reason, { isOver: false, callOff });
    }
    return reasons.every((reason) => this.#stays.get(reason)?.isOver);
  }

  /** Calls every stay off, and forgets the ones that are over. */
  clear(): void {
    for (const reason of [...this.#stays.keys()]) {
      this.#callOff(reason);
    }
  }

  #callOff(reason: Reason): void {
    const stay = this.#stays.get(reason);
    if (stay?.isOver === false) {
      stay.callOff();
    }
    this.#stays.delete(reason);
  }
}
