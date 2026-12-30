/**
 * Everything a run started, as a tree (docs/arch/playground.md, The run): the starts, and each
 * context under what made it. The one order the header's choice, the debugger's tree and the
 * timeline's tracks all list them in.
 */

import {
  type EventOf,
  type RanBy,
  type RunEnd,
  sameRan,
  type Viewed,
} from '@istalang/ista/playground';
import { contextOwnName, contextWords, startWords } from '../kit/words/names.ts';
import { endedWell } from './run.ts';

export interface RanNode {
  readonly ran: RanBy;
  readonly words: string;
  /** The name a context's program gave it, shown beside its words where they are not that name. */
  readonly ownName?: string | undefined;
  readonly standing: EventOf<'start' | 'context'>;
  /** A start's live code commits nothing: it is drawn square, and said not saved. */
  readonly isStart: boolean;
  readonly depth: number;
}

/** How something that ran stands, as it is drawn: its state, or `ended` (see `standingState`). */
export type StandingState = RanNode['standing']['state'] | 'ended';

const stateWords: Readonly<Record<RanNode['standing']['state'], string>> = {
  running: 'running',
  waiting: 'awaiting',
  finished: 'returned',
  failed: 'failed',
};

/** Where a context is left by a run that failed: what it saved last is all that stands of it. */
const KEPT = 'at its last save';

/** How `standing` stands; `ended` where its run is over and it never returned. */
export function standingState({ state }: RanNode['standing'], ended: boolean): StandingState {
  return ended && (state === 'running' || state === 'waiting') ? 'ended' : state;
}

/** `state` in a word, as a list says it. */
export const stateWord = (state: RanNode['standing']['state']): string => stateWords[state];

/**
 * How `standing` stands, in the words a list says it by (the canvas, Words); `end` is how its run
 * ended, if it has. What never returned is said with what it was doing, `awaiting, ended`, and a
 * context of a run that failed by where that leaves it.
 */
export function standingWords(standing: RanNode['standing'], end: RunEnd | undefined): string {
  const { state } = standing;
  if (end === undefined || (state !== 'running' && state !== 'waiting')) {
    return stateWords[state];
  }
  return standing.kind === 'context' && !endedWell(end) ? KEPT : `${stateWords[state]}, ended`;
}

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
        ownName: contextOwnName(context),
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
        words: startWords(start, { starts }),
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
