/**
 * What a context or a start awaits, named bare as the canvas's Contexts names it (Words):
 * `askManager`, `timer`, `leave-sara`.
 */

import type { Viewed } from '@istalang/ista/playground';
import { type AwaitedWords, awaitedPlainly } from '../../kit/words/recorded.ts';
import { callWords } from '../../view/run.ts';

/**
 * What is awaited, by its name: an external call by its function where the run holds it, and
 * anything else as its event alone says it.
 */
export const awaitedWords =
  ({ calls }: Pick<Viewed, 'calls'>): AwaitedWords =>
  (of) => {
    const call = of.call === undefined ? undefined : calls.get(of.call);
    return call === undefined ? awaitedPlainly(of) : callWords(call);
  };
