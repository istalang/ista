/**
 * The language server `ista dev` gives its page's editor (docs/arch/playground.md, Editing): the
 * one `ista lsp` runs (editor/lsp/server.ts), a connection per page, its messages crossing the
 * local server as JSON (playground-server.ts) where an editor's cross a process's pipes.
 *
 * - **A connection has projects of its own,** over the disk and what its page has open. Never the
 *   builds' workspace (project/project-builds.ts): what is built is what the disk holds, and a text
 *   only typed is no part of it. Two pages edit apart, as two editors do.
 * - **It lives as long as its page reads it,** and keeps nothing after: a page that comes back
 *   opens another and says again what it has open (playground/page/local/language-link.ts).
 * - **A page cannot end this process:** the protocol's `exit` ends a server's process, and a
 *   client's `processId` has the server end itself once that process is gone. Neither is taken
 *   from a page.
 * - **The disk's changes are the server's own to tell:** no page watches files, so each
 *   connection is told as a client's watch would tell it, whenever `ista dev`'s watch hears one.
 */

import {
  createConnection,
  type DataCallback,
  Emitter,
  type Event,
  type Message,
  type MessageReader,
  type MessageWriter,
} from 'vscode-languageserver/node';
import type { ServedProjects } from '../../../editor/lsp/served-projects.ts';
import { serveLanguage } from '../../../editor/lsp/server.ts';

/** An event that never comes: a page's connection has no error or end of its own to tell. */
const never = <Told>(): Event<Told> => new Emitter<Told>().event;

/** What a connection reads: the messages given to it, as they are given. */
function givenMessages(): MessageReader & { readonly give: (message: Message) => void } {
  let heard: DataCallback | undefined;
  return {
    onError: never(),
    onClose: never(),
    onPartialMessage: never(),
    listen: (callback) => {
      heard = callback;
      return { dispose: () => undefined };
    },
    dispose: () => {
      heard = undefined;
    },
    give: (message) => heard?.(message),
  };
}

/** What a connection writes: each message told `told`, until it is ended. */
function toldMessages(told: (message: Message) => void): MessageWriter {
  let isEnded = false;
  return {
    onError: never(),
    onClose: never(),
    write: (message) => {
      if (!isEnded) {
        told(message);
      }
      return Promise.resolve();
    },
    end: () => {
      isEnded = true;
    },
    dispose: () => undefined,
  };
}

/** A message as a client sends one, read no further than what tells it apart. */
interface Sent extends Message {
  readonly method?: unknown;
  readonly params?: unknown;
}

const filesChanged: Sent = {
  jsonrpc: '2.0',
  method: 'workspace/didChangeWatchedFiles',
  params: { changes: [] },
};

/**
 * `sent` as a page's connection takes it: none for what would end this process, and an
 * `initialize` naming no process to outlive.
 */
function taken(sent: Sent): Sent | undefined {
  if (sent.method === 'exit') {
    return undefined;
  }
  return sent.method === 'initialize' && typeof sent.params === 'object' && sent.params !== null
    ? { ...sent, params: { ...sent.params, processId: null } }
    : sent;
}

/** The language servers of `ista dev`'s pages. */
export interface LanguageServed {
  /** Opens the connection `id`, `told` each message its server sends; what closes it. */
  readonly open: (id: string, told: (message: unknown) => void) => () => void;
  /** Gives the connection `id` what its client sent, in order; whether there is such a connection. */
  readonly take: (id: string, messages: readonly unknown[]) => boolean;
  /** The disk's files changed: every connection is told. */
  readonly filesChanged: () => void;
  readonly close: () => void;
}

/** The language servers of pages, each over projects of its own, which `projects` makes. */
export function languageServed(projects: () => ServedProjects): LanguageServed {
  const open = new Map<
    string,
    { readonly given: ReturnType<typeof givenMessages>; readonly close: () => void }
  >();
  return {
    open: (id, told) => {
      open.get(id)?.close();
      const given = givenMessages();
      const written = toldMessages(told);
      const connection = createConnection(given, written);
      const stop = serveLanguage(connection, projects);
      const close = () => {
        if (open.get(id)?.given === given) {
          open.delete(id);
        }
        // In this order: nothing is run later for a connection gone, nor told of one let go of.
        stop();
        written.end();
        connection.dispose();
      };
      open.set(id, { given, close });
      return close;
    },
    take: (id, messages) => {
      const connection = open.get(id);
      for (const message of connection === undefined ? [] : messages) {
        const sent = taken(message as Sent);
        if (sent !== undefined) {
          connection?.given.give(sent);
        }
      }
      return connection !== undefined;
    },
    filesChanged: () => {
      for (const { given } of open.values()) {
        given.give(filesChanged);
      }
    },
    close: () => {
      for (const { close } of [...open.values()]) {
        close();
      }
    },
  };
}
