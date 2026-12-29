/**
 * A replay walked a step at a time (panels/debugger/replay.ts): where Back and Next line of the
 * timeline lead, by what the session keeps of the record. Back begins one at the last step kept;
 * past either end there is none.
 */

import type { Viewed } from '@istalang/ista/playground';
import { type Replay, recordOf } from '../../panels/debugger/replay.ts';

/** The step Back goes to: the one before the replay's, or the last of what is selected; none where none is kept. */
export function stepBack(viewed: Viewed, replay: Replay | undefined): Replay | undefined {
  const ran = replay?.ran ?? viewed.selection;
  const record = ran && recordOf(viewed, ran);
  const run = viewed.run?.run;
  if (ran === undefined || record === undefined || run === undefined) {
    return undefined;
  }
  if (replay === undefined) {
    return { run, ran, step: record.last };
  }
  return replay.step > record.first ? { ...replay, step: replay.step - 1 } : undefined;
}

/** The step Forward goes to within `replay`; undefined once it stands on the last, which leaves it. */
export function stepForward(viewed: Viewed, replay: Replay): Replay | undefined {
  const record = recordOf(viewed, replay.ran);
  return record !== undefined && replay.step < record.last
    ? { ...replay, step: replay.step + 1 }
    : undefined;
}
