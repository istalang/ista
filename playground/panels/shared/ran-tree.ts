/**
 * Everything a run started, as a tree (docs/work/playground/design.md §4.2): the starts, and each
 * context under what made it. The one order the header's choice, the debugger's tree and the
 * timeline's tracks all list them in.
 */

import { type EventOf, type RanBy, sameRan, type Viewed } from '@istalang/ista/playground';
import type { GlyphState } from '../../kit/blocks/badge.tsx';
import { contextWords, startWords } from '../../kit/words/names.ts';

export interface RanNode {
  readonly ran: RanBy;
  readonly words: string;
  readonly standing: EventOf<'start' | 'context'>;
  /** A start's live code commits nothing: it is drawn square, and said not saved. */
  readonly isStart: boolean;
  readonly depth: number;
}

const stateWords: Readonly<Record<RanNode['standing']['state'], string>> = {
  running: 'running',
  waiting: 'waiting',
  finished: 'returned',
  failed: 'failed',
};

/** How `node` stands, in a word; `ended` where its run is over and it never returned. */
export function standingWords({ standing }: RanNode, ended: boolean): string {
  const over = standing.state === 'finished' || standing.state === 'failed';
  return ended && !over ? 'ended' : stateWords[standing.state];
}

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

const glyphs: Readonly<Record<RanNode['standing']['state'], GlyphState>> = {
  running: 'running',
  waiting: 'waiting',
  finished: 'finished',
  failed: 'failed',
};

/** The glyph of how `node` stands; what never returned of a run that is over is drawn ended. */
export function glyphOf(node: RanNode, ended: boolean): GlyphState {
  const { state } = node.standing;
  return ended && (state === 'running' || state === 'waiting') ? 'ended' : glyphs[state];
}
