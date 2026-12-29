/**
 * A host module on disk, as `ista run` loads one (program-hosts.ts): a file's path, addressed,
 * loaded and read as every runner reads a host module (runtime/host/boundary/host-modules.ts).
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
  const missing = missingHostFile(path);
  if (missing !== undefined) {
    return Promise.resolve({ kind: 'unfit', problem: missing });
  }
  const url = new URL(hostModuleUrl(path));
  if (instance !== undefined) {
    url.searchParams.set('instance', instance);
  }
  return importedHostModule(url.href, path);
}

/** Why no host module is at `path`, a file that isn't there; undefined for one that is. */
export function missingHostFile(path: string): string | undefined {
  return existsSync(path) ? undefined : `no such file: ${path}`;
}

/** Where the host module in the file at `path` is imported from. */
export function hostModuleUrl(path: string): string {
  return pathToFileURL(path).href;
}
