/**
 * A start, a context or a job as the session keeps it (starts-and-contexts.ts): what the pages are
 * told of it, with the waits as they were heard, and the questions asked of how one stands. Apart
 * from the class that changes them, which they are read by alone.
 */

import type { EventOf, Standing } from '../../protocol/page-events.ts';
import type { RanBy } from '../../protocol/ran-by.ts';
import type { WaitHeard } from './moments.ts';

/** A start, a context or a job as it stands, without its waits, which are kept as heard. */
export type KeptOf<Kind extends 'start' | 'context' | 'job'> = Omit<EventOf<Kind>, 'waits'> & {
  readonly heard: readonly WaitHeard[];
};

/** Any of them. */
export type Kept = KeptOf<'start'> | KeptOf<'context'> | KeptOf<'job'>;

/** Who `kept` is, as both protocols name it. */
export function ranOfKept(kept: Kept): RanBy {
  if (kept.kind === 'job') {
    const { context, number, attempt } = kept;
    return { job: { context, number, attempt } };
  }
  return kept.kind === 'start' ? { start: kept.name } : { context: kept.name };
}

/** Whether it ended: returned, failed, or left with its work open. */
export const isOver = ({ state }: Pick<Standing, 'state'>) =>
  state === 'returned' || state === 'failed' || state === 'unsettled';

/** Whether a context is over, or stands at rest until a call comes. */
const rests = (context: Pick<Standing, 'state'>) => isOver(context) || context.state === 'resting';

/** Whether nothing more runs of `kept` by itself: a start or a job ended, a context ended or at rest. */
export const isDone = (kept: Kept) => (kept.kind === 'context' ? rests(kept) : isOver(kept));
