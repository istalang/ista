/**
 * A future held in a variable, in the run's words, for the panels that write values (the canvas,
 * Words): how what it is of stands at the place looked at, `no answer yet`, `timer, due Thu 31 Dec, 10:00`.
 */

import { callAwaited, type EventOf, type Viewed } from '@istalang/ista/playground';
import {
  type FutureWords,
  futurePlainly,
  NO_ANSWER,
  recordedWords,
  timerWords,
} from '../../kit/words/recorded.ts';
import { yearOf } from '../../kit/words/times.ts';

const ANSWERED = 'answered';
const RETURNED = 'returned';

/**
 * A future held in a variable, as the run given stands, there or now: a call's by whether it was answered, a
 * context's by what it returned, a timer's by when it is due.
 */
export const futureWords =
  ({ calls, contexts, clock }: Pick<Viewed, 'calls' | 'contexts' | 'clock'>): FutureWords =>
  (of) => {
    if (of?.kind === 'timer') {
      return timerWords(of.until, clock === undefined ? undefined : yearOf(clock));
    }
    const call = of === undefined ? undefined : callAwaited(of);
    if (call !== undefined) {
      return calls.get(call)?.state === 'done' ? ANSWERED : NO_ANSWER;
    }
    if (of?.kind === 'instance') {
      return `context ${of.instance}, ${contextStanding(contexts.get(of.instance))}`;
    }
    return futurePlainly(of);
  };

/** How the context a future is of stands: what it returned, once it has (the canvas, DebugMain). */
function contextStanding(context: EventOf<'context'> | undefined): string {
  if (context?.state !== 'returned') {
    return NO_ANSWER;
  }
  return context.returned === undefined
    ? RETURNED
    : `${RETURNED} ${recordedWords(context.returned)}`;
}
