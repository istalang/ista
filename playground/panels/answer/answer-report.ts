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
import { openCalls, waitsNow } from '../../view/calls.ts';

export function answerReport({ now, there }: BaseSession): PanelReport {
  const { inside, elsewhere } = openCalls(there);
  const attention = inside.some((call) => waitsNow(now, call));
  return { count: inside.length, elsewhere, attention };
}
