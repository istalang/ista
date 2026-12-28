/**
 * A host module on disk, as `ista run` loads one (program-hosts.ts): a file's path, loaded and read
 * as every runner reads a host module (runtime/host/boundary/host-modules.ts).
 */

import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  importedHostModule,
  type LoadedHostModule,
} from '../../runtime/host/boundary/host-modules.ts';

/**
 * Loads the host module at `path`.
 *
 * A host module may keep what it served in its top-level state, so a process running programs
 * again names each `instance` it loads: a URL of its own is a module of its own, whatever other
 * loads are in flight. Resetting a module registry instead is global: two loads overlapping share
 * one module.
 */
export function loadHostModule(path: string, instance?: string): Promise<LoadedHostModule> {
  if (!existsSync(path)) {
    return Promise.resolve({ kind: 'unfit', problem: `no such file: ${path}` });
  }
  const url = pathToFileURL(path);
  if (instance !== undefined) {
    url.searchParams.set('instance', instance);
  }
  return importedHostModule(url.href, path);
}
