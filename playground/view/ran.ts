/**
 * Everything a run started, as a tree (docs/arch/playground.md, The run): the starts, and each
 * context under what made it. The one order the header's choice, the debugger's tree and the
 * timeline's tracks all list them in.
 */

import {
  type EventOf,
  type RanBy,
  type RunEnd,
  ranOfStanding,
  sameRan,
  trackOf,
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

/** How a start, a context or a job stands, as told. */
type StandingTold = EventOf<'start' | 'context' | 'job'>;

/** How something that ran stands, as it is drawn (see `standingState`). */
export type StandingState = 'running' | 'waiting' | 'returned' | 'failed' | 'ended';

const stateWords: Readonly<Record<StandingState, string>> = {
  running: 'running',
  waiting: 'awaiting',
  returned: 'returned',
  failed: 'failed',
  ended: 'ended',
};

/** Where a context is left by a run that failed: what it saved last is all that stands of it. */
const KEPT = 'at its last save';

/**
 * How `standing` stands, as drawn: a context at rest with no return told waits, for a call, and
 * what never returned is `ended` once its run is over, as a start that ended unsettled is.
 */
export function standingState({ state }: StandingTold, ended: boolean): StandingState {
  if (state === 'returned' || state === 'failed') {
    return state;
  }
  if (ended || state === 'unsettled') {
    return 'ended';
  }
  return state === 'running' ? 'running' : 'waiting';
}

/**
 * How `standing` stands, in the words a list says it by (the canvas, Words); `end` is how its run
 * ended, if it has. What never returned is said with what it was doing, `awaiting, ended`, and a
 * context of a run that failed by where that leaves it.
 */
export function standingWords(standing: StandingTold, end: RunEnd | undefined): string {
  const drawn = standingState(standing, end !== undefined);
  if (drawn !== 'ended') {
    return stateWords[drawn];
  }
  if (standing.kind === 'context' && end !== undefined && !endedWell(end)) {
    return KEPT;
  }
  return `${stateWords[wasRunning(standing) ? 'running' : 'waiting']}, ended`;
}

/**
 * Whether what never returned was running as its run ended: told so, or live code left unsettled on
 * no wait, a loop stopped before it awaited anything. A context at rest waits, for a call.
 */
const wasRunning = ({ state, waits }: StandingTold): boolean =>
  state === 'running' || (state === 'unsettled' && waits.length === 0);

/** Whether anything ran yet. */
export const hasRan = ({ starts, contexts }: Pick<Viewed, 'starts' | 'contexts'>): boolean =>
  starts.size + contexts.size > 0;

/** What a start is said to be where a context's saves would be: its live code commits nothing. */
export const NOT_SAVED = 'not saved';

/** Whether `node` returned: what the page's switch for it leaves out. */
export const hasReturned = ({ standing }: RanNode): boolean => standing.state === 'returned';

/**
 * The tree in the order drawn, parents first; what `isLeftOut` says is not in it, but `kept` and
 * whatever has something under it that is shown: hiding it would hide that too.
 */
export function ranTree(
  { starts, contexts }: Pick<Viewed, 'starts' | 'contexts'>,
  isLeftOut: (node: RanNode) => boolean = () => false,
  kept?: RanBy,
): readonly RanNode[] {
  const shown = (node: RanNode) => !isLeftOut(node) || sameRan(node.ran, kept);
  const withBelow = (node: RanNode, below: RanNode[]) =>
    shown(node) || below.length > 0 ? [node, ...below] : [];
  const under = (parent: RanBy | undefined, depth: number): RanNode[] =>
    [...contexts.values()]
      // What a job made is listed under the job's context: a job has a lane, no node.
      .filter((context) => sameRan(context.parent && trackOf(context.parent), parent))
      .map((context) => ({
        ran: ranOfStanding(context),
        words: contextWords(context),
        ownName: contextOwnName(context, { contexts }),
        standing: context,
        isStart: false,
        depth,
      }))
      .flatMap((node) => withBelow(node, under(node.ran, depth + 1)));
  const started = [...starts.values()]
    .map(
      (start): RanNode => ({
        ran: ranOfStanding(start),
        words: startWords(start, { starts }),
        standing: start,
        isStart: true,
        depth: 0,
      }),
    )
    .flatMap((node) => withBelow(node, under(node.ran, 1)));
  return [...started, ...under(undefined, 0)];
}

/** The page's own switch leaving out what returned, for the tree and the timeline alike. */
export const hideReturnedKey = 'hide-returned';

/** What a list of what ran says where it shows nothing: that it hides it all, or `none`, nothing having run. */
export const nothingShown = (
  { starts, contexts }: Pick<Viewed, 'starts' | 'contexts'>,
  none: string,
): string => (starts.size + contexts.size > 0 ? 'Everything has returned, and is hidden' : none);
