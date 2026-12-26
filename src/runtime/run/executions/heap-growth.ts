/**
 * How far a step may grow its process's heap (§14, *Budgets*), for a run given the heap's readings
 * (definition/run/side-programs.ts `ProcessHeap`): a side run, a constant's or a manifest's, whose
 * failure is otherwise the toolchain's own death.
 *
 * - **Beside fuel, not in its place.** Fuel prices what code builds
 *   (foundation/language/fuel-units.ts) and stops a run at the same point every time. Two things it
 *   can't price cheaply: a string `+` joins without copying, which its first read then writes out
 *   whole, and an `Int` of any size an operation makes for a unit. This bounds both by what the
 *   heap really took. Measured (docs/work/done/compile-time-functions/research/
 *   spike-memory-bound.md): without the by-size charges a doubling spread is never looked at, and a
 *   stretch between two looks overshoots without bound, so neither mechanism does alone.
 * - **Looked at each time `lookEvery` units of fuel run out** (fuel.ts), riding the compare compiled
 *   code already makes: nothing per unit, and within noise on a loop of twenty million turns, where
 *   a look every thousand cost 5%.
 * - **The limit** is `mayGrow`, or half of what the engine has left at the step's start if that is
 *   less: a language server near its limit dies on a fixed allowance.
 * - **Not the same point on every run**: what the engine has collected by a look is its own
 *   business, so a durable step is never given one (a retry must panic alike); a side run's result
 *   is an error either way. Garbage a run dropped counts until collected: two loops dropping
 *   millions of values peaked under 30 MB.
 */

import type { ProcessHeap } from '../../../definition/run/side-programs.ts';
import { heapOverrunMessage } from '../../../foundation/language/failure-messages.ts';
import { Panic } from '../../natives/panic.ts';

/** The units of fuel between two looks at the heap. */
export const lookEvery = 10_000;

/** The bytes a step may grow the heap by, 512 MB, where the engine has twice as much left. */
const mayGrow = 0x20_00_00_00;

/** A step's bound on the heap's growth, from where the heap stands as it is made. */
export class HeapGrowth {
  readonly #heap: ProcessHeap;
  readonly #start: number;
  readonly #allowed: number;

  constructor(heap: ProcessHeap) {
    this.#heap = heap;
    this.#start = heap.used();
    this.#allowed = Math.min(mayGrow, (heap.limit - this.#start) / 2);
  }

  /** Panics where the heap grew past what the step may grow it by. */
  look(): void {
    if (this.#heap.used() - this.#start > this.#allowed) {
      throw new Panic(heapOverrunMessage);
    }
  }
}
