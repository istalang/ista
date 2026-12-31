/** The frame the debugger shows of a stack: the one whose line and values are shown. */

import type { FrameShown } from '@istalang/ista/playground';
import type { StackShown } from '../../../view/history/stack-there.ts';

/**
 * The frame whose line and values are shown: the innermost standing on a line, a library's too,
 * else the innermost.
 */
export function shownFrame(stack: StackShown | undefined): FrameShown | undefined {
  return stack?.stack.find(({ site }) => site !== undefined) ?? stack?.stack[0];
}
