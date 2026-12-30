/**
 * The frames the debugger shows of what stands: where its stack is read, and the one of it whose
 * line and values are shown.
 *
 * What stands is read by the frame its wait stands in, never by a step: a step leaves the record's
 * window while the wait stands, and the frame does not (docs/arch/playground.md, The record).
 */

import type { Standing, VariablesAnswer } from '@istalang/ista/playground';
import type { StackPlace } from '../../view/history/stack-asked.ts';

/**
 * Where the stack of what stands as `standing` is read: the frame it failed in, where its error
 * names one, else the frame of its first wait that names one, else the last step `last` its
 * record holds.
 */
export function standingPlace(
  standing: Pick<Standing, 'waits' | 'error'> | undefined,
  last: number | undefined,
): StackPlace | undefined {
  const frame =
    standing?.error?.frame ?? standing?.waits.find((wait) => wait.frame !== undefined)?.frame;
  if (frame !== undefined) {
    return { frame };
  }
  return last === undefined ? undefined : { at: last };
}

/**
 * The frame whose line and values are shown: the innermost standing on a line, a library's too,
 * else the innermost.
 */
export function shownFrame(
  stack: VariablesAnswer | undefined,
): VariablesAnswer['stack'][number] | undefined {
  return stack?.stack.find(({ site }) => site !== undefined) ?? stack?.stack[0];
}
