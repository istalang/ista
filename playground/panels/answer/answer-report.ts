/**
 * The calls left for the person (docs/work/playground/design.md §4.1): open, asynchronous, and
 * answered by no stand-in. The one reading of them, for the panel and for its tab's count.
 *
 * After the run ended they stay listed, as Calls lists them, and are counted the same: what was
 * never answered is still what the person looks for. Only the tab stops asking for attention.
 */

import type { PanelReport } from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';
import { openCalls } from '../../view/calls.ts';
import { isEnded } from '../../view/run.ts';

export function answerReport({ viewed }: BaseSession): PanelReport {
  const { inside, elsewhere } = openCalls(viewed);
  return { count: inside.length, elsewhere, attention: inside.length > 0 && !isEnded(viewed) };
}
