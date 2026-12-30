/**
 * A replay: the page looking at a step a start or a context already ran
 * (docs/arch/playground.md, The record). The page's own, never a state of the session: nothing
 * of a replay is sent but the questions to the record, and the pause it is entered with.
 *
 * - **Entering it pauses, and Play leaves it:** a program that went on while its past is read
 *   would move the clock and the calls under the person's eyes.
 * - **Left by selecting:** it is of what was selected when it was entered.
 * - **Kept with its run:** a replay of a run that is gone is no replay.
 * - **Back and Forward walk the steps the record still holds** of what is replayed, else of what
 *   is selected. Forward past the last step leaves the replay.
 */

import {
  type EventOf,
  type RanBy,
  streamOf,
  type View,
  type Viewed,
} from '@istalang/ista/playground';
import { usePageState } from '../kit/page-state.ts';
import { type BaseSession, tell } from './base-session.ts';

/** A replay, in the word every place names one by. */
export const REPLAY = 'Replay';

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

/** The replay the page is in, if any. */
export function useReplay(viewed: Viewed): Replay | undefined {
  return useHeldReplay(viewed)[0];
}

function useHeldReplay(
  viewed: Viewed,
): readonly [Replay | undefined, (replay: Replay | undefined) => void] {
  const [held, setReplay] = usePageState<Replay | undefined>('replay', undefined);
  return [held !== undefined && held.run === viewed.run?.run ? held : undefined, setReplay];
}

/**
 * The replay with how it is entered, walked and left. Entering one pauses a program that plays:
 * nothing passes while what already ran is read.
 */
export function useReplayControl(session: Pick<BaseSession, 'viewed' | 'command' | 'say'>): {
  readonly replay: Replay | undefined;
  /** Stands on `step`: entering the replay where the page is in none. */
  readonly show: (step: Replay) => void;
  readonly leave: () => void;
} {
  const { run } = session.viewed;
  const [replay, setReplay] = useHeldReplay(session.viewed);
  return {
    replay,
    show: (step) => {
      if (replay === undefined && run?.life === 'live' && !run.paused) {
        tell(session, { kind: 'pause' });
      }
      setReplay(step);
    },
    leave: () => setReplay(undefined),
  };
}

/**
 * `view` with a selection that leaves the replay: a replay is of what was selected as it was
 * entered, so whoever selects, in the header, a tree, a track or a plug-in's panel, looks at the
 * program as it stands again. The frame reads and selects through this one alone.
 *
 * Rejected: no replay wherever the selection differs from the one it was entered with, derived at
 * the read. The replay would come back as its start is selected again.
 */
export function useViewLeavingReplay(view: View): View {
  const [, setReplay] = useHeldReplay(view.get());
  return {
    ...view,
    select: (selection) => {
      setReplay(undefined);
      view.select(selection);
    },
  };
}
