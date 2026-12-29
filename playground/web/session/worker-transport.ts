/**
 * A page's transport to a session in a worker (docs/work/playground/contracts.md §3): commands
 * and events as the worker's messages (session-messages.ts), the third transport beside the
 * in-process one and `ista dev`'s HTTP.
 */

import type { Answered, CommandKind, CommandOf, Transport } from '@istalang/ista/playground';
import type { AskedOfSession, FromSession } from './session-messages.ts';

/** The side of a worker a page holds: enough of `Worker` for a transport, and for a test's double. */
export interface SessionPort {
  readonly postMessage: (message: AskedOfSession) => void;
  readonly addEventListener: (
    type: 'message',
    heard: (event: { readonly data: unknown }) => void,
  ) => void;
}

/** A transport to the session the worker behind `port` holds. */
export function workerTransport(port: SessionPort): Transport {
  const answers = new Map<number, (answer: Answered) => void>();
  const streams = new Map<
    number,
    (event: Extract<FromSession, { kind: 'event' }>['event']) => void
  >();
  let sent = 0;
  let opened = 0;
  port.addEventListener('message', ({ data }) => {
    const said = data as FromSession;
    if (said.kind === 'answer') {
      answers.get(said.id)?.(said.answer);
      answers.delete(said.id);
    } else {
      streams.get(said.stream)?.(said.event);
    }
  });
  return {
    send: <Kind extends CommandKind>(command: CommandOf<Kind>) => {
      sent += 1;
      const id = sent;
      return new Promise<Answered<Kind>>((resolve) => {
        // The worker answers a command with the answer of its kind (session-host.ts).
        answers.set(id, resolve as (answer: Answered) => void);
        port.postMessage({ kind: 'command', id, command: command as CommandOf });
      });
    },
    events: (after, heard) => {
      opened += 1;
      streams.set(opened, heard);
      port.postMessage({ kind: 'events', stream: opened, after });
    },
    // A session in the page's own worker is never lost.
    retry: () => undefined,
    close: () => {
      for (const stream of streams.keys()) {
        port.postMessage({ kind: 'close', stream });
      }
      streams.clear();
    },
  };
}
