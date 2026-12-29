/**
 * A host module on disk, as `ista run` addresses one (program-hosts.ts): a file's path, which every
 * runner loads by the address it gives (runtime/host/boundary/host-modules.ts).
 */

import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Why no host module is at `path`, a file that isn't there; undefined for one that is. */
export function missingHostFile(path: string): string | undefined {
  return existsSync(path) ? undefined : `no such file: ${path}`;
}

/** Where the host module in the file at `path` is imported from. */
export function hostModuleUrl(path: string): string {
  return pathToFileURL(path).href;
}
