/**
 * The language server: its projects, their open documents, and every feature over them.
 *
 * The connection is the app's to make (`ista lsp` makes it over standard input and output; tests
 * over streams in memory; a page over a worker's port), and so are the projects, with the files
 * and the side runner they stand on, so this module knows no transport and no disk, and imports no
 * Node built-in: the protocol library's neutral entry serves every one of them. Each package is a
 * project of its own (served-projects.ts): a document belongs to the nearest manifest above its
 * file, else to the package the app opened.
 *
 * A file changed outside the editor is found at a pass of diagnostics, which asks whether what
 * the program read still stands (language-service/workspace.ts `refresh`); a request between two
 * passes reads the program the last one left. A pass follows every edit, and a client's watch of
 * the files (`workspace/didChangeWatchedFiles`) asks for one, what it says changed not read. The
 * watch is each client's to give (the VS Code extension's, of the workspace folder's sources):
 * with none, or for a library linked from outside that folder, the change shows at the next edit.
 *
 * A change is applied as the client sends it, a range's new text or the whole text
 * (document-changes.ts): Monaco's client sends ranges whatever a server announces, so one way of
 * taking both serves every client, and the server announces the cheaper.
 */

import {
  type Connection,
  type InitializeParams,
  type ServerCapabilities,
  type TextDocumentIdentifier,
  TextDocumentSyncKind,
} from 'vscode-languageserver';
import { memo } from '../../foundation/structures/memo/index.ts';
import { diagnosticsPublisher } from './diagnostics.ts';
import { changedText } from './document-changes.ts';
import type { ServedProject } from './locations.ts';
import { completion } from './providers/completion.ts';
import { formatting } from './providers/edits/formatting.ts';
import { quickFixes } from './providers/edits/quick-fixes.ts';
import { hover } from './providers/hover.ts';
import { inlayHints } from './providers/inlay-hints.ts';
import { definition } from './providers/navigation/definition.ts';
import { references } from './providers/navigation/references.ts';
import { rename } from './providers/navigation/rename.ts';
import { documentSymbols } from './providers/outline/document-symbols.ts';
import { foldingRanges } from './providers/outline/folding-ranges.ts';
import type { Provider } from './providers/provider.ts';
import { semanticTokens } from './providers/semantic-tokens.ts';
import { signatureHelp } from './providers/signature-help.ts';
import { stdSource } from './providers/std-source.ts';
import type { ServedProjects } from './served-projects.ts';

const providers: readonly Provider[] = [
  documentSymbols,
  foldingRanges,
  semanticTokens,
  formatting,
  quickFixes,
  stdSource,
  definition,
  references,
  rename,
  hover,
  inlayHints,
  signatureHelp,
  completion,
];

/** What an app holding the projects hears of the documents its server syncs. */
export interface DocumentsHeard {
  /**
   * The workspaces hold one change more of the client's: a document opened, edited or closed.
   * Told of each notification of one, in the order they come, so an app asked on a channel of its
   * own for something of the texts as they stand (a build) waits until as many came as the client
   * had sent, as nothing else orders the two channels. A version of a document is no such mark: a
   * file deleted and made again begins its versions anew.
   */
  readonly synced: () => void;
}

/**
 * Serves the language over `connection`, for the projects `projectsOf` makes of what the client
 * opens, telling `heard` of each document written. What it returns lets go of what the server
 * holds beside the connection (a pass of diagnostics not run yet), for whoever ends a connection
 * the client did not shut down: a pass run after it would write to a connection that is gone.
 */
export function serveLanguage(
  connection: Connection,
  projectsOf: (params: InitializeParams) => ServedProjects,
  heard?: DocumentsHeard,
): () => void {
  let stop: () => void = () => undefined;
  connection.onInitialize((params) => {
    const projects = projectsOf(params);
    stop = syncDocuments(connection, projects, heard);
    for (const provider of providers) {
      provider.register(connection, projects, params.capabilities);
    }
    const capabilities: ServerCapabilities = Object.assign(
      { textDocumentSync: TextDocumentSyncKind.Incremental },
      ...providers.map((provider) => provider.capabilities),
    );
    return { capabilities, serverInfo: { name: 'ista' } };
  });
  connection.listen();
  return () => stop();
}

/**
 * Keeps each project's texts as the client's, publishing a project's diagnostics after every
 * change to one of its documents, and every project's when the client's files changed, until
 * shutdown, or until what it returns is called.
 */
function syncDocuments(
  connection: Connection,
  projects: ServedProjects,
  heard: DocumentsHeard | undefined,
): () => void {
  const publishers = new WeakMap<ServedProject, ReturnType<typeof diagnosticsPublisher>>();
  const publisherOf = (project: ServedProject) =>
    memo(publishers, project, () => diagnosticsPublisher(connection, project));
  const write = ({ uri }: TextDocumentIdentifier, text: string) => {
    const project = projects.of(uri);
    project.workspace.write(project.documents.moduleOf(uri), text);
    publisherOf(project).schedule();
  };
  connection.onDidOpenTextDocument(({ textDocument }) => {
    projects.opened(textDocument.uri);
    write(textDocument, textDocument.text);
    heard?.synced();
  });
  connection.onDidChangeTextDocument(({ textDocument, contentChanges }) => {
    const { workspace, documents } = projects.of(textDocument.uri);
    const before = workspace.openTexts.get(documents.moduleOf(textDocument.uri));
    // A change is of an open document (LSP): one of a document never opened has no text its
    // ranges are of, and is dropped, never applied to an empty one.
    if (before !== undefined) {
      write(textDocument, changedText(before, contentChanges));
    }
    heard?.synced();
  });
  connection.onDidCloseTextDocument(({ textDocument }) => {
    const project = projects.of(textDocument.uri);
    const module = project.documents.moduleOf(textDocument.uri);
    project.workspace.close(module);
    publisherOf(project).clear(module);
    projects.closed(textDocument.uri);
    publisherOf(project).schedule();
    heard?.synced();
  });
  connection.onDidChangeWatchedFiles(() => {
    for (const project of projects.all()) {
      publisherOf(project).schedule();
    }
  });
  const stop = () => {
    for (const project of projects.all()) {
      publisherOf(project).stop();
    }
  };
  connection.onShutdown(stop);
  return stop;
}
