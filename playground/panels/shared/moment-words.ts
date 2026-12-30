/**
 * A moment of the run in words (the canvas, Words): what a mark of the timeline, a row of the
 * debugger's saves and the line of a replay all say of it, read once.
 *
 * A save is said by what its context had done as it saved: it awaited something, or it returned.
 */

import { functionName } from '../../kit/words/function-name.ts';
import type { AwaitedWords } from '../../kit/words/recorded.ts';
import { type Moment, momentsOf, type Stretch } from '../../view/history/stretches.ts';

const said: {
  readonly [Kind in Moment['what']['kind']]: (
    what: Moment['what'] & { kind: Kind },
    awaited: AwaitedWords,
  ) => string;
} = {
  began: () => 'Began',
  called: ({ function: called }) => `Called ${functionName(called)}`,
  awaited: ({ on }, awaited) => `Awaiting ${on.map(awaited).join(', ')}`,
  answered: ({ on }, awaited) => `Answered: ${awaited(on)}`,
  saved: () => 'Saved',
  returned: () => 'Returned',
  failed: ({ message }) => `Failed: ${message}`,
  unsettled: () => 'Ended',
};

/** What `moment` was, in a few words. */
export function momentWords({ what }: Moment, awaited: AwaitedWords): string {
  return (said[what.kind] as (what: Moment['what'], awaited: AwaitedWords) => string)(
    what,
    awaited,
  );
}

/** What the stretch `stretch` came to: how it stopped, else the last that happened in it. */
export function stretchWords(stretch: Stretch, awaited: AwaitedWords): string {
  const moment = stretch.stop ?? momentsOf(stretch).at(-1);
  return moment === undefined ? '' : momentWords(moment, awaited);
}
