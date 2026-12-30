/**
 * The calls left for the person (docs/arch/playground-plugins.md): open, asynchronous, and
 * answered by no stand-in. The one reading of them, for the panel and for its tab's count.
 *
 * After the run ended they stay listed, as Calls lists them, and are counted the same: what was
 * never answered is still what the person looks for. Only the tab stops asking for attention,
 * as it does of a place gone by: the count is of the place, and nothing is answered there.
 */

import type { PanelReport } from '@istalang/ista/playground';
import type { BaseSession } from '../../view/base-session.ts';
import { openCalls } from '../../view/calls.ts';
import { isEnded } from '../../view/run.ts';

export function answerReport({ viewed, there, looksBack }: BaseSession): PanelReport {
  const { inside, elsewhere } = openCalls(there);
  const canAnswer = !(isEnded(viewed) || looksBack);
  return { count: inside.length, elsewhere, attention: inside.length > 0 && canAnswer };
}
