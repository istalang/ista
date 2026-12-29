/**
 * The in-process transport (docs/work/playground/design.md §3): a page, a test or an agent holding
 * its session directly, with the same commands and events as over HTTP or a worker's messages.
 */

import type { Session } from '../session/session.ts';
import type { Transport } from './transport.ts';

/** A transport to `session`, in its own process. */
export function sessionTransport(session: Session): Transport {
  const stops: (() => void)[] = [];
  return {
    send: (command) => session.send(session.id, command),
    events: (after, heard) => {
      stops.push(session.listen(after, heard));
    },
    // A session in the page's own process is never lost.
    retry: () => undefined,
    close: () => {
      for (const stop of stops.splice(0)) {
        stop();
      }
    },
  };
}
