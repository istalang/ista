/**
 * The toolchain a project installed for itself, which runs in place of the one started: `ista`
 * from the PATH, in a folder under a `node_modules` holding this package, hands the command line
 * to that copy, so a project is checked, built and run by the version it depends on whichever
 * `ista` is typed, as npm's own `npx ista` would there, and as the editor's server is picked
 * (editor/vscode-client/server-command.ts).
 *
 * - The nearest install above the working directory is the project's, as Node resolves a package;
 *   none further up is looked for once one is found.
 * - An install that is the running toolchain, compared as the system resolves both, runs on: the
 *   copy started is the project's own, so nothing is handed twice.
 */

import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { toolchainFile } from '../project/toolchain/toolchain-files.ts';

/** What this module reads of an npm manifest of the toolchain. */
interface ToolchainManifest {
  readonly name: string;
  readonly bin: { readonly ista: string };
}

const manifestIn = (folder: string): ToolchainManifest =>
  JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));

/**
 * The module of the `ista` installed for the project at `directory`, to run in place of this
 * toolchain; none where the project installed none, or this one is it.
 */
export function localToolchain(directory: string): string | undefined {
  const own = toolchainFile('.');
  const installed = installedAbove(directory, manifestIn(own).name);
  if (installed === undefined || realpathSync(installed) === realpathSync(own)) {
    return;
  }
  return join(installed, manifestIn(installed).bin.ista);
}

/** The folder of the package `name` in the nearest `node_modules` at or above `directory`. */
function installedAbove(directory: string, name: string): string | undefined {
  const installed = join(directory, 'node_modules', name);
  if (existsSync(join(installed, 'package.json'))) {
    return installed;
  }
  const parent = dirname(directory);
  return parent === directory ? undefined : installedAbove(parent, name);
}
