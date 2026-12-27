/**
 * How the extension starts the language server: `ista lsp --stdio`, run in the workspace's first
 * folder, because the server serves the project of the directory it starts in.
 *
 * The executable is the `ista.server.path` setting when one is set. Otherwise it is the project's
 * own toolchain, so a project is checked by the version it depends on: the nearest
 * `node_modules/.bin/ista` above the open Ista file, then above the folder, as npm finds a
 * package's commands, so one installed in a package of a monorepo, or in a folder around the
 * workspace, is found. Failing that it is `ista` from the PATH, looked up here rather than by the
 * spawn, so the extension can say that Ista isn't installed instead of reporting a failed start. A
 * relative setting is spawned from the folder, so it names a path inside it.
 *
 * On Windows the toolchain's executable is a `.cmd` script, which Node starts only through a shell,
 * so there the command runs through one, quoted, since a path may hold spaces.
 *
 * Nothing here imports `vscode`, so a test can start what this returns without an editor.
 */

import { existsSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import process from 'node:process';
import type { Executable } from 'vscode-languageclient/node';

/** What a workspace says of the server to start. */
export interface ServerPlace {
  /** The `ista.server.path` setting; empty when unset. */
  readonly setting: string;
  /** The workspace's first folder. */
  readonly folder: string | undefined;
  /** An open Ista file. */
  readonly file: string | undefined;
}

/** The machine the server starts on. */
interface Machine {
  readonly platform: NodeJS.Platform;
  /** The PATH. */
  readonly path: string;
}

const thisMachine = (): Machine => ({
  platform: process.platform,
  path: process.env.PATH ?? '',
});

/** The `ista lsp` process for a workspace; undefined where no `ista` is installed. */
export function serverExecutable(
  { setting, folder, file }: ServerPlace,
  { platform, path }: Machine = thisMachine(),
): Executable | undefined {
  const name = platform === 'win32' ? 'ista.cmd' : 'ista';
  const command =
    setting === ''
      ? [
          ...(file === undefined ? [] : installedAbove(dirname(file))),
          ...(folder === undefined ? [] : installedAbove(folder)),
          ...path.split(delimiter).filter((directory) => directory !== ''),
        ]
          .map((directory) => join(directory, name))
          .find((candidate) => existsSync(candidate))
      : setting;
  if (command === undefined) {
    return;
  }
  const cwd = folder === undefined ? {} : { cwd: folder };
  return platform === 'win32'
    ? { command: `"${command}"`, args: ['lsp', '--stdio'], options: { ...cwd, shell: true } }
    : { command, args: ['lsp', '--stdio'], options: cwd };
}

/** Where npm puts the commands of the packages `directory` can use, nearest first. */
function installedAbove(directory: string): readonly string[] {
  const parent = dirname(directory);
  return [
    join(directory, 'node_modules', '.bin'),
    ...(parent === directory ? [] : installedAbove(parent)),
  ];
}
