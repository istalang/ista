/**
 * Whether a step of a context can come to anything by itself (docs/arch/playground.md, Stepping):
 * not where all it waits for is the person's to give, or is a context that waits so in its turn.
 */

import type { Awaited } from '../../protocol/awaited.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';

/** What is known of what waits. */
interface Waiting {
  readonly awaitedBy: (of: RanBy) => readonly Awaited[];
  /** Whether nothing more runs of a start or a context by itself. */
  readonly isDone: (of: RanBy) => boolean;
  /** Whether the end of a call may still come with nobody's doing. */
  readonly canCome: (call: number) => boolean;
}

/** Whether `of` waits, and for nothing that can come of itself; `within` are those that led to it. */
export function hangs(of: RanBy, waiting: Waiting, within: readonly string[] = []): boolean {
  const name = streamOf(of);
  // Contexts that wait for each other wait for ever: what one of them hangs on is all there is.
  if (within.includes(name)) {
    return true;
  }
  const awaited = waiting.awaitedBy(of);
  return (
    awaited.length > 0 &&
    awaited.every(({ instance, call }) => {
      if (instance !== undefined) {
        const context = { context: instance };
        return !waiting.isDone(context) && hangs(context, waiting, [...within, name]);
      }
      return call !== undefined && !waiting.canCome(call);
    })
  );
}
