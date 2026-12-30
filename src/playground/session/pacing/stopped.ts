/**
 * Where a breakpoint stopped a run (docs/arch/playground.md, Breakpoints), beside its pace
 * (index.ts), which stands still for it.
 *
 * - **Stopped in two parts:** the pace stands still as the runner goes quiet, before anything more
 *   passes (`broke`); the place is told once the moments of what ran are (`cameTo`), as it is one
 *   of theirs.
 * - **A pause of a breakpoint's is not the person's:** the next clean start plays again, where a
 *   program they paused starts paused.
 * - A step a breakpoint ends answers with its place (step-to.ts), so nothing is told beside it.
 */

import type { Place } from '../../protocol/page-commands.ts';
import type { EventOf } from '../../protocol/page-events.ts';

export class Stopped {
  readonly #emit: (event: EventOf<'hit'>) => void;
  #isPause = false;
  /** Whether a step came to the breakpoint that ended it. */
  #isStep = false;
  /** How many were stopped at, and the one the run stands at. */
  #hits = 0;
  #at: Place | undefined;

  constructor(emit: (event: EventOf<'hit'>) => void) {
    this.#emit = emit;
  }

  /** Whether the pace is paused by a breakpoint, nobody else. */
  get isPause(): boolean {
    return this.#isPause;
  }

  /** A breakpoint was come to: by a step, or else by a run that `wasPlaying` or was paused so. */
  broke(by: { readonly wasPlaying: boolean } | 'step'): void {
    if (by === 'step') {
      this.#isStep = true;
    } else {
      this.#isPause = by.wasPlaying;
    }
  }

  /** The pace is the person's again. */
  release(): void {
    this.#isPause = false;
  }

  /** What ran was told: `place` is where a breakpoint was first come to in it, if one was. */
  cameTo(place: Place | undefined): void {
    if (place !== undefined && !this.#isStep) {
      this.at(place);
    }
    this.#isStep = false;
  }

  /** The run stands at the breakpoint at `place`; or at none, gone on. */
  at(place: Place | undefined): void {
    if (place !== undefined || this.#at !== undefined) {
      this.#at = place;
      this.#hits += place === undefined ? 0 : 1;
      this.#emit({ kind: 'hit', place, hits: this.#hits });
    }
  }

  /** A clean start: nothing stands, and nothing is told of the run that is gone. */
  restart(): void {
    this.#isPause = false;
    this.#at = undefined;
  }
}
