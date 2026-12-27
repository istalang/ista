/**
 * The process the extension starts for a workspace. The last test starts the one the setting names
 * when it is the toolchain just built, so the client's way of starting a server is held to a real
 * one.
 */

import { spawn } from 'node:child_process';
import { delimiter, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ExitNotification, InitializeRequest, ShutdownRequest } from 'vscode-languageserver/node';
import { builtCli } from '../../../test/built-modules.test-kit.ts';
import { tempProject } from '../../../test/project.test-kit.ts';
import { clientOf, initializeParams } from '../../cli/commands/lsp.test-kit.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import { serverExecutable } from './server-command.ts';

describe('the language server the extension starts', () => {
  const nowhere = { setting: '', folder: undefined, file: undefined };
  /** A machine of `platform` whose PATH is `path`. */
  const on = (platform: NodeJS.Platform, path = '') => ({ platform, path });

  it('is `ista lsp --stdio` from the setting, run in the workspace folder', () => {
    const root = tempProject({});
    expect(
      serverExecutable({ ...nowhere, setting: '/opt/ista/bin/ista', folder: root }, on('linux')),
    ).toEqual({
      command: '/opt/ista/bin/ista',
      args: ['lsp', '--stdio'],
      options: { cwd: root },
    });
  });

  it("is the workspace's own ista when the setting is empty, or one installed around it", () => {
    const root = tempProject({ 'node_modules/.bin/ista': '', 'packages/app/package.ista': '' });
    const installed = join(root, 'node_modules', '.bin', 'ista');
    for (const folder of [root, join(root, 'packages/app')]) {
      expect(serverExecutable({ ...nowhere, folder }, on('linux'))?.command).toBe(installed);
    }
  });

  it("is the open file's package's own before the workspace folder's", () => {
    const root = tempProject({
      'node_modules/.bin/ista': '',
      'packages/app/node_modules/.bin/ista': '',
      'packages/app/src/main.ista': '',
    });
    const file = join(root, 'packages/app/src/main.ista');
    expect(serverExecutable({ setting: '', folder: root, file }, on('linux'))).toEqual({
      command: join(root, 'packages/app/node_modules/.bin/ista'),
      args: ['lsp', '--stdio'],
      options: { cwd: root },
    });
  });

  it('is ista from the PATH when the workspace has none, or there is no workspace', () => {
    const bin = tempProject({ ista: '' });
    const machine = on('linux', ['/nowhere', bin].join(delimiter));
    const command = join(bin, 'ista');
    expect(serverExecutable({ ...nowhere, folder: tempProject({}) }, machine)?.command).toBe(
      command,
    );
    expect(serverExecutable(nowhere, machine)).toEqual({
      command,
      args: ['lsp', '--stdio'],
      options: {},
    });
  });

  it('is none where no ista is installed', () => {
    const folder = tempProject({});
    expect(serverExecutable({ ...nowhere, folder }, on('linux', '/nowhere'))).toBeUndefined();
  });

  it("is on Windows the workspace's ista.cmd, or the setting's, quoted and run through a shell", () => {
    const root = tempProject({ 'node_modules/.bin/ista.cmd': '' });
    expect(serverExecutable({ ...nowhere, folder: root }, on('win32'))).toEqual({
      command: `"${join(root, 'node_modules', '.bin', 'ista.cmd')}"`,
      args: ['lsp', '--stdio'],
      options: { cwd: root, shell: true },
    });
    const setting = 'C:\\Program Files\\ista\\ista.cmd';
    expect(serverExecutable({ ...nowhere, setting }, on('win32'))).toEqual({
      command: '"C:\\Program Files\\ista\\ista.cmd"',
      args: ['lsp', '--stdio'],
      options: { shell: true },
    });
  });

  it('starts a server that answers and ends as the protocol says', async () => {
    const place = { ...nowhere, setting: builtCli(), folder: tempProject({}) };
    const { command, args = [], options } = serverExecutable(place) ?? unreachable('It is set.');
    const { client, exited } = clientOf(spawn(command, args, options));
    const { capabilities } = await client.sendRequest(InitializeRequest.type, initializeParams);
    expect(capabilities.documentSymbolProvider).toBe(true);
    await client.sendRequest(ShutdownRequest.type);
    await client.sendNotification(ExitNotification.type);
    expect(await exited).toBe(0);
  });
});
