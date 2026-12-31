/**
 * A page's transport to a session in a worker (docs/arch/playground.md, Protocols): commands
 * and events as the worker's messages (session-messages.ts), the third transport beside the
 * in-process one and `ista dev`'s HTTP.
 *
 * - **What the worker says is handed on in one go** (`later`), each message in its order, answers
 *   among the events: a worker posts an event a message, a page draws itself again at each task
 *   that changed its view, and a clock moved over sixty timers was a thousand drawings, the page
 *   frozen for half a minute. Gathered, a burst is one change to draw. An answer waits its turn with
 *   the events said before it, so what asked sees the view they made.
 * - Rejected: gathering in the view (`viewOf`), which every transport shares: `ista dev`'s
 *   already hears a chunk of events in one task, and a page in the session's own process hears
 *   each as it is told, which its tests read at once.
 */

import {
  type Answered,
  type CommandKind,
  type CommandOf,
  Pending,
  type Transport,
} from '@istalang/ista/playground';
import type { AskedOfSession, FromSession } from './session-messages.ts';

/** The side of a worker a page holds: enough of `Worker` for a transport, and for a test's double. */
export interface SessionPort {
  readonly postMessage: (message: AskedOfSession) => void;
  readonly addEventListener: (
    type: 'message',
    heard: (event: { readonly data: unknown }) => void,
  ) => void;
}

/** Runs `work` in a task of its own, after the messages that have already come. */
const inItsOwnTask = (work: () => void): void => {
  setTimeout(work, 0);
};

/** A transport to the session the worker behind `port` holds; `later` runs what hands its messages on. */
export function workerTransport(
  port: SessionPort,
  later: (work: () => void) => void = inItsOwnTask,
): Transport {
  const answers = new Pending<number, Answered>();
  const streams = new Map<
    number,
    (event: Extract<FromSession, { kind: 'event' }>['event']) => void
  >();
  let sent = 0;
  let opened = 0;
  let gathered: FromSession[] = [];
  const handOn = () => {
    const said = gathered;
    gathered = [];
    for (const each of said) {
      if (each.kind === 'answer') {
        answers.settle(each.id, each.answer);
      } else {
        streams.get(each.stream)?.(each.event);
      }
    }
  };
  port.addEventListener('message', ({ data }) => {
    gathered.push(data as FromSession);
    if (gathered.length === 1) {
      later(handOn);
    }
  });
  return {
    send: <Kind extends CommandKind>(command: CommandOf<Kind>) => {
      sent += 1;
      const id = sent;
      // The worker answers a command with the answer of its kind (session-host.ts).
      return answers.answerTo(id, () =>
        port.postMessage({ kind: 'command', id, command: command as CommandOf }),
      ) as Promise<Answered<Kind>>;
    },
    events: (after, heard) => {
      opened += 1;
      streams.set(opened, heard);
      port.postMessage({ kind: 'events', stream: opened, after });
    },
    close: () => {
      for (const stream of streams.keys()) {
        port.postMessage({ kind: 'close', stream });
      }
      streams.clear();
      answers.settleAll({ kind: 'refused', why: 'The page let go of its session.' });
    },
  };
}
