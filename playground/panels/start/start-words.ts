/**
 * What the Start panel says of the run, for the panel, its tab and the frame's own Run button:
 * what refuses every start, if anything does.
 */

import { functionName } from '../../kit/words/names.ts';
import type { BaseSession } from '../shared/base-session.ts';

/** What refuses every start, as the run says it; undefined where nothing does. */
export function refusalWords({ viewed }: Pick<BaseSession, 'viewed'>): string | undefined {
  const { unanswered = [], refusals = [] } = viewed.run?.refused ?? {};
  const [first] = unanswered;
  if (first !== undefined) {
    return `Nothing can start until something answers ${functionName(first)}.`;
  }
  return refusals.length > 0 ? 'Nothing can start until every stand-in has started.' : undefined;
}
