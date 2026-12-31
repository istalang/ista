/**
 * The extension's entry. Highlighting is declarative (package.json); this starts the client of
 * `ista lsp` (server-command.ts) for Ista documents on disk, unsaved ones, and std modules.
 *
 * Std modules are compiled into the toolchain, so a definition that leads into one names a `std:`
 * URI that no file holds. A read-only content provider asks the server for its text
 * (`ista/source`); the URI ends in `.ista` (lsp/locations.ts), which marks the document as
 * Ista before VS Code shows any of it, a definition's preview included.
 *
 * A hover's links run `ista.openLocation` (lsp/client-protocol.ts), the one command its Markdown
 * is trusted to run.
 *
 * Starting the server runs the workspace's own `ista`, so in a workspace the user hasn't trusted
 * the server waits for that trust (package.json `untrustedWorkspaces`). A changed `ista.server.path`
 * or the command `ista.restartServer`, for a toolchain just installed or updated, restarts it, one
 * restart after another, so a run of edits leaves one server running. Where no `ista` is installed,
 * a notification says how to install it, rather than the client's of a failed start. Every client
 * writes to one output channel, so restarts keep one log and a failed start or stop leaves nothing
 * behind: the client logs the failure there itself, and shows a failed start in a notification.
 */

import {
  commands,
  type ExtensionContext,
  env,
  type LogOutputChannel,
  Range,
  Uri,
  window,
  workspace,
} from 'vscode';
import { LanguageClient } from 'vscode-languageclient/node';
import { sourceExtension } from '../../foundation/language/names/source-files.ts';
import { stdScheme } from '../../foundation/language/well-known/std-paths.ts';
import {
  type OpenLocationArguments,
  openLocationCommand,
  stdSourceRequest,
} from '../lsp/client-protocol.ts';
import { serverExecutable } from './server-command.ts';

const language = 'ista';
const serverPathSetting = 'ista.server.path';
const restartCommand = 'ista.restartServer';
const installGuide = 'https://istalang.com/start/install/';

/** The running client, which `deactivate` stops; VS Code awaits that stop, not a disposal. */
let client: LanguageClient | undefined;
/** The last restart asked for, which the next one, and `deactivate`, wait on; it never rejects. */
let restarted: Promise<void> = Promise.resolve();

export async function activate(context: ExtensionContext): Promise<void> {
  if (!workspace.isTrusted) {
    context.subscriptions.push(workspace.onDidGrantWorkspaceTrust(() => activate(context)));
    return;
  }
  const log = window.createOutputChannel('Ista', { log: true });
  context.subscriptions.push(
    log,
    workspace.registerTextDocumentContentProvider(stdScheme, {
      provideTextDocumentContent: (uri) =>
        client?.sendRequest(stdSourceRequest, { uri: uri.toString() }),
    }),
    commands.registerCommand(openLocationCommand, openLocation),
    commands.registerCommand(restartCommand, () => restart(log)),
    workspace.onDidChangeConfiguration((event) =>
      event.affectsConfiguration(serverPathSetting) ? restart(log) : undefined,
    ),
  );
  await restart(log);
}

export function deactivate(): Promise<void> {
  return restarted.then(stopClient);
}

/** Stops the client if it runs: one whose server failed to start throws on a stop. */
function stopClient(): Promise<void> | undefined {
  return client?.isRunning() === true ? client.stop() : undefined;
}

/**
 * Stops the running client, if any, then starts one of the server the settings name now, writing
 * to `log`, once the restart before has ended.
 */
function restart(log: LogOutputChannel): Promise<void> {
  const started = async () => {
    // A stop that failed or timed out the client has already logged; the new one replaces it.
    await stopClient()?.catch(() => undefined);
    client = undefined;
    const executable = serverExecutable({
      setting: workspace.getConfiguration().get<string>(serverPathSetting, ''),
      folder: workspace.workspaceFolders?.[0]?.uri.fsPath,
      file: openIstaFile(),
    });
    if (executable === undefined) {
      // Not awaited: the notification stays until it is answered, and restarts wait on this one.
      offerInstall().catch((error: unknown) => log.error(String(error)));
      return;
    }
    client = new LanguageClient(language, 'Ista', executable, {
      documentSelector: [
        { scheme: 'file', language },
        { scheme: 'untitled', language },
        { scheme: stdScheme, language },
      ],
      markdown: { isTrusted: { enabledCommands: [openLocationCommand] } },
      // A file changed outside the editor: the server finds what changed itself, and is only
      // asked to publish its diagnostics again (lsp/server.ts).
      synchronize: { fileEvents: workspace.createFileSystemWatcher(`**/*${sourceExtension}`) },
      outputChannel: log,
    });
    // A failed start the client has already reported too; a later restart replaces it.
    await client.start().catch(() => undefined);
  };
  restarted = restarted.then(started);
  return restarted;
}

/** The Ista file in the active editor, else any open one. */
function openIstaFile(): string | undefined {
  const active = window.activeTextEditor?.document;
  const open =
    active === undefined ? workspace.textDocuments : [active, ...workspace.textDocuments];
  return open.find(({ languageId, uri }) => languageId === language && uri.scheme === 'file')?.uri
    .fsPath;
}

/** Says that no `ista` is installed, and offers what to do about it. */
async function offerInstall(): Promise<void> {
  const guide = 'How to Install';
  const retry = 'Restart Server';
  const chosen = await window.showWarningMessage(
    'Ista is not installed in this project, so you get colors only. Run "npm i -D @istalang/ista", then restart the server.',
    guide,
    retry,
  );
  if (chosen === guide) {
    await env.openExternal(Uri.parse(installGuide));
  } else if (chosen === retry) {
    await commands.executeCommand(restartCommand);
  }
}

async function openLocation(...[uri, line, character]: OpenLocationArguments): Promise<void> {
  const at = new Range(line, character, line, character);
  await window.showTextDocument(Uri.parse(uri), { selection: at });
}
