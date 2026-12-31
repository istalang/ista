/**
 * A page's transport to `ista dev`'s server (docs/arch/playground.md): the events read
 * as one stream of lines, each command posted. The addresses and what crosses them are
 * local-addresses.ts's.
 *
 * - **It reconnects by itself,** from the last event it heard: a stream that ends or fails is
 *   opened again after a pause, for the transport's life. The page is told each time it is lost
 *   and why (`lost`), and the pause grows while the server stays away, up to a few seconds, so a server
 *   that is gone is not asked three times a second for an evening; `retry` asks now. The server answers whether it goes on
 *   from there (`hello.resumed`), so a restarted `ista dev`, another session at the same address,
 *   is heard as one, and the page starts over.
 * - **A hidden page holds no stream:** a browser allows six connections to one server, so open
 *   tabs would starve each other. Shown again, it asks from its last event.
 * - **A command names the session of the last hello,** so one meant for a session that is gone
 *   is answered `wrongSession`, never done by the next. A server that can't be reached refuses
 *   it, one never reached yet as soon as that is known.
 * - **A server of another version is not read** (`protocolVersion`): one upgraded under a page left
 *   open. The page is to be loaded again (`reload`), which gives it the server's own; until it is,
 *   its session is lost, asked for again as any is, and each command refused with why.
 * - Read by `fetch`, not the browser's `EventSource`: Node has none, so the tests of a server
 *   would run another transport than the page's. The seams are the page's own `fetch`, pause and
 *   visibility, passed in, so the module names no global and a test drives each.
 */

import { thrownMessage } from '../../foundation/structures/thrown.ts';
import { protocolVersion } from '../protocol/agreed.ts';
import type { Answered, CommandKind } from '../protocol/page-commands.ts';
import { refused } from '../protocol/page-commands.ts';
import type { Hello, SessionEvent } from '../protocol/page-events.ts';
import { eventsRead, localAddresses, type Sent, wrongSessionStatus } from './local-addresses.ts';
import type { SessionLost, Transport } from './transport.ts';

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
  /** Loads the page again, once for each `version`: its server speaks that one, and not the page's. */
  readonly reload?: (version: number) => void;
}

/** How long a lost stream waits before it is opened again, in milliseconds: at first, and at most. */
const reopenAfter = 300;
const reopenAtMost = 5000;

type Heard = (event: Hello | SessionEvent) => void;

/** Hears an event of a stream; whether it takes the next. */
type Reader = (event: Hello | SessionEvent) => boolean;

/** Reads the stream of events `response` holds to its end, or until `heard` takes no more. */
async function read(response: Response, heard: Reader): Promise<void> {
  const reader = response.ok ? response.body?.getReader() : undefined;
  const decoder = new TextDecoder();
  let unread = '';
  // biome-ignore lint/performance/noAwaitInLoops: a stream is read one chunk after another.
  for (let chunk = await reader?.read(); chunk?.done === false; chunk = await reader?.read()) {
    const { events, rest } = eventsRead(unread + decoder.decode(chunk.value, { stream: true }));
    unread = rest;
    for (const event of events) {
      if (!heard(event)) {
        // biome-ignore lint/performance/noAwaitInLoops: the stream is let go of, and no more read.
        await reader?.cancel();
        return;
      }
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

/** Settles once the page `shown` tells of is shown, or `closed` aborts, whichever is first. */
const untilShown = (shown: NonNullable<HttpSeams['shown']>, closed: AbortSignal): Promise<void> =>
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
    closed.addEventListener('abort', done, { once: true });
  });

/**
 * Tells `heard` the stream of events at `address`, to its end or until the page is hidden or
 * `closed` aborts; whether it was lost, by neither of the two.
 */
async function streamed(
  { fetch, shown }: Pick<HttpSeams, 'fetch' | 'shown'>,
  address: string,
  closed: AbortSignal,
  heard: Reader,
): Promise<boolean> {
  const hidden = new AbortController();
  const stopWatching = shown?.watch(() => {
    if (!shown.now()) {
      hidden.abort();
    }
  });
  const signal = AbortSignal.any([closed, hidden.signal]);
  // A stream lost is opened again: what it was lost to is nothing a page shows.
  await fetch(address, { signal })
    .then((response) => read(response, heard))
    .catch(() => undefined);
  stopWatching?.();
  return !signal.aborted;
}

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

const otherVersion =
  "The playground's server is of another version than this page: load the page again.";

/** The session commands are for: the last hello's, or why there is none to send them to. */
type SessionKnown = { readonly id: string } | { readonly none: string };

/** The session of the last hello: who asks before the first waits for it, or for why there is none. */
function lastSession() {
  const first = Promise.withResolvers<SessionKnown>();
  let known: SessionKnown | undefined;
  const knows = (now: SessionKnown): void => {
    known = now;
    first.resolve(now);
  };
  return {
    get: (): Promise<SessionKnown> =>
      known === undefined ? first.promise : Promise.resolve(known),
    heard: (id: string): void => knows({ id }),
    /** There is no session to send to, as `why` says. */
    none: (why: string): void => knows({ none: why }),
    /** A stream was lost: a session reached before is asked still, and its server answers or not. */
    lost: (): void => {
      if (known === undefined) {
        knows({ none: "The playground's server can't be reached." });
      }
    },
  };
}

/** A transport to the server whose page is at `base`. */
export function httpTransport(base: string, seams: HttpSeams): Transport {
  const { fetch, pause, shown, reload } = seams;
  const reopening = reopeningBy(pause);
  const addressOf = (address: string): string => new URL(address, base).href;
  const closing = new AbortController();
  const closed = closing.signal;
  const session = lastSession();

  /** Follows the events from after `after`, one stream after another, until the transport closes. */
  async function follow(
    after: string | undefined,
    heard: Heard,
    lost: (why: SessionLost) => void,
  ): Promise<void> {
    let last = after;
    /** Why the stream being read will have been lost, if it is. */
    let why: SessionLost = 'unreachable';
    const told: Reader = (event) => {
      if (closed.aborted) {
        return false;
      }
      if (event.kind !== 'hello') {
        last = event.id;
      } else if (event.protocol === protocolVersion) {
        reopening.reached();
        session.heard(event.session);
      } else {
        session.none(otherVersion);
        why = 'otherVersion';
        reload?.(event.protocol);
        return false;
      }
      heard(event);
      return true;
    };
    while (!closed.aborted) {
      why = 'unreachable';
      if (shown?.now() === false) {
        // biome-ignore lint/performance/noAwaitInLoops: each stream follows the one before it.
        await untilShown(shown, closed);
      } else if (await streamed(seams, addressOf(localAddresses.events(last)), closed, told)) {
        session.lost();
        lost(why);
        await reopening.due();
      }
    }
  }

  return {
    send: async (command) => {
      const to = await session.get();
      return 'none' in to
        ? refused(to.none)
        : posted(fetch, addressOf(localAddresses.commands), { session: to.id, command });
    },
    events: (after, heard, lost = () => undefined) => {
      follow(after, heard, lost).catch(() => undefined);
    },
    retry: reopening.now,
    close: () => {
      session.none('The page let go of its session.');
      closing.abort();
    },
  };
}
