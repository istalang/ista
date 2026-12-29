/**
 * Everything a run started, as a tree (docs/work/playground/design.md §4.2): the starts, and each
 * context under what made it. The one order the header's choice, the debugger's tree and the
 * timeline's tracks all list them in.
 */

import { type EventOf, type RanBy, sameRan, type Viewed } from '@istalang/ista/playground';
import { contextWords, startWords } from '../kit/words/names.ts';

export interface RanNode {
  readonly ran: RanBy;
  readonly words: string;
  readonly standing: EventOf<'start' | 'context'>;
  /** A start's live code commits nothing: it is drawn square, and said not saved. */
  readonly isStart: boolean;
  readonly depth: number;
}

/** How something that ran stands, as it is drawn: its state, or `ended` (see `standingState`). */
export type StandingState = RanNode['standing']['state'] | 'ended';

const stateWords: Readonly<Record<StandingState, string>> = {
  running: 'running',
  waiting: 'waiting',
  finished: 'returned',
  failed: 'failed',
  ended: 'ended',
};

/** How `standing` stands; `ended` where its run is over and it never returned. */
export function standingState({ state }: RanNode['standing'], ended: boolean): StandingState {
  return ended && (state === 'running' || state === 'waiting') ? 'ended' : state;
}

/** `state` in a word, as a list says it. */
export const stateWord = (state: StandingState): string => stateWords[state];

/** Whether anything ran yet. */
export const hasRan = ({ starts, contexts }: Pick<Viewed, 'starts' | 'contexts'>): boolean =>
  starts.size + contexts.size > 0;

/** What a start is said to be where a context's saves would be: its live code commits nothing. */
export const NOT_SAVED = 'not saved';

/** The choice of no start and no context: everything the run started. */
export const EVERYTHING = 'Everything';

/** The tree in the order drawn, parents first; `hideReturned` leaves out what returned, but `kept`. */
export function ranTree(
  { starts, contexts }: Pick<Viewed, 'starts' | 'contexts'>,
  hideReturned = false,
  kept?: RanBy,
): readonly RanNode[] {
  const shown = (node: RanNode) =>
    !hideReturned || node.standing.state !== 'finished' || sameRan(node.ran, kept);
  const under = (parent: RanBy | undefined, depth: number): RanNode[] =>
    [...contexts.values()]
      .filter((context) => sameRan(context.parent, parent))
      .map((context) => ({
        ran: { context: context.name },
        words: contextWords(context),
        standing: context,
        isStart: false,
        depth,
      }))
      .filter(shown)
      .flatMap((node) => [node, ...under(node.ran, depth + 1)]);
  const started = [...starts.values()]
    .map(
      (start): RanNode => ({
        ran: { start: start.name },
        words: startWords(start),
        standing: start,
        isStart: true,
        depth: 0,
      }),
    )
    .filter(shown)
    .flatMap((node) => [node, ...under(node.ran, 1)]);
  return [...started, ...under(undefined, 0)];
}

/** The page's own switch leaving out what returned, for the tree and the timeline alike. */
export const hideReturnedKey = 'hide-returned';
