/** The stack the debugger shows: the frames of a step as the record holds them, and the one looked at. */

import { type RanBy, streamOf, type VariablesAnswer } from '@istalang/ista/playground';
import { useAsked } from '../../kit/use-asked.ts';
import type { BaseSession } from '../../view/base-session.ts';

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

/** The frame whose values are shown: the innermost of the person's own code, else the innermost. */
export function shownFrame(
  stack: VariablesAnswer | undefined,
): VariablesAnswer['stack'][number] | undefined {
  return stack?.stack.find(({ library }) => !library) ?? stack?.stack[0];
}
