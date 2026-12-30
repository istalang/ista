/**
 * What the debugger asks of the statement record (docs/work/playground/contracts.md §4): the
 * stack with each frame's values at a step, and the stretch of steps leading to one. Asked again
 * as the step or the record moves, never kept by the page.
 */

import { type RecordedStep, streamOf } from '@istalang/ista/playground';
import { useAsked } from '../../kit/session/use-asked.ts';
import type { BaseSession } from '../../view/base-session.ts';
import type { Replay } from '../../view/replay.ts';

/** How many steps before a replay's step are read with it: the lines it shows as already run. */
const stretch = 200;

/** The steps leading to `replay`'s, its own the last; undefined with no replay, or while asked. */
export function useSteps(
  { command }: Pick<BaseSession, 'command'>,
  replay: Replay | undefined,
): readonly RecordedStep[] | undefined {
  const key = replay && `${replay.run}:${streamOf(replay.ran)}:${replay.step}`;
  return useAsked(key, async () => {
    if (replay === undefined) {
      return;
    }
    const from = Math.max(0, replay.step - stretch);
    const answer = await command({
      kind: 'steps',
      stream: streamOf(replay.ran),
      from,
      to: replay.step,
    });
    return answer.kind === 'done' ? answer.result.steps : undefined;
  });
}
