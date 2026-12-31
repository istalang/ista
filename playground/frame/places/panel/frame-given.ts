/**
 * What a frame gives its own panels beside the view (base-session.ts, `FrameGiven`), held as the
 * page's own state: one making of it, for the frame and for a panel drawn alone.
 */

import { usePageState } from '../../../kit/page-state.ts';
import type { FrameGiven, LogsCleared } from '../../../view/base-session.ts';

export function useFrameGiven(say: FrameGiven['say']): FrameGiven {
  const [logsCleared, clearLogs] = usePageState<LogsCleared | undefined>('logs:cleared', undefined);
  return { say, logsCleared, clearLogs };
}
