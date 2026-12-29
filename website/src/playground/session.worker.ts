/** The session's worker of the site's playground: the compiler, the language server, the session. */

import { serveSession } from 'ista-playground/web/session-host';

serveSession({
  runner: () => new Worker(new URL('./runner.worker.ts', import.meta.url), { type: 'module' }),
});
