/**
 * Where `ista dev`'s server answers, and what crosses at each address: the one home of both, read
 * by the server (cli/commands/dev/) and by the page it serves, which the package can't import.
 *
 * - **Every address is relative to the page's own,** so the page works below whatever path its
 *   server chose: the token is first in that path (docs/work/playground/design.md §8).
 * - **A panel is named by its stand-in and its own id,** each written as one URL segment: two
 *   stand-ins may list a panel of one id, and the key is the panel's address too.
 * - **Events are lines of JSON,** each a `Hello` or a `SessionEvent`, which carries its id. Not
 *   the browser's event stream: the page reads by `fetch`, as Node does, so one transport is both
 *   the page's and the tests' (http-transport.ts), and a line needs no second format.
 */

import type { CommandKind, CommandOf } from '../protocol/page-commands.ts';
import type { Hello, SessionEvent } from '../protocol/page-events.ts';
import { pageFiles } from './page-outputs.ts';

/** The key of the panel `panel` of the stand-in `standIn`: what a `panel` event and a loader name. */
export const panelKey = (standIn: string, panel: string): string =>
  `${encodeURIComponent(standIn)}/${encodeURIComponent(panel)}`;

const panels = 'panels/';
const module = '.js';

/** The server's addresses, each relative to the page's. */
export const localAddresses = {
  /** The events, read as a stream; `after` an event's id, for what follows it. */
  events: (after: string | undefined): string =>
    after === undefined ? 'events' : `events?after=${encodeURIComponent(after)}`,
  /** Where a command is posted, as `Sent`. */
  commands: 'commands',
  /** The one stylesheet of the page and every panel bundled so far, as of the load `attempt`. */
  stylesheet: (attempt: number): string => `${pageFiles.stylesheet}?attempt=${attempt}`,
  /** The module of the panel keyed `key`, as of the load `attempt`. */
  panel: (key: string, attempt: number): string => `${panels}${key}${module}?attempt=${attempt}`,
} as const;

/** The key of the panel whose module is at `path`, a path below the page's; none for another's. */
export function panelOfPath(path: string): string | undefined {
  return path.startsWith(panels) && path.endsWith(module)
    ? path.slice(panels.length, -module.length)
    : undefined;
}

/** A command as it is posted: with the session it is for. */
export interface Sent<Kind extends CommandKind = CommandKind> {
  readonly session: string;
  readonly command: CommandOf<Kind>;
}

/** The status a command for another session is answered with, its answer in the body all the same. */
export const wrongSessionStatus = 409;

/** `event` as a line of the events' stream. */
export const eventLine = (event: Hello | SessionEvent): string => `${JSON.stringify(event)}\n`;

/**
 * The events in `text`, what was read of the stream so far, and what is left of it: the start
 * of a line not yet whole.
 */
export function eventsRead(text: string): {
  readonly events: readonly (Hello | SessionEvent)[];
  readonly rest: string;
} {
  const lines = text.split('\n');
  const rest = lines.pop() ?? '';
  return { events: lines.map((line) => JSON.parse(line) as Hello | SessionEvent), rest };
}
