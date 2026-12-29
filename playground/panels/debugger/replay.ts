/**
 * A replay: the page looking at a step a start or a context already ran
 * (docs/work/playground/design.md §2.4). The page's own, never the session's: the program goes
 * on, and nothing of a replay is sent but the questions to the record.
 *
 * - **Kept with its run:** a replay of a run that is gone is no replay.
 * - **Back and Forward walk the steps the record still holds** of what is replayed, else of what
 *   is selected. Forward past the last step leaves the replay.
 */

import { type EventOf, type RanBy, streamOf, type Viewed } from '@istalang/ista/playground';
import { usePageState } from '../../kit/page-state.ts';

export interface Replay {
  readonly run: number;
  readonly ran: RanBy;
  readonly step: number;
}

/** The record of what `ran` did, where the session keeps one. */
export function recordOf(
  viewed: Pick<Viewed, 'records'>,
  ran: RanBy,
): EventOf<'record'> | undefined {
  return viewed.records.get(streamOf(ran));
}

/** The replay the page is in, and how it is set and left. */
export function useReplay(viewed: Viewed): {
  readonly replay: Replay | undefined;
  readonly setReplay: (replay: Replay | undefined) => void;
} {
  const [held, setReplay] = usePageState<Replay | undefined>('replay', undefined);
  const replay = held !== undefined && held.run === viewed.run?.run ? held : undefined;
  return { replay, setReplay };
}
