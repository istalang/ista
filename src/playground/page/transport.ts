/**
 * A page's way to its session, the one seam a page's code is written against: the same page runs
 * over a session in its own process (session-transport.ts), over `ista dev`'s HTTP server and over
 * a worker's messages, each of the two a shell's own.
 */

import type { Answered, CommandKind, CommandOf } from '../protocol/page-commands.ts';
import type { Hello, SessionEvent } from '../protocol/page-events.ts';

/**
 * How a page reaches a session: a command sent and its answer, and the events from after the id
 * `after` on (all the session holds without one), the stream's hello first.
 *
 * A transport that can lose its session (a server's, never a session in the page's own process
 * or worker) calls `lost` each time it does, and goes on trying by itself; the next hello says
 * the session is back. `retry` tries now instead of when the transport would.
 */
export interface Transport {
  readonly send: <Kind extends CommandKind>(command: CommandOf<Kind>) => Promise<Answered<Kind>>;
  readonly events: (
    after: string | undefined,
    heard: (event: Hello | SessionEvent) => void,
    lost?: () => void,
  ) => void;
  readonly retry: () => void;
  readonly close: () => void;
}
