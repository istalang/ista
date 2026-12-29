/**
 * The worker transport (worker-transport.ts) against a session behind the same messages a
 * worker's body speaks (session-messages.ts): a page reads the session through it as through any
 * transport, each answer reaching the command it answers, each stream its own events.
 */

import { type Hello, Session, type SessionEvent } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import type { FromSession, ToSession } from './session-messages.ts';
import { type SessionPort, workerTransport } from './worker-transport.ts';

/** A port to `session`, answering as a session's worker does, each message in a task of its own. */
function portTo(session: Session): SessionPort {
  const heard: ((event: { readonly data: unknown }) => void)[] = [];
  const tell = (data: FromSession) =>
    queueMicrotask(() => {
      for (const each of heard) {
        each({ data });
      }
    });
  const streams = new Map<number, () => void>();
  return {
    addEventListener: (_type, listener) => heard.push(listener),
    postMessage: (asked: ToSession) => {
      if (asked.kind === 'command') {
        session
          .send(session.id, asked.command)
          .then((answer) => tell({ kind: 'answer', id: asked.id, answer }));
      } else if (asked.kind === 'events') {
        const { stream } = asked;
        streams.set(
          stream,
          session.listen(asked.after, (event) => tell({ kind: 'event', stream, event })),
        );
      } else if (asked.kind === 'close') {
        streams.get(asked.stream)?.();
      }
    },
  };
}

const idle = (): Session =>
  new Session({
    id: 'page',
    runners: () => ({ send: () => undefined, receive: () => undefined, kill: () => undefined }),
    every: () => () => undefined,
    realNow: () => 0,
  });

it('gives each command its own answer and each stream the session’s events', async () => {
  const transport = workerTransport(portTo(idle()));
  const events: (Hello | SessionEvent)[] = [];
  transport.events(undefined, (event) => events.push(event));
  const [stopped, started] = await Promise.all([
    transport.send({ kind: 'stop' }),
    transport.send({ kind: 'start', function: 'main()', arguments: '[]' }),
  ]);
  expect(stopped).toEqual({ kind: 'refused', why: 'Nothing runs.' });
  expect(started).toEqual({ kind: 'refused', why: 'No build of the program runs yet.' });
  expect(events[0]).toEqual({ kind: 'hello', session: 'page', resumed: false });
  expect(events.some((event) => event.kind === 'run')).toBe(true);
});

it('hears nothing more of a stream it closed', async () => {
  const session = idle();
  const transport = workerTransport(portTo(session));
  const events: (Hello | SessionEvent)[] = [];
  transport.events(undefined, (event) => events.push(event));
  await transport.send({ kind: 'pause' });
  const heard = events.length;
  transport.close();
  await session.send(session.id, { kind: 'play' });
  await Promise.resolve();
  expect(events).toHaveLength(heard);
});
