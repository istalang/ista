/**
 * What refuses every start of a program (docs/work/playground/design.md §10): no build, a
 * stand-in that failed to start, an extern nothing answers. Read once, for the header's Run, the
 * strip and the Start panel, so the three never differ.
 */

import { functionName } from '../kit/words/function-name.ts';
import type { Run } from './run.ts';

/** What refuses every start: a call nothing answers on the spot, or stand-ins that did not start. */
export type StartRefusal =
  | { readonly kind: 'unanswered'; readonly extern: string }
  | { readonly kind: 'standIns'; readonly refusals: readonly string[] };

export function startRefusal({ run }: Run): StartRefusal | undefined {
  const { unanswered = [], refusals = [] } = run?.refused ?? {};
  const [first] = unanswered;
  if (first !== undefined) {
    return { kind: 'unanswered', extern: functionName(first) };
  }
  return refusals.length > 0 ? { kind: 'standIns', refusals } : undefined;
}

export const CANNOT_START = 'The program cannot start';

/** What refuses every start, as a button says it; undefined where nothing does. */
export function refusalWords(viewed: Run): string | undefined {
  const refusal = startRefusal(viewed);
  if (refusal === undefined) {
    return undefined;
  }
  return refusal.kind === 'unanswered'
    ? `Nothing can start until something answers ${refusal.extern}.`
    : 'Nothing can start until every stand-in has started.';
}
