/**
 * A page's transport while its server is away (docs/arch/playground.md, Protocols): the page is
 * told the session is lost, the transport asks again by itself, less often the longer the server
 * stays away, and at once when the page asks it to. What it does with a server that answers is
 * held to a real one (src/cli/commands/dev/playground-server.test.ts).
 */

import { describe, expect, it } from 'vitest';
import { protocolVersion } from '../../protocol/agreed.ts';
import type { Hello } from '../../protocol/page-events.ts';
import type { SessionLost } from '../transport.ts';
import { type HttpSeams, httpTransport } from './http-transport.ts';
import { eventLine } from './local-addresses.ts';

const refusal = new Error('The server refused the connection.');

const hello: Hello = {
  kind: 'hello',
  protocol: protocolVersion,
  session: 'one',
  resumed: false,
};

/** A stream of `hello` that then ends, as a server closing one does. */
const helloThenEnd = (): Response => new Response(eventLine(hello));

/** A transport over a server that answers `answers` in order, then is away, its pauses held. */
function away(
  answers: readonly ((() => Response) | undefined)[] = [],
  seams: Pick<HttpSeams, 'reload'> = {},
) {
  const waits: number[] = [];
  let asked = 0;
  let release: () => void = () => undefined;
  const transport = httpTransport('http://127.0.0.1:1/token/', {
    fetch: () => {
      const answer = answers[asked];
      asked += 1;
      return answer === undefined ? Promise.reject(refusal) : Promise.resolve(answer());
    },
    pause: (milliseconds) =>
      new Promise((resolve) => {
        waits.push(milliseconds);
        release = resolve;
      }),
    ...seams,
  });
  const lost: SessionLost[] = [];
  const heard: Hello[] = [];
  transport.events(
    undefined,
    (event) => {
      if (event.kind === 'hello') {
        heard.push(event);
      }
    },
    (why) => lost.push(why),
  );
  /** Lets what the transport awaits settle. */
  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    transport,
    waits,
    heard,
    asked: () => asked,
    lost: () => lost.length,
    /** Why the session is out of reach, as last told. */
    why: () => lost.at(-1),
    settled,
    /** Ends the pause the transport waits in, as its time passing does. */
    passed: async () => {
      release();
      await settled();
    },
  };
}

describe('a transport whose server is away', () => {
  it('says the session is lost each time a stream is, and waits longer before each next', async () => {
    const page = away();
    await page.settled();
    expect(page.lost()).toBe(1);
    for (let turn = 0; turn < 6; turn += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: each pause follows the one before it.
      await page.passed();
    }
    expect(page.lost()).toBe(7);
    expect(page.waits).toEqual([300, 600, 1200, 2400, 4800, 5000, 5000]);
    page.transport.close();
  });

  it('asks again at once when told to, however long it would have waited', async () => {
    const page = away();
    await page.settled();
    expect(page.asked()).toBe(1);
    page.transport.retry?.();
    await page.settled();
    expect(page.asked()).toBe(2);
    page.transport.close();
  });

  it('refuses a command sent before the server was ever reached, once it knows, and after', async () => {
    const page = away();
    const before = page.transport.send({ kind: 'play' });
    const why = "The playground's server can't be reached.";
    expect(await before).toEqual({ kind: 'refused', why });
    expect(await page.transport.send({ kind: 'play' })).toEqual({ kind: 'refused', why });
    page.transport.close();
  });

  it('answers a command still waiting for a session as it is closed', async () => {
    const transport = httpTransport('http://127.0.0.1:1/token/', {
      fetch: () => new Promise(() => undefined),
      pause: () => Promise.resolve(),
    });
    transport.events(undefined, () => undefined);
    const sent = transport.send({ kind: 'play' });
    transport.close();
    expect(await sent).toMatchObject({ kind: 'refused' });
  });

  it('waits as briefly as at first once the server answered again', async () => {
    const page = away([undefined, undefined, helloThenEnd]);
    await page.settled();
    await page.passed();
    await page.passed();
    expect(page.heard).toEqual([hello]);
    expect(page.waits).toEqual([300, 600, 300]);
    page.transport.close();
  });
});

it('reads nothing of a server of another version, says why, and goes on when it is of its own', async () => {
  const other = { ...hello, protocol: protocolVersion + 1 };
  const reloads: number[] = [];
  const page = away(
    [
      () => new Response(`${JSON.stringify(other)}\n${JSON.stringify({ kind: 'clock' })}\n`),
      helloThenEnd,
    ],
    { reload: (version) => reloads.push(version) },
  );
  expect(await page.transport.send({ kind: 'play' })).toEqual({
    kind: 'refused',
    why: "The playground's server is of another version than this page: load the page again.",
  });
  await page.settled();
  expect({ heard: page.heard, reloads, why: page.why() }).toEqual({
    heard: [],
    reloads: [protocolVersion + 1],
    why: 'otherVersion',
  });
  page.transport.retry?.();
  await page.settled();
  expect(page.heard).toEqual([hello]);
  // Of its own version, a server gone is only out of reach.
  expect(page.why()).toBe('unreachable');
  page.transport.close();
});
