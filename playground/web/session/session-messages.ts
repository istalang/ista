/**
 * What a page and its session's worker say to each other (docs/work/playground/design.md §3): the
 * page's commands and the session's events, as every transport carries them, and the one message
 * that opens the worker. The language server speaks on a port of its own, handed over as the
 * worker opens, so the two protocols never share a channel.
 *
 * - **Events are asked per stream,** numbered by the page, so a view that lets go of its stream
 *   stops only its own.
 * - **A command carries no session:** a worker holds one session for its life, and a page that
 *   reloads makes a new worker, so the worker names its own.
 * - Types alone.
 */

import type {
  Answered,
  CommandOf,
  Hello,
  HostAddress,
  SessionEvent,
} from '@istalang/ista/playground';

/** What a build of an example is made with, besides the program's text, which is the editor's. */
export interface ExampleBuilt {
  /** Its host modules, the program's own and those of the packages it links. */
  readonly hosts: readonly HostAddress[];
  /** The other files of its project, by path from the project's root (examples/examples.ts). */
  readonly files: Readonly<Record<string, string>>;
}

/** What opens a session's worker. */
export interface SessionOpening {
  readonly kind: 'open';
  /** The port the language server serves the editor on. */
  readonly language: MessagePort;
  /** What each example's builds are made with, by the example's id. */
  readonly examples: Readonly<Record<string, ExampleBuilt>>;
  /** The example the page opens with. */
  readonly example: string;
}

/** What a page asks of its session, once its worker is opened. */
export type AskedOfSession =
  | { readonly kind: 'command'; readonly id: number; readonly command: CommandOf }
  | { readonly kind: 'events'; readonly stream: number; readonly after: string | undefined }
  | { readonly kind: 'close'; readonly stream: number };

/** What a page says to its session's worker. */
export type ToSession = SessionOpening | AskedOfSession;

/** What a session's worker says to its page. */
export type FromSession =
  | { readonly kind: 'answer'; readonly id: number; readonly answer: Answered }
  | { readonly kind: 'event'; readonly stream: number; readonly event: Hello | SessionEvent };
