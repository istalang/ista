/**
 * The steps a stream holds of one kind of frame, oldest first, and two such windows read as one.
 *
 * - **An array read from a head that moves,** cut once more of it is behind the head than ahead:
 *   shifting it at every step moved the whole window, a run telling millions.
 * - **Found by number, or by when it was told, with a binary search:** a step keeps its number for the stream's life
 *   (stream-steps.ts), so a window's numbers rise with holes between them, and no index says
 *   where a number is.
 */

interface Numbered {
  readonly step: number;
}

export class StepWindow<Step extends Numbered> {
  #steps: Step[] = [];
  #head = 0;

  /** How many steps it holds. */
  get size(): number {
    return this.#steps.length - this.#head;
  }

  /** Its steps, the oldest first. */
  get steps(): readonly Step[] {
    return this.#head === 0 ? this.#steps : this.#steps.slice(this.#head);
  }

  get oldest(): Step | undefined {
    return this.#steps[this.#head];
  }

  get newest(): Step | undefined {
    return this.size === 0 ? undefined : this.#steps.at(-1);
  }

  /** Holds `step`, numbered above every step held. */
  push(step: Step): void {
    this.#steps.push(step);
  }

  /** The oldest step, held no more. */
  shift(): Step | undefined {
    const { oldest } = this;
    if (oldest === undefined) {
      return undefined;
    }
    this.#head += 1;
    if (this.#head > this.size) {
      this.#steps = this.#steps.slice(this.#head);
      this.#head = 0;
    }
    return oldest;
  }

  /** Holds `steps`, the oldest first, and nothing else. */
  hold(steps: readonly Step[]): void {
    this.#steps = [...steps];
    this.#head = 0;
  }

  /** The newest step numbered `step` or below. */
  upTo(step: number): Step | undefined {
    return this.newestWhere((held) => held.step <= step);
  }

  /** The newest step `isEarly` holds of, where it holds of every step before one it holds of. */
  newestWhere(isEarly: (step: Step) => boolean): Step | undefined {
    let [low, high] = [this.#head, this.#steps.length];
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const held = this.#steps[middle];
      if (held === undefined || isEarly(held)) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return low === this.#head ? undefined : this.#steps[low - 1];
  }
}

/** The steps of `one` and `other`, each in the order of its numbers, as one in that order. */
export function* inOrder<Step extends Numbered>(
  one: readonly Step[],
  other: readonly Step[],
): Generator<Step> {
  let [first, second] = [0, 0];
  while (first < one.length || second < other.length) {
    const [ahead, beside] = [one[first], other[second]];
    if (ahead !== undefined && (beside === undefined || ahead.step < beside.step)) {
      yield ahead;
      first += 1;
    } else if (beside !== undefined) {
      yield beside;
      second += 1;
    }
  }
}
