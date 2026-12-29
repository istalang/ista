/**
 * What is awaited, in the run's words, for the panels that say it: a wait's row and a future held
 * in a variable read alike.
 */

import type { Viewed } from '@istalang/ista/playground';
import { type AwaitedWords, awaitedPlainly } from '../../kit/words/recorded.ts';
import { callWords } from '../../view/run.ts';

/**
 * What is awaited, in the run's words: an external call by its name where the run holds it, and
 * anything else as its event alone says it. A wait and a future of the same thing read alike.
 */
export const awaitedWords =
  ({ calls }: Pick<Viewed, 'calls'>): AwaitedWords =>
  (of) => {
    const call = of.call === undefined ? undefined : calls.get(of.call);
    return call === undefined ? awaitedPlainly(of) : `call ${callWords(call)}`;
  };
