/**
 * A session's side of the worker's messages (session-messages.ts): each command answered by its
 * number, each stream of events told by its own, a stream closed heard of no more. It knows no
 * worker: `tell` is how it says anything, so a test pairs it with the page's side
 * (worker-transport.ts) in one thread.
 */

import type { Session } from '@istalang/ista/playground';
import type { AskedOfSession, FromSession } from './session-messages.ts';

/** Does what a page asks of `session`, telling it through `tell`. */
export function sessionDispatch(
  session: Session,
  tell: (said: FromSession) => void,
): (asked: AskedOfSession) => void {
  const streams = new Map<number, () => void>();
  return (asked) => {
    switch (asked.kind) {
      case 'command':
        session.send(session.id, asked.command).then(
          (answer) => tell({ kind: 'answer', id: asked.id, answer }),
          (error: unknown) =>
            tell({ kind: 'answer', id: asked.id, answer: { kind: 'refused', why: String(error) } }),
        );
        return;
      case 'events': {
        const { stream } = asked;
        streams.set(
          stream,
          session.listen(asked.after, (event) => tell({ kind: 'event', stream, event })),
        );
        return;
      }
      default:
        streams.get(asked.stream)?.();
        streams.delete(asked.stream);
    }
  };
}
