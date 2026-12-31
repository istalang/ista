/** What a frame gives its own panels (base-session.ts), for a test that reads none of it. */

import type { FrameGiven } from '../../view/base-session.ts';

export const nothingGiven: FrameGiven = {
  say: () => undefined,
  logsCleared: undefined,
  clearLogs: () => undefined,
};
