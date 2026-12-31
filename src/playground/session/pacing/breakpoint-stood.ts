/**
 * Where the run stands at a breakpoint, as the page is told it (the `hit` event), for the pace
 * (pacing/index.ts). A stand is told whole, the move of the clock it cut with its place, so
 * neither outlives the other: no path to a stop, or away from one, has a field to remember.
 */

import type { EventBody, EventOf } from '../../protocol/page-events.ts';

type Hit = Omit<EventOf<'hit'>, 'kind'>;

/** A place stood at with what the stop cut, or none of either. */
type Stand = Pick<Hit, 'place' | 'cutMove'>;

const nowhere: Stand = { place: undefined, cutMove: undefined };

export class BreakpointStood {
  readonly #emit: (event: EventBody) => void;
  #hit: Hit = { ...nowhere, hits: 0, missed: false };

  constructor(emit: (event: EventBody) => void) {
    this.#emit = emit;
  }

  get isAtOne(): boolean {
    return this.#hit.place !== undefined;
  }

  /** The run stands at `stand`, one more stop. */
  at(stand: Stand): void {
    this.#told({ ...this.#hit, ...stand, hits: this.#hit.hits + 1 });
  }

  /** Something passes: the run stands at no breakpoint any more. */
  goesOn(): void {
    if (this.isAtOne) {
      this.#told({ ...this.#hit, ...nowhere });
    }
  }

  /** A breakpoint was passed over unseen, told once. */
  missedOne(): void {
    if (!this.#hit.missed) {
      this.#told({ ...this.#hit, missed: true });
    }
  }

  /** A clean start: at none, none missed; the count of stops is the session's, and goes on. */
  restarts(): void {
    this.#hit = { ...nowhere, hits: this.#hit.hits, missed: false };
  }

  #told(hit: Hit): void {
    this.#hit = hit;
    this.#emit({ kind: 'hit', ...hit });
  }
}
