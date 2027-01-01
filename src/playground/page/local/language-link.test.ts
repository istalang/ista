/**
 * A page's link to its language server over a server a test scripts: what a connection that ends
 * or refuses leaves the next one. What the link does with a server that answers is held to a real
 * one (src/cli/commands/dev/language-served.test.ts).
 */

import { describe, expect, it } from 'vitest';
import { type LanguageMessage, languageLink } from './language-link.ts';
import { lineOf } from './local-addresses.ts';

const initialize: LanguageMessage = { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} };
const changed: LanguageMessage = { jsonrpc: '2.0', method: 'workspace/didChangeConfiguration' };

/** A post the link made: where to, what of, and how the server answers it. */
interface Post {
  readonly connection: string;
  readonly messages: readonly LanguageMessage[];
  readonly answer: (status: number) => void;
  readonly fail: () => void;
}

/** A link over a server whose streams and answers the test gives, its pauses held. */
function scripted() {
  const streams: {
    readonly name: string;
    readonly tell: (line: unknown) => void;
    readonly end: () => void;
  }[] = [];
  const posts: Post[] = [];
  const waits: number[] = [];
  let release: () => void = () => undefined;
  let names = 0;
  const link = languageLink('http://127.0.0.1:1/token/', {
    fetch: (address, request = {}) => {
      const name = new URL(address).searchParams.toString() || address;
      if (request.method !== 'POST') {
        const { promise, resolve } = Promise.withResolvers<Response>();
        const body = new ReadableStream<Uint8Array>({
          start: (controller) => {
            const end = () => {
              try {
                controller.close();
              } catch {
                // Ended already, by the link's own signal.
              }
            };
            request.signal?.addEventListener('abort', end, { once: true });
            streams.push({
              name,
              tell: (line) => controller.enqueue(new TextEncoder().encode(lineOf(line))),
              end,
            });
          },
        });
        resolve(new Response(body));
        return promise;
      }
      const { promise, resolve, reject } = Promise.withResolvers<Response>();
      posts.push({
        connection: name,
        messages: JSON.parse(String(request.body)) as LanguageMessage[],
        answer: (status) => resolve(new Response('', { status })),
        fail: () => reject(new Error('The post was lost.')),
      });
      return promise;
    },
    pause: (milliseconds) =>
      new Promise((resolve) => {
        waits.push(milliseconds);
        release = resolve;
      }),
    named: () => {
      names += 1;
      return `page-${names}`;
    },
    textOf: () => undefined,
  });
  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    link,
    streams,
    posts,
    waits,
    settled,
    /** The server opens the newest stream asked of it. */
    opens: async () => {
      streams.at(-1)?.tell({ opened: streams.at(-1)?.name });
      await settled();
    },
    passed: async () => {
      release();
      await settled();
    },
  };
}

describe("a page's link to its language server", () => {
  it('says its initialize to a new connection, whatever becomes of a post to the one before', async () => {
    const page = scripted();
    page.link.send(initialize);
    await page.settled();
    await page.opens();
    page.posts[0]?.answer(200);
    page.streams[0]?.tell({ jsonrpc: '2.0', id: 1, result: {} });
    await page.settled();
    // A post the first connection never answers, while it ends and the next opens.
    page.link.send(changed);
    await page.settled();
    expect(page.posts).toHaveLength(2);
    page.streams[0]?.end();
    await page.settled();
    await page.passed();
    await page.opens();
    page.posts[1]?.fail();
    await page.settled();
    const toSecond = page.posts.filter(({ connection }) => connection === page.streams[1]?.name);
    expect(toSecond.flatMap(({ messages }) => messages.map(({ method }) => method))).toEqual([
      'initialize',
    ]);
  });

  it('waits before it opens another connection when a post is refused, longer each time', async () => {
    const page = scripted();
    page.link.send(initialize);
    await page.settled();
    await page.opens();
    page.posts[0]?.answer(413);
    await page.settled();
    expect(page.streams).toHaveLength(1);
    expect(page.waits).toEqual([300]);
    await page.passed();
    await page.opens();
    page.posts[1]?.answer(413);
    await page.settled();
    expect(page.streams).toHaveLength(2);
    expect(page.waits).toEqual([300, 600]);
  });
});
