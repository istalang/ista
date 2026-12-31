/** The Clock tab's count: the timers waiting at the place looked at that the selection covers, none once the run is over. */

import { type PanelReport, scoped, timersOf } from '@istalang/ista/playground';
import { type BaseSession, isOverThere } from '../../view/base-session.ts';

export function clockReport(session: BaseSession): PanelReport {
  const { inside, elsewhere } = timersDue(session);
  return { count: isOverThere(session) ? 0 : inside.length, elsewhere, attention: false };
}

/** The timers the selection covers, and how many it leaves out. */
export const timersDue = (session: BaseSession) =>
  scoped(session.there, timersOf(session.there, isOverThere(session)), ({ of }) => of);
