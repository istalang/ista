/**
 * What a context or a start awaits, named bare as the canvas's Contexts names it (Words):
 * `askManager`, `timer`, `leave-sara`.
 */

import { callAwaited, type Viewed } from '@istalang/ista/playground';
import { type AwaitedWords, awaitedPlainly } from '../../kit/words/recorded.ts';
import { callWords } from '../run.ts';

/**
 * What is awaited, by its name: an external call by its function where the run holds it, and
 * anything else as its event alone says it.
 */
export const awaitedWords =
  ({ calls }: Pick<Viewed, 'calls'>): AwaitedWords =>
  (of) => {
    const open = callAwaited(of);
    const call = open === undefined ? undefined : calls.get(open);
    return call === undefined ? awaitedPlainly(of) : callWords(call);
  };
