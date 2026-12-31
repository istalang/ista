/**
 * Asks waiting for their answer, each by an id: whoever asks another side that answers in its own
 * time, and may be gone before it does, holds them here.
 *
 * - **Every ask is settled once:** by its answer, or with all the rest as the other side is lost
 *   (`settleAll`), so no one waits on what will never come. An answer to no ask that waits, or a
 *   second to one, is nothing.
 */

export class Pending<Id, Answer> {
  readonly #asks = new Map<Id, (answer: Answer) => void>();

  /** Whether any ask still waits. */
  get isAny(): boolean {
    return this.#asks.size > 0;
  }

  /** Whether the ask `id` still waits. */
  has(id: Id): boolean {
    return this.#asks.has(id);
  }

  /** The ask `id` waits from now; `answered` hears its answer, at once as it comes. */
  hear(id: Id, answered: (answer: Answer) => void): void {
    this.#asks.set(id, answered);
  }

  /** Asks as `ask` does, `id` waiting before it: its answer. */
  answerTo(id: Id, ask: () => void): Promise<Answer> {
    return new Promise((resolve) => {
      this.hear(id, resolve);
      ask();
    });
  }

  /** The ask `id` is answered. */
  settle(id: Id, answer: Answer): void {
    const answered = this.#asks.get(id);
    this.#asks.delete(id);
    answered?.(answer);
  }

  /** The other side is gone: every ask still waiting is answered `answer`. */
  settleAll(answer: Answer): void {
    // One answered may ask again, of another side: that one waits.
    const waiting = [...this.#asks.values()];
    this.#asks.clear();
    for (const answered of waiting) {
      answered(answer);
    }
  }
}
