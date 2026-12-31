/**
 * The steps a stream holds of one kind of frame, oldest first, up to a size of its own, and two
 * such windows read as one.
 *
 * - **It owns how many it holds and from where** (`from`): the number after the last step that
 *   left it, so whoever holds two of them asks each, and keeps no field per window.
 * - **An array read from a head that moves,** cut once more of it is behind the head than ahead:
 *   shifting it at every step moved the whole window, a run telling millions. Rejected:
 *   `LastKept` (foundation/structures/collections), a map by key, which finds a number it holds
 *   and no other: the newest step at or below a number, or told by some event, and the steps on
 *   from one, are found by position.
 * - **Found by number, or by when it was told, bisected** (`lastIndexAtMost`): a step keeps its
 *   number for the stream's life (stream-steps.ts), so a window's numbers rise with holes between
 *   them, and no index says where a number is.
 */

import { lastIndexAtMost } from '../../foundation/structures/collections/sorted.ts';

interface Numbered {
  readonly step: number;
}

/** A window as it stands: what another of its size takes to stand the same (`hold`). */
export interface WindowHeld<Step> {
  readonly steps: readonly Step[];
  readonly from: number;
}

export class StepWindow<Step extends Numbered> {
  readonly #most: number;
  #steps: Step[] = [];
  #head = 0;
  #from = 0;

  /** A window of the newest `most` steps given it. */
  constructor(most: number) {
    this.#most = most;
  }

  /** The number from which every step given it is held: below it some left, 0 with none. */
  get from(): number {
    return this.#from;
  }

  /** Its steps, the oldest first. */
  get steps(): readonly Step[] {
    return this.#head === 0 ? this.#steps : this.#steps.slice(this.#head);
  }

  get oldest(): Step | undefined {
    return this.#steps[this.#head];
  }

  get newest(): Step | undefined {
    return this.#steps.length === this.#head ? undefined : this.#steps.at(-1);
  }

  /** Holds `step`, numbered above every step held; the oldest, where it left for it. */
  push(step: Step): Step | undefined {
    this.#steps.push(step);
    const { oldest } = this;
    if (oldest === undefined || this.#steps.length - this.#head <= this.#most) {
      return undefined;
    }
    this.#head += 1;
    this.#from = oldest.step + 1;
    if (this.#head > this.#steps.length - this.#head) {
      this.#steps = this.#steps.slice(this.#head);
      this.#head = 0;
    }
    return oldest;
  }

  /** Holds `steps`, the oldest first, and nothing else, every step from `from` on among them. */
  hold({ steps, from }: WindowHeld<Step>): void {
    this.#steps = [...steps];
    this.#head = 0;
    this.#from = from;
  }

  /** The newest step whose `keyOf`, which rises with the steps, is `most` at most. */
  newestBy(keyOf: (step: Step) => number, most: number): Step | undefined {
    const index = lastIndexAtMost(this.#steps, keyOf, most);
    return index < this.#head ? undefined : this.#steps[index];
  }

  /** The newest step numbered `step` or below. */
  upTo(step: number): Step | undefined {
    return this.newestBy(numberOf, step);
  }

  /** Its steps numbered above `step`, the oldest first, read where they are held. */
  *after(step: number): Generator<Step> {
    const first = Math.max(this.#head, lastIndexAtMost(this.#steps, numberOf, step) + 1);
    for (let index = first; index < this.#steps.length; index += 1) {
      yield this.#steps[index] as Step;
    }
  }
}

const numberOf = ({ step }: Numbered): number => step;

/** The steps of `one` and `other`, each in the order of its numbers, as one in that order. */
export function* inOrder<Step extends Numbered>(
  one: Iterable<Step>,
  other: Iterable<Step>,
): Generator<Step> {
  const [first, second] = [one[Symbol.iterator](), other[Symbol.iterator]()];
  let [ahead, beside] = [first.next(), second.next()];
  while (ahead.done !== true || beside.done !== true) {
    if (ahead.done !== true && (beside.done === true || ahead.value.step < beside.value.step)) {
      yield ahead.value;
      ahead = first.next();
    } else if (beside.done !== true) {
      yield beside.value;
      beside = second.next();
    }
  }
}
