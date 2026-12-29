/**
 * What the debugger asks of the statement record (docs/work/playground/contracts.md §4): the
 * stack with each frame's values at a step, and the stretch of steps leading to one. Asked again
 * as the step or the record moves, never kept by the page.
 */

import {
  type RanBy,
  type RecordedStep,
  streamOf,
  type VariablesAnswer,
} from '@istalang/ista/playground';
import { useAsked } from '../../kit/use-asked.ts';
import type { BaseSession } from '../shared/base-session.ts';
import type { Replay } from './replay.ts';

/** How many steps before a replay's step are read with it: the lines it shows as already run. */
const stretch = 200;

/** The stack of `ran` at the step `at`; undefined while asked, or where no record holds it. */
export function useStack(
  { send, viewed }: Pick<BaseSession, 'send' | 'viewed'>,
  ran: RanBy | undefined,
  at: number | undefined,
): VariablesAnswer | undefined {
  const run = viewed.run?.run;
  const key = ran === undefined || at === undefined ? undefined : `${run}:${streamOf(ran)}:${at}`;
  return useAsked(key, async () => {
    if (ran === undefined || at === undefined) {
      return;
    }
    const answer = await send({ kind: 'variables', stream: streamOf(ran), at });
    return answer.kind === 'done' ? answer.result : undefined;
  });
}

/** The steps leading to `replay`'s, its own the last; undefined with no replay, or while asked. */
export function useSteps(
  { send }: Pick<BaseSession, 'send'>,
  replay: Replay | undefined,
): readonly RecordedStep[] | undefined {
  const key = replay && `${replay.run}:${streamOf(replay.ran)}:${replay.step}`;
  return useAsked(key, async () => {
    if (replay === undefined) {
      return;
    }
    const from = Math.max(0, replay.step - stretch);
    const answer = await send({
      kind: 'steps',
      stream: streamOf(replay.ran),
      from,
      to: replay.step,
    });
    return answer.kind === 'done' ? answer.result.steps : undefined;
  });
}

/** The frame whose values are shown: the innermost of the person's own code, else the innermost. */
export function shownFrame(
  stack: VariablesAnswer | undefined,
): VariablesAnswer['stack'][number] | undefined {
  return stack?.stack.find(({ library }) => !library) ?? stack?.stack[0];
}
