/**
 * The steps of a stream's record as the page asks them (docs/arch/playground.md, The record):
 * asked as they are needed, never kept, since a record drops its oldest.
 *
 * A line somebody wrote, the person's or a library's, is all of the record a place stands on
 * (`linesOf`): every call and return is a step passed over.
 */

import type { RecordedStep, Site } from '@istalang/ista/playground';
import type { BaseSession } from '../base-session.ts';

/** A statement of the record with the line it stands on, a library's saying so (`site.library`). */
export type Line = Extract<RecordedStep, { kind: 'statement' }> & { readonly site: Site };

/** The statements among `steps`, each with its line. */
export function linesOf(steps: readonly RecordedStep[]): readonly Line[] {
  return steps.flatMap((step) =>
    step.kind === 'statement' && step.site !== undefined ? [{ ...step, site: step.site }] : [],
  );
}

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
