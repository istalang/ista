/**
 * A future held in a variable, in the run's words, for the panels that write values (the canvas,
 * Words): how what it is of stands at the place looked at, `no answer yet`, `timer, due Thu 31 Dec, 10:00`.
 */

import { type Awaited, callAwaited, type EventOf, type Viewed } from '@istalang/ista/playground';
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

type Stood = Pick<Viewed, 'calls' | 'contexts' | 'jobs' | 'clock'>;

/** Whether an attempt of the job `of` returned, among `jobs` as they stand. */
const hasReturned = (
  jobs: Viewed['jobs'],
  of: Pick<EventOf<'job'>, 'context' | 'number'>,
): boolean =>
  [...jobs.values()].some(
    ({ context, number, state }) =>
      context === of.context && number === of.number && state === 'returned',
  );

/**
 * Whether the call or the job `of` is of was answered; undefined for a future of neither. A job
 * answers by returning, whatever calls it made, or none: one that calls nothing has no call to say so.
 */
function isAnswered(of: Awaited, { calls, jobs }: Stood): boolean | undefined {
  if (of.kind === 'job' && of.job !== undefined && hasReturned(jobs, of.job)) {
    return true;
  }
  const call = callAwaited(of);
  return call === undefined ? undefined : calls.get(call)?.state === 'done';
}

/**
 * A future held in a variable, as the run given stands, there or now: a call's or a job's by
 * whether it was answered, a context's by what it returned, a timer's by when it is due.
 */
export const futureWords =
  (stood: Stood): FutureWords =>
  (of) => {
    if (of?.kind === 'timer') {
      return timerWords(of.until, stood.clock === undefined ? undefined : yearOf(stood.clock));
    }
    if (of?.kind === 'instance') {
      return `context ${of.instance}, ${contextStanding(stood.contexts.get(of.instance))}`;
    }
    const answered = of && isAnswered(of, stood);
    if (answered === undefined) {
      return futurePlainly(of);
    }
    return answered ? ANSWERED : NO_ANSWER;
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
