/**
 * The steps of a stream's record as the page asks them (docs/arch/playground.md, The record):
 * asked as they are needed, never kept, since a record drops its oldest.
 */

import type { RecordedStep } from '@istalang/ista/playground';
import type { BaseSession } from '../base-session.ts';

/**
 * The steps of `stream` from `from` to `to`, both among them, that the record still holds: in
 * order, and not always one after another, since a library's are let go before the person's.
 */
export type StepsRead = (
  stream: string,
  from: number,
  to: number,
) => Promise<readonly RecordedStep[]>;

/** Reads steps of the record through `command`; none where it is refused. */
export const stepsRead =
  (command: BaseSession['command']): StepsRead =>
  async (stream, from, to) => {
    const answer = await command({ kind: 'steps', stream, from, to });
    return answer.kind === 'done' ? answer.result.steps : [];
  };
