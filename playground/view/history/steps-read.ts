/**
 * The steps of a stream's record as the page asks them (docs/arch/playground.md, The record):
 * asked as they are needed, never kept, since a record drops its oldest.
 *
 * A line of the person's code is where looking back stops (`isStop`): a library's lines, and
 * every call and return, are steps of the record it passes over.
 */

import type { RecordedStep, Site } from '@istalang/ista/playground';
import type { BaseSession } from '../base-session.ts';

/** Whether looking back stops at `step`: a statement of the person's own code, never a library's. */
export const isStop = (step: RecordedStep): boolean =>
  step.kind === 'statement' && step.site?.library !== true;

/** The statements of the person's own code among `steps` that stand on a line, each with its line. */
export function linesOf(
  steps: readonly RecordedStep[],
): readonly (Extract<RecordedStep, { kind: 'statement' }> & { readonly site: Site })[] {
  return steps.flatMap((step) =>
    step.kind === 'statement' && step.site !== undefined && isStop(step)
      ? [{ ...step, site: step.site }]
      : [],
  );
}

/** The steps of `stream` from `from` to `to`, both among them, that the record still holds. */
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
