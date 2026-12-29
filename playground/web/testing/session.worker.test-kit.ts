/** The session's worker of the web shell's test page: its runner is the tests' own. */

import { serveSession } from '../session/session-host.ts';

serveSession({
  runner: () =>
    new Worker(new URL('./runner.worker.test-kit.ts', import.meta.url), { type: 'module' }),
});
