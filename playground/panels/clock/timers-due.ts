/** The Clock tab's count: the timers waiting at the place looked at that the selection covers, none once the run is over. */

import type { PanelReport, Viewed } from '@istalang/ista/playground';
import { scoped, scopeOf } from '../../kit/session/scope.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { timersOf } from '../../view/timers.ts';
import { isOverThere } from '../shared/standing-words.ts';

export function clockReport({ viewed, there }: BaseSession): PanelReport {
  const { inside, elsewhere } = timersDue(there);
  return { count: isOverThere(viewed) ? 0 : inside.length, elsewhere, attention: false };
}

/** The timers the selection covers, and how many it leaves out. */
export const timersDue = (viewed: Viewed) =>
  scoped(timersOf(viewed), ({ of }) => of, scopeOf(viewed));
