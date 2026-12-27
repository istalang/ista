/**
 * A set of small numbers that costs what it holds while it holds few: the numbers themselves up to
 * `few`, bits (bits.ts) beyond, where a word answers for thirty-two of them.
 *
 * - **Why both.** A set of bits is as wide as its highest number, so thousands of sets each holding
 *   one high number cost their square in words, where dense sets joined into each other need the
 *   bits' word at a time. Rejected: typedfastbitset's own `SparseTypedFastBitSet`, which searches
 *   an array of up to 1,024 numbers one by one: a check of dense sets ran 62% slower over it.
 * - **Bits stay bits.** A set past `few` is never made a list again, and what two sets of bits
 *   give is one: only sets that never grew stay lists, which is where the square was.
 * - **A list is never changed in place,** but made anew at its size, in order: one grown in place
 *   keeps room for twice what it holds, and every empty set shares one list.
 * - `values` lists the numbers in order, whichever way they are kept.
 */

import { TypedFastBitSet } from 'typedfastbitset';
import { joinBits } from './bits.ts';

/** How many numbers a set keeps as a list: past a word's worth of searching, bits are cheaper. */
const few = 8;

const none: readonly number[] = [];

export class NumberSet {
  #held: readonly number[] | TypedFastBitSet;

  constructor(numbers: Iterable<number> | TypedFastBitSet = none) {
    this.#held = none;
    if (numbers instanceof TypedFastBitSet) {
      this.#held = numbers;
    } else {
      for (const number of numbers) {
        this.add(number);
      }
    }
  }

  has(number: number): boolean {
    const held = this.#held;
    return held instanceof TypedFastBitSet ? held.has(number) : held.includes(number);
  }

  add(number: number): void {
    const held = this.#held;
    if (held instanceof TypedFastBitSet) {
      held.add(number);
    } else if (!held.includes(number)) {
      const after = held.findIndex((each) => each > number);
      const grown = held.toSpliced(after < 0 ? held.length : after, 0, number);
      this.#held = grown.length > few ? new TypedFastBitSet(grown) : grown;
    }
  }

  delete(number: number): void {
    const held = this.#held;
    if (!(held instanceof TypedFastBitSet)) {
      this.#held = held.includes(number) ? held.filter((each) => each !== number) : held;
    } else if (held.has(number)) {
      // Asked first: the bits widen to a number they are told to drop.
      held.remove(number);
    }
  }

  /** The numbers, ascending. */
  values(): number[] {
    const held = this.#held;
    return held instanceof TypedFastBitSet ? held.array() : [...held];
  }

  isEmpty(): boolean {
    const held = this.#held;
    return held instanceof TypedFastBitSet ? held.isEmpty() : held.length === 0;
  }

  size(): number {
    const held = this.#held;
    return held instanceof TypedFastBitSet ? held.size() : held.length;
  }

  clone(): NumberSet {
    const held = this.#held;
    return held instanceof TypedFastBitSet ? new NumberSet(held.clone()) : NumberSet.#listed(held);
  }

  /** Adds what `other` holds. */
  addAll(other: NumberSet): void {
    const [held, added] = [this.#held, other.#held];
    if (!(added instanceof TypedFastBitSet)) {
      for (const number of added) {
        this.add(number);
      }
    } else if (held instanceof TypedFastBitSet) {
      joinBits(held, added);
    } else {
      const bits = added.clone();
      for (const number of held) {
        bits.add(number);
      }
      this.#held = bits;
    }
  }

  /** What of this set `other` doesn't hold, a set of its own. */
  without(other: NumberSet): NumberSet {
    const [held, dropped] = [this.#held, other.#held];
    if (!(held instanceof TypedFastBitSet)) {
      return NumberSet.#listed(held.filter((number) => !other.has(number)));
    }
    if (dropped instanceof TypedFastBitSet) {
      return new NumberSet(held.new_difference(dropped));
    }
    const kept = new NumberSet(held.clone());
    for (const number of dropped) {
      kept.delete(number);
    }
    return kept;
  }

  /** What both this set and `other` hold, a set of its own. */
  within(other: NumberSet): NumberSet {
    const [held, others] = [this.#held, other.#held];
    if (!(held instanceof TypedFastBitSet)) {
      return NumberSet.#listed(held.filter((number) => other.has(number)));
    }
    return others instanceof TypedFastBitSet
      ? new NumberSet(held.new_intersection(others))
      : NumberSet.#listed(others.filter((number) => held.has(number)));
  }

  intersects(other: NumberSet): boolean {
    const [held, others] = [this.#held, other.#held];
    if (!(held instanceof TypedFastBitSet)) {
      return held.some((number) => other.has(number));
    }
    return others instanceof TypedFastBitSet
      ? held.intersects(others)
      : others.some((number) => held.has(number));
  }

  /** The set of `numbers`, a few in order and no two alike, which it keeps as given. */
  static #listed(numbers: readonly number[]): NumberSet {
    const set = new NumberSet();
    set.#held = numbers;
    return set;
  }
}
