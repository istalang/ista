/**
 * Monaco's own language client on the page's language server, with what it gets wrong put right
 * between the two (research/spike-3-monaco-language-server.md §3): plain `monaco-editor`, no
 * bridge library, speaking to the server as VS Code does, so every editor feature is the
 * server's own provider.
 *
 * - **A std module has no model,** and the client throws on a location in a document none holds:
 *   before a reply naming a `std:` document reaches it, that document's text is asked of the
 *   server (`ista/source`) and a model made of it, which the editor then opens read only.
 * - The client lower-cases a document's address as it syncs one; the page's one document is
 *   written in lower case, so nothing is mended there (session/workspace-document.ts).
 * - Not mended: a hover's "Go to" links run a command, which the client shows as plain text.
 */

import { isStdDocument, stdSourceMethod } from '@istalang/ista/language-client';
import { editor, lsp, Uri } from 'monaco-editor';
import { languageId } from './language-id.ts';

type ClientTransport = ConstructorParameters<typeof lsp.MonacoLspClient>[0];
type Message = Parameters<ClientTransport['send']>[0];

/** The addresses of std documents a reply's locations name. */
function stdDocumentsIn(result: unknown): readonly string[] {
  const locations = Array.isArray(result) ? result : [result];
  const named = locations.flatMap((each: unknown) => {
    const { uri, targetUri } = (each ?? {}) as { uri?: unknown; targetUri?: unknown };
    return [uri, targetUri].filter((address) => typeof address === 'string');
  });
  return [...new Set(named)].filter(isStdDocument);
}

/** `inner`, each std document a reply names given a model before the client reads the reply. */
function withStdDocuments(inner: ClientTransport): ClientTransport {
  const asked = new Map<string, (text: unknown) => void>();
  let sent = 0;
  const sourceOf = (uri: string) =>
    new Promise<unknown>((resolve) => {
      sent += 1;
      const id = `ista-page-${sent}`;
      asked.set(id, resolve);
      inner.send({ jsonrpc: '2.0', id, method: stdSourceMethod, params: { uri } });
    });
  const modelled = async (uri: string) => {
    const address = Uri.parse(uri);
    if (editor.getModel(address) === null) {
      const text = await sourceOf(uri);
      if (typeof text === 'string' && editor.getModel(address) === null) {
        editor.createModel(text, languageId, address);
      }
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
            const own = typeof message.id === 'string' ? asked.get(message.id) : undefined;
            if (own !== undefined) {
              asked.delete(message.id as string);
              own(message.result);
              return;
            }
            const std = stdDocumentsIn(message.result);
            if (std.length === 0) {
              listener(message);
              return;
            }
            Promise.all(std.map(modelled)).then(
              () => listener(message),
              () => listener(message),
            );
          }),
      );
    },
  };
}

/**
 * The clients started, each for its page's life: one registers the editor's features as it is
 * made, and has no end of its own to call.
 */
const started: lsp.MonacoLspClient[] = [];

/** Starts Monaco's language client on the server behind `port`. */
export function languageClient(port: MessagePort): void {
  port.start();
  // The client's transport reads and writes a worker's messages, which a port's are too; its
  // type names `Worker`, of which it uses `postMessage` and the message listeners alone.
  const transport = lsp.createTransportToWorker(port as unknown as Worker);
  started.push(new lsp.MonacoLspClient(withStdDocuments(transport)));
}
