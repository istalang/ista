/**
 * A moment of the run in words (the canvas, Words): what a mark of the timeline, a row of the
 * debugger's saves and the line of a replay all say of it, read once.
 *
 * A save is said by what its context had done as it saved: it awaited something, or it returned.
 */

import { functionName, type Moment, momentsOf, type Stretch } from '@istalang/ista/playground';
import type { AwaitedWords } from '../../kit/words/recorded.ts';

type Kind = Moment['what']['kind'];

/** The moments their kind alone says. */
const plain: Readonly<Record<Exclude<Kind, 'called' | 'awaited' | 'answered' | 'failed'>, string>> =
  {
    began: 'Began',
    saved: 'Saved',
    returned: 'Returned',
    unsettled: 'Ended',
    ran: 'Ran',
  };

/** What `moment` was, in a few words: what it awaited and why it failed are how it stood. */
export function momentWords({ what, stood }: Moment, awaited: AwaitedWords): string {
  switch (what.kind) {
    case 'called':
      return `Called ${functionName(what.function)}`;
    case 'awaited':
      return `Awaiting ${stood.waits.map(awaited).join(', ')}`;
    case 'answered':
      return `Answered: ${awaited(what.on)}`;
    case 'failed':
      return `Failed: ${stood.error?.message ?? ''}`;
    default:
      return plain[what.kind];
  }
}

/** What the stretch `stretch` came to: how it stopped, else the last that happened in it. */
export function stretchWords(stretch: Stretch, awaited: AwaitedWords): string {
  const moment = stretch.stop ?? momentsOf(stretch).at(-1);
  return moment === undefined ? '' : momentWords(moment, awaited);
}
