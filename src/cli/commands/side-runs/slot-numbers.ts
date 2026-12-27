/**
 * The numbers a caller names a runner's kept slots by (protocol.ts), for one runner: a slot's the
 * first time it is sent there, and those of the slots collected since they were last taken. A slot
 * is held weakly, so lowering letting go of a snapshot's kept entries is all it takes for the
 * runner to be told to let go of what it wrote for them.
 */

import type { WrittenSlot } from '../../../definition/run/written-functions.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';

export class SlotNumbers {
  readonly #numbers = new WeakMap<WrittenSlot, number>();
  #last = 0;
  #released: number[] = [];
  readonly #collected = new FinalizationRegistry<number>((number) => {
    this.#released.push(number);
  });

  /** The number `slot` goes by. */
  of(slot: WrittenSlot): number {
    return memo(this.#numbers, slot, () => {
      this.#last += 1;
      this.#collected.register(slot, this.#last);
      return this.#last;
    });
  }

  /** The numbers of the slots collected since this was last asked. */
  takeReleased(): readonly number[] {
    const released = this.#released;
    this.#released = [];
    return released;
  }
}
