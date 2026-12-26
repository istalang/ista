/**
 * A run's fuel (§14, *Budgets*; host/binding.ts `Budget`): what one step of it may still spend.
 *
 * - **What spends it.** Compiled code spends a unit as each entry starts running, a call or a frame
 *   resumed, and as control reaches an instruction a later one jumps back to, so every loop and every
 *   recursion pays per turn (codegen/control/fuel.ts). A native spends one unit per call, plus what
 *   it declared its work costs in the elements it walks or makes (natives/costs.ts). The language's
 *   own walks spend too: joining strings (`concat`), `==` and a map key's hashing per step they walk
 *   (the run's `ValueSemantics.charging`), a copy per part.
 * - **What a step builds spends by its size**: a unit stands for a bounded number of bytes
 *   (foundation/language/fuel-units.ts, which names each weight once), so a step building values
 *   without end runs out of fuel before its host runs out of memory. Compiled code spends for each
 *   value it builds (codegen/control/built-units.ts); the run spends for what only it can count.
 *   Two things stay unpriced, a string `+` joined and an `Int`'s size (§14): a side run bounds them
 *   by the heap it really grew (./heap-growth.ts).
 * - **One check, budgeted or not.** Compiled code decrements `left` and calls `ranOut` once it falls
 *   below zero. Without a budget `ranOut` hands out another chunk, so a budgeted run executes the
 *   same check as an unbudgeted one, the same decrement and compare of a small integer. Measured
 *   against the code without fuel (`npm run bench`, 2026-12-15, interleaved runs on one machine): the
 *   Int loop 750–774 hz against 749–771, the holders' churn 6.5–6.7 against 6.4, a change of the
 *   supplier form 1117–1137 against 1101–1133, so within the benchmarks' noise. The check a built
 *   value's line carries (2026-12-26, three interleaved rounds, best time a turn): the holders'
 *   churn 135–143 ms against 141–143, the Int loop 0.94–1.01 against 0.93–1.02, the supplier form
 *   1.14–1.21 against 1.14–1.29, within the noise as well.
 * - **Refilled per step** by the world driving the run (host/durable-world.ts), at a segment's start
 *   or a live run's drive, so a segment run again spends exactly what its first run spent.
 * - Out of fuel, the step panics where its code stands (§12): a panicked segment commits nothing.
 *   Its panic is an `OutOfFuel`, so a run's end says it ran out (`outOfFuel`) without reading the
 *   message.
 */

import type { ProcessHeap } from '../../../definition/run/side-programs.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import { HeapGrowth, lookEvery } from './heap-growth.ts';
import { OutOfFuel } from './out-of-fuel.ts';

/**
 * What an unbudgeted run counts down before taking another chunk: under 2^30, so `left` stays a
 * small integer the engine decrements in place.
 */
const chunk = 0x3f_ff_ff_ff;

export class Fuel {
  /** Units left before `ranOut` is called; compiled code decrements it in place. */
  left: number;
  /** The units a step may spend; none without a budget. */
  readonly #limit: number | undefined;
  /** The heap of the run's process, where each stretch of `lookEvery` units ends in a look at it. */
  readonly #heap: ProcessHeap | undefined;
  /** The step's bound on the heap's growth, and the units of its budget not handed out yet. */
  #growth: HeapGrowth | undefined;
  #held = 0;

  constructor(limit: number | undefined, heap?: ProcessHeap) {
    this.#limit = limit;
    this.#heap = heap;
    this.left = 0;
    this.refill();
  }

  /** A step starts: the whole budget is left again, and the heap is measured from here. */
  refill(): void {
    const whole = this.#limit ?? chunk;
    if (this.#heap === undefined) {
      this.left = whole;
      return;
    }
    this.#growth = new HeapGrowth(this.#heap);
    this.left = Math.min(whole, lookEvery);
    this.#held = whole - this.left;
  }

  /**
   * Called once `left` fell below zero: another chunk without a budget, else the step's panic. A
   * run looking at its heap is handed its budget a stretch at a time, so it lands here at each
   * stretch's end: a look, then the stretches the spending took.
   */
  readonly ranOut = (): void => {
    this.#growth?.look();
    if (this.#limit === undefined) {
      this.left = chunk;
      return;
    }
    while (this.#held > 0 && this.left < 0) {
      const stretch = Math.min(this.#held, lookEvery);
      this.#held -= stretch;
      this.left += stretch;
    }
    if (this.left < 0) {
      throw new OutOfFuel();
    }
  };

  /**
   * The built-in `+` of two strings, spending the shorter one's UTF-16 units: an engine joins them
   * without copying either, but what a step builds then grows by no more than it spent, so joining
   * a string to itself over and over (`repeat`'s doubling) pays for what it makes, while appending a
   * little to a long one pays only for the little.
   *   - Rejected: the units of the whole result, which makes appending in a loop quadratic.
   */
  readonly concat = (first: string, second: string): string => {
    this.spend(Math.min(first.length, second.length));
    return first + second;
  };

  /** Spends `units`, as a native's work does; a negative count, which would refund, is a bug. */
  readonly spend = (units: number): void => {
    if (units < 0) {
      unreachable(`Fuel spent ${units} units.`);
    }
    this.left -= units;
    if (this.left < 0) {
      this.ranOut();
    }
  };
}
