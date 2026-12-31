/**
 * What refuses every start of a program (playground/README.md, Page rules): a stand-in that failed
 * to start, an extern nothing answers. Read and worded once, for the header's Run, the strip, the
 * debugger, the timeline and the Start panel, so no two of them differ.
 */

import { functionName } from '@istalang/ista/playground';
import type { Run } from './run.ts';

/** What refuses every start: a call nothing answers on the spot, or stand-ins that did not start. */
export interface StartRefusal {
  readonly kind: 'unanswered' | 'standIns';
  /** Why, and what can be done about it, in sentences. */
  readonly why: string;
  /** What has to happen first, as a button that cannot be pressed says it. */
  readonly until: string;
  /** What the stand-ins said as they failed; none of a call nothing answers. */
  readonly error?: string;
}

export function startRefusal({ run }: Run): StartRefusal | undefined {
  const { unanswered = [], refusals = [] } = run?.refused ?? {};
  const [first] = unanswered;
  if (first !== undefined) {
    const extern = functionName(first);
    return {
      kind: 'unanswered',
      why: `Nothing answers ${extern}. It is an extern fn, so it must answer on the spot, and you cannot be asked. Add a host module that answers it.`,
      until: `Nothing can start until something answers ${extern}.`,
    };
  }
  const error = refusals.join(' ');
  return refusals.length === 0
    ? undefined
    : {
        kind: 'standIns',
        why: `${error} Nothing was started: a program never runs with a stand-in missing.`,
        until: 'Nothing can start until every stand-in has started.',
        error,
      };
}

/** What refuses every start, in a few words. */
export const CANNOT_START = 'The program cannot start';
