/** The frame the debugger shows of a stack: the one whose line and values are shown. */

import { type FrameShown, isOnLinesOf } from '@istalang/ista/playground';
import type { StackShown } from '../../../view/history/stack-there.ts';

/**
 * The frame whose line and values are shown: the one on the line stood on, else the innermost
 * standing on a line, a library's too, else the innermost.
 */
export function shownFrame(stack: StackShown | undefined): FrameShown | undefined {
  const { stack: frames = [], at } = stack ?? {};
  const onLine = at && frames.find(({ site }) => site !== undefined && isOnLinesOf(site, at));
  return onLine ?? frames.find(({ site }) => site !== undefined) ?? frames[0];
}
