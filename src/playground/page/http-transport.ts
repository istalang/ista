/**
 * A page's transport to `ista dev`'s server (docs/work/playground/design.md §3): the events read
 * as one stream of lines, each command posted. The addresses and what crosses them are
 * local-addresses.ts's.
 *
 * - **It reconnects by itself,** from the last event it heard: a stream that ends or fails is
 *   opened again after a pause, for the transport's life. The page is told each time it is lost
 *   (`lost`), and the pause grows while the server stays away, up to a few seconds, so a server
 *   that is gone is not asked three times a second for an evening; `retry` asks now. The server answers whether it goes on
 *   from there (`hello.resumed`), so a restarted `ista dev`, another session at the same address,
 *   is heard as one, and the page starts over.
 * - **A hidden page holds no stream:** a browser allows six connections to one server, so open
 *   tabs would starve each other. Shown again, it asks from its last event.
 * - **A command names the session of the last hello,** so one meant for a session that is gone
 *   is answered `wrongSession`, never done by the next. A server that can't be reached refuses it.
 * - Read by `fetch`, not the browser's `EventSource`: Node has none, so the tests of a server
 *   would run another transport than the page's. The seams are the page's own `fetch`, pause and
 *   visibility, passed in, so the module names no global and a test drives each.
 */

import { thrownMessage } from '../../foundation/structures/thrown.ts';
import type { Answered, CommandKind } from '../protocol/page-commands.ts';
import type { Hello, SessionEvent } from '../protocol/page-events.ts';
import { refused } from '../session/command-answers.ts';
import { eventsRead, localAddresses, type Sent, wrongSessionStatus } from './local-addresses.ts';
import type { Transport } from './transport.ts';

/** What a transport over HTTP is given of the page it runs in. */
export interface HttpSeams {
  readonly fetch: (address: string, request?: RequestInit) => Promise<Response>;
  /** Settles after `milliseconds`. */
  readonly pause: (milliseconds: number) => Promise<void>;
  /** Whether the page is shown now, and a call at each change of it; a page never hidden gives none. */
  readonly shown?: {
    readonly now: () => boolean;
    /** Calls `changed` whenever it may have changed; what stops it. */
    readonly watch: (changed: () => void) => () => void;
  };
}

/** How long a lost stream waits before it is opened again, in milliseconds: at first, and at most. */
const reopenAfter = 300;
const reopenAtMost = 5000;

type Heard = (event: Hello | SessionEvent) => void;

/** Reads the stream of events `response` holds to its end, telling `heard` each. */
async function read(response: Response, heard: Heard): Promise<void> {
  const reader = response.ok ? response.body?.getReader() : undefined;
  const decoder = new TextDecoder();
  let unread = '';
  // biome-ignore lint/performance/noAwaitInLoops: a stream is read one chunk after another.
  for (let chunk = await reader?.read(); chunk?.done === false; chunk = await reader?.read()) {
    const { events, rest } = eventsRead(unread + decoder.decode(chunk.value, { stream: true }));
    unread = rest;
    for (const event of events) {
      heard(event);
    }
  }
}

/** Posts `sent` to the server's `address`; its answer, a refusal where it gave none. */
async function posted<Kind extends CommandKind>(
  fetch: HttpSeams['fetch'],
  address: string,
  sent: Sent<Kind>,
): Promise<Answered<Kind>> {
  try {
    const response = await fetch(address, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sent),
    });
    return response.ok || response.status === wrongSessionStatus
      ? ((await response.json()) as Answered<Kind>)
      : refused(`The playground's server refused it: ${await response.text()}`);
  } catch (error) {
    return refused(`The playground's server didn't answer: ${thrownMessage(error)}`);
  }
}

/** Settles once the page `shown` tells of is shown, or `closed` settled, whichever is first. */
const untilShown = (shown: NonNullable<HttpSeams['shown']>, closed: Promise<void>): Promise<void> =>
  new Promise((resolve) => {
    const done = () => {
      stop();
      resolve();
    };
    const stop = shown.watch(() => {
      if (shown.now()) {
        done();
      }
    });
    closed.then(done, done);
  });

/**
 * When a lost stream is opened again: after a pause that doubles with each loss in a row, up to
 * `reopenAtMost`, and is as brief as at first once the server was reached.
 */
function reopeningBy(pause: HttpSeams['pause']) {
  let losses = 0;
  let endPause: () => void = () => undefined;
  return {
    /** Settles when the next stream is due. */
    due: (): Promise<void> => {
      const wait = Math.min(reopenAfter * 2 ** losses, reopenAtMost);
      losses += 1;
      return new Promise((resolve) => {
        endPause = resolve;
        pause(wait).then(resolve, resolve);
      });
    },
    reached: (): void => {
      losses = 0;
    },
    /** Makes the next stream due now. */
    now: (): void => endPause(),
  };
}

/** The session of the last hello: who asks before the first waits for it. */
function lastSession() {
  let tellFirst: (session: string) => void = () => undefined;
  let last = new Promise<string>((resolve) => {
    tellFirst = resolve;
  });
  return {
    id: (): Promise<string> => last,
    heard: (session: string): void => {
      tellFirst(session);
      last = Promise.resolve(session);
    },
  };
}

/** A transport to the server whose page is at `base`. */
export function httpTransport(base: string, { fetch, pause, shown }: HttpSeams): Transport {
  const reopening = reopeningBy(pause);
  const addressOf = (address: string): string => new URL(address, base).href;
  const streams = new Set<AbortController>();
  let isClosed = false;
  let closeNow: () => void = () => undefined;
  const closed = new Promise<void>((resolve) => {
    closeNow = resolve;
  });
  const session = lastSession();

  /** One stream of the events after `last`, read to its end or until the page is hidden. */
  async function stream(last: string | undefined, heard: Heard, lost: () => void): Promise<void> {
    const open = new AbortController();
    const stopWatching = shown?.watch(() => {
      if (!shown.now()) {
        open.abort();
      }
    });
    streams.add(open);
    // A stream lost, however, is opened again: what it was lost to is nothing a page shows.
    await fetch(addressOf(localAddresses.events(last)), { signal: open.signal })
      .then((response) => read(response, heard))
      .catch(() => undefined);
    streams.delete(open);
    stopWatching?.();
    if (!(isClosed || open.signal.aborted)) {
      lost();
      await reopening.due();
    }
  }

  /** Follows the events from after `after`, one stream after another, until the transport closes. */
  async function follow(after: string | undefined, heard: Heard, lost: () => void): Promise<void> {
    let last = after;
    const told: Heard = (event) => {
      if (event.kind === 'hello') {
        reopening.reached();
        session.heard(event.session);
      } else {
        last = event.id;
      }
      heard(event);
    };
    while (!isClosed) {
      // biome-ignore lint/performance/noAwaitInLoops: each stream follows the one before it.
      await (shown?.now() === false ? untilShown(shown, closed) : stream(last, told, lost));
    }
  }

  return {
    send: async (command) =>
      posted(fetch, addressOf(localAddresses.commands), { session: await session.id(), command }),
    events: (after, heard, lost = () => undefined) => {
      follow(after, heard, lost).catch(() => undefined);
    },
    retry: reopening.now,
    close: () => {
      isClosed = true;
      closeNow();
      for (const open of streams) {
        open.abort();
      }
    },
  };
}
