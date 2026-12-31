/**
 * Monaco's own language client on the page's language server, with what it gets wrong put right
 * between the two: plain `monaco-editor`, no
 * bridge library, speaking to the server as VS Code does, so every editor feature is the
 * server's own provider.
 *
 * - **A document no model holds** makes the client throw on a location in it: before a reply
 *   naming one reaches it, its text is asked (a std module's of the server, `ista/source`; a
 *   library's file's of the page, held or read, `textAt`) and a model made of it, which the page then opens
 *   read only.
 * - **The client lower-cases a document's address** as it syncs one, and in no request, so a file
 *   with a capital in its name would be two documents to the server: it is told the address the
 *   document has.
 * - **What was synced is counted** (`changes`), as a build of a page's own texts waits for the
 *   server to have as many (../../web/session/changes-synced.ts).
 * - Not mended: a hover's "Go to" links run a command, which the client shows as plain text.
 */

import { isStdDocument, stdSourceMethod } from '@istalang/ista/language-client';
import { Pending } from '@istalang/ista/playground';
import { editor, lsp, Uri } from 'monaco-editor';
import { languageId } from './language-id.ts';

/** What Monaco's client speaks to its server over. */
export type ClientTransport = ConstructorParameters<typeof lsp.MonacoLspClient>[0];
type Message = Parameters<ClientTransport['send']>[0];

/** The text of the document at an address of no std module's, where the page has or reads one. */
type TextAt = (address: string) => Promise<string | undefined>;

/** The addresses of the documents a reply's locations name that no model holds. */
function unheldIn(result: unknown): readonly string[] {
  const locations = Array.isArray(result) ? result : [result];
  const named = locations.flatMap((each: unknown) => {
    const { uri, targetUri } = (each ?? {}) as { uri?: unknown; targetUri?: unknown };
    return [uri, targetUri].filter((address) => typeof address === 'string');
  });
  return [...new Set(named)].filter((uri) => editor.getModel(Uri.parse(uri)) === null);
}

/**
 * `inner`, each document a reply names given a model before the client reads the reply: a std
 * module's text the server's, any other's `textAt`'s.
 */
function withDocuments(inner: ClientTransport, textAt: TextAt): ClientTransport {
  const asked = new Pending<string, unknown>();
  let sent = 0;
  const sourceOf = (uri: string) => {
    sent += 1;
    const id = `ista-page-${sent}`;
    return asked.answerTo(id, () =>
      inner.send({ jsonrpc: '2.0', id, method: stdSourceMethod, params: { uri } }),
    );
  };
  const modelled = async (uri: string) => {
    const address = Uri.parse(uri);
    const text = await (isStdDocument(uri) ? sourceOf(uri) : textAt(uri));
    if (typeof text === 'string' && editor.getModel(address) === null) {
      editor.createModel(text, languageId, address);
    }
  };
  return {
    get state() {
      return inner.state;
    },
    toString: () => inner.toString(),
    send: (message) => inner.send(message),
    setListener: (listener) => {
      inner.setListener(
        listener &&
          ((message: Message) => {
            if (typeof message.id === 'string' && asked.has(message.id)) {
              asked.settle(message.id, message.result);
              return;
            }
            const unheld = unheldIn(message.result);
            if (unheld.length === 0) {
              listener(message);
              return;
            }
            Promise.all(unheld.map(modelled)).then(
              () => listener(message),
              () => listener(message),
            );
          }),
      );
    },
  };
}

const syncs: ReadonlySet<string> = new Set([
  'textDocument/didOpen',
  'textDocument/didChange',
  'textDocument/didClose',
]);

/** `inner`, each document synced under the address it has, and told of (`synced`) as it is. */
function withSyncs(inner: ClientTransport, synced: () => void): ClientTransport {
  /** The address of each document open, by the one the client syncs it by. */
  const addresses = new Map<string, string>();
  const addressOf = (uri: string): string => {
    const held = editor.getModels().map((model) => model.uri.toString(true));
    // A document closed has no model any more.
    const address = held.find((each) => each.toLowerCase() === uri) ?? addresses.get(uri) ?? uri;
    addresses.set(uri, address);
    return address;
  };
  return {
    get state() {
      return inner.state;
    },
    toString: () => inner.toString(),
    setListener: (listener) => inner.setListener(listener),
    send: (message) => {
      if (!('method' in message && 'params' in message && syncs.has(String(message.method)))) {
        return inner.send(message);
      }
      const { textDocument, ...params } = message.params as { textDocument: { uri: string } };
      const sent = inner.send({
        ...message,
        params: { ...params, textDocument: { ...textDocument, uri: addressOf(textDocument.uri) } },
      } as Message);
      synced();
      return sent;
    },
  };
}

/**
 * The clients started, each for its page's life: one registers the editor's features as it is
 * made, and has no end of its own to call.
 */
const started: lsp.MonacoLspClient[] = [];

/** Monaco's language client, as the page asks a build of what it synced. */
export interface LanguageClient {
  /** How many changes of documents were sent, once those there were as it started are. */
  readonly changes: () => Promise<number>;
}

/**
 * A transport to the server behind `port`. The client's transport reads and writes a worker's
 * messages, which a port's are too; its type names `Worker`, of which it uses `postMessage` and
 * the message listeners alone.
 */
export function portTransport(port: MessagePort): ClientTransport {
  port.start();
  return lsp.createTransportToWorker(port as unknown as Worker);
}

/** Starts Monaco's language client on the server `transport` leads to. */
export function languageClient(transport: ClientTransport, textAt: TextAt): LanguageClient {
  let count = 0;
  let begun: () => void = () => undefined;
  const isStarted = new Promise<void>((resolve) => {
    begun = resolve;
  });
  const synced = () => {
    count += 1;
    // It opens every document there is in one go: whoever waits reads the count after them all.
    begun();
  };
  started.push(new lsp.MonacoLspClient(withDocuments(withSyncs(transport, synced), textAt)));
  return { changes: () => isStarted.then(() => count) };
}
