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
 * A change is applied as the client sends it, a range's new text or the whole text
 * (document-changes.ts): Monaco's client sends ranges whatever a server announces, so one way of
 * taking both serves every client, and the server announces the cheaper.
 */

import {
  type Connection,
  type InitializeParams,
  type ServerCapabilities,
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

/**
 * Serves the language over `connection`, for the projects `projectsOf` makes of what the client
 * opens.
 */
export function serveLanguage(
  connection: Connection,
  projectsOf: (params: InitializeParams) => ServedProjects,
): void {
  connection.onInitialize((params) => {
    const projects = projectsOf(params);
    syncDocuments(connection, projects);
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
}

/**
 * Keeps each project's texts as the client's, publishing a project's diagnostics after every
 * change to one of its documents, until shutdown.
 */
function syncDocuments(connection: Connection, projects: ServedProjects): void {
  const publishers = new WeakMap<ServedProject, ReturnType<typeof diagnosticsPublisher>>();
  const publisherOf = (project: ServedProject) =>
    memo(publishers, project, () => diagnosticsPublisher(connection, project));
  const write = (uri: string, text: string) => {
    const project = projects.of(uri);
    project.workspace.write(project.documents.moduleOf(uri), text);
    publisherOf(project).schedule();
  };
  connection.onDidOpenTextDocument(({ textDocument }) => {
    write(textDocument.uri, textDocument.text);
  });
  connection.onDidChangeTextDocument(({ textDocument, contentChanges }) => {
    const { workspace, documents } = projects.of(textDocument.uri);
    const before = workspace.openTexts.get(documents.moduleOf(textDocument.uri));
    write(textDocument.uri, changedText(before ?? '', contentChanges));
  });
  connection.onDidCloseTextDocument(({ textDocument }) => {
    const project = projects.of(textDocument.uri);
    const module = project.documents.moduleOf(textDocument.uri);
    project.workspace.close(module);
    publisherOf(project).clear(module);
    publisherOf(project).schedule();
  });
  connection.onShutdown(() => {
    for (const project of projects.all()) {
      publisherOf(project).stop();
    }
  });
}
