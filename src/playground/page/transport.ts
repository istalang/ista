/**
 * A page's way to its session, the one seam a page's code is written against: the same page runs
 * over a session in its own process (session-transport.ts), over `ista dev`'s HTTP server and over
 * a worker's messages, each of the two a shell's own.
 */

import type { Answered, CommandKind, Commands } from '../protocol/page-commands.ts';
import type { Hello, SessionEvent } from '../protocol/page-events.ts';

/**
 * How a page reaches a session: a command sent and its answer, and the events from after the id
 * `after` on (all the session holds without one), the stream's hello first.
 */
export interface Transport {
  readonly send: <Kind extends CommandKind>(
    command: { readonly kind: Kind } & Commands[Kind]['command'],
  ) => Promise<Answered<Kind>>;
  readonly events: (
    after: string | undefined,
    heard: (event: Hello | SessionEvent) => void,
  ) => void;
  readonly close: () => void;
}
