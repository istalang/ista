/**
 * A future held in a variable, in the run's words, for the panels that write values (the canvas,
 * Words): how what it is of stands now, `no answer yet`, `timer, due Thu 31 Dec, 10:00`.
 */

import type { Viewed } from '@istalang/ista/playground';
import {
  type FutureWords,
  futurePlainly,
  NO_ANSWER,
  timerWords,
} from '../../kit/words/recorded.ts';
import { yearOf } from '../../kit/words/times.ts';

const ANSWERED = 'answered';
const RETURNED = 'returned';

/**
 * A future held in a variable, as the run stands now: a call's by whether it was answered, a
 * context's by whether it returned, a timer's by when it is due.
 */
export const futureWords =
  ({ calls, contexts, clock }: Pick<Viewed, 'calls' | 'contexts' | 'clock'>): FutureWords =>
  (of) => {
    if (of?.kind === 'timer') {
      return timerWords(of.until, clock === undefined ? undefined : yearOf(clock));
    }
    if (of?.call !== undefined) {
      return calls.get(of.call)?.state === 'done' ? ANSWERED : NO_ANSWER;
    }
    if (of?.instance !== undefined) {
      const returned = contexts.get(of.instance)?.state === 'returned';
      return `context ${of.instance}, ${returned ? RETURNED : NO_ANSWER}`;
    }
    return futurePlainly(of);
  };
