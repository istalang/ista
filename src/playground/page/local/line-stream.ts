/**
 * A stream of lines of JSON read from `ista dev`'s server by `fetch` (local-addresses.ts), for
 * whatever a page follows there: its session's events (http-transport.ts), its language
 * server's messages (language-link.ts). What both do alike is here: a stream read to its end,
 * let go of while the page is hidden, and opened again after a pause that grows while the server
 * stays away, by the one loop that follows a server for as long as its reader lives (`followed`).
 *
 * The seams are the page's own `fetch`, pause and visibility, passed in, so no module names a
 * global and a test drives each.
 */

import { linesRead } from './local-addresses.ts';

/** What a stream is read with, of the page it is read in. */
export interface StreamSeams {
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

/** Hears a line of a stream; whether it takes the next. */
export type Reader<Line> = (line: Line) => boolean;

/** Reads the stream of lines `response` holds to its end, or until `heard` takes no more. */
async function read<Line>(response: Response, heard: Reader<Line>): Promise<void> {
  const reader = response.ok ? response.body?.getReader() : undefined;
  const decoder = new TextDecoder();
  let unread = '';
  // biome-ignore lint/performance/noAwaitInLoops: a stream is read one chunk after another.
  for (let chunk = await reader?.read(); chunk?.done === false; chunk = await reader?.read()) {
    const { lines, rest } = linesRead<Line>(unread + decoder.decode(chunk.value, { stream: true }));
    unread = rest;
    for (const line of lines) {
      if (!heard(line)) {
        // biome-ignore lint/performance/noAwaitInLoops: the stream is let go of, and no more read.
        await reader?.cancel();
        return;
      }
    }
  }
}

/** Settles once the page `shown` tells of is shown, or `closed` aborts, whichever is first. */
const untilShown = (
  shown: NonNullable<StreamSeams['shown']>,
  closed: AbortSignal,
): Promise<void> =>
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
 * Tells `heard` the stream of lines at `address`, to its end or until the page is hidden or
 * `closed` aborts; whether it was lost, by neither of the two.
 */
export async function streamed<Line>(
  { fetch, shown }: Pick<StreamSeams, 'fetch' | 'shown'>,
  address: string,
  closed: AbortSignal,
  heard: Reader<Line>,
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

/** When a lost stream is opened again, and what moves it. */
export interface Reopening {
  /** Settles when the next stream is due. */
  readonly due: () => Promise<void>;
  /** The server was reached: the next loss waits as briefly as the first. */
  readonly reached: () => void;
  /** Makes the next stream due now. */
  readonly now: () => void;
}

/**
 * When a lost stream is opened again: after a pause that doubles with each loss in a row, up to
 * `reopenAtMost`, and is as brief as at first once the server was reached.
 */
export function reopeningBy(pause: StreamSeams['pause']): Reopening {
  let losses = 0;
  let endPause: () => void = () => undefined;
  return {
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
    now: (): void => endPause(),
  };
}

/**
 * Follows a server until `closed` aborts: `stream` reads one stream to its end and answers
 * whether it was lost, each following the one before it, none while the page is hidden, and the
 * next after a loss when `reopening` says it is due.
 */
export async function followed(
  shown: StreamSeams['shown'],
  closed: AbortSignal,
  reopening: Reopening,
  stream: () => Promise<boolean>,
): Promise<void> {
  while (!closed.aborted) {
    if (shown?.now() === false) {
      // biome-ignore lint/performance/noAwaitInLoops: each stream follows the one before it.
      await untilShown(shown, closed);
    } else if (await stream()) {
      await reopening.due();
    }
  }
}
