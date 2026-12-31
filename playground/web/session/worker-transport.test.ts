/**
 * The two sides of a session's worker in one thread: the page's transport (worker-transport.ts)
 * on the worker's own dispatch (session-dispatch.ts). A page reads the session through them as
 * through any transport, each answer reaching the command it answers, each stream its own events.
 */

import { type Hello, Session, type SessionEvent } from '@istalang/ista/playground';
import { expect, it } from 'vitest';
import { sessionDispatch } from './session-dispatch.ts';
import type { AskedOfSession, FromSession } from './session-messages.ts';
import { type SessionPort, workerTransport } from './worker-transport.ts';

/** A port to `session`, answered by the worker's own dispatch, each message in a task of its own. */
function portTo(session: Session): SessionPort {
  const heard: ((event: { readonly data: unknown }) => void)[] = [];
  const asked = sessionDispatch(session, (data: FromSession) =>
    queueMicrotask(() => {
      for (const each of heard) {
        each({ data });
      }
    }),
  );
  return {
    addEventListener: (_type, listener) => heard.push(listener),
    postMessage: (message: AskedOfSession) => asked(message),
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
  expect(events[0]).toMatchObject({ kind: 'hello', session: 'page', resumed: false });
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

it('answers a command still waiting as the page lets go of its session', async () => {
  const transport = workerTransport({
    addEventListener: () => undefined,
    postMessage: () => undefined,
  });
  const sent = transport.send({ kind: 'play' });
  transport.close();
  expect(await sent).toMatchObject({ kind: 'refused' });
});
