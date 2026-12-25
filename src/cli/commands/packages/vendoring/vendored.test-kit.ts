/**
 * What the package manager's tests read of a project it wrote: its lockfile's text and the folders
 * under `vendor/`. They read the disk themselves, never through the code under test.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const licenseFile = 'LICENSE';

const hashSuffix = /-[0-9a-f]{8}$/u;

export const lockOf = (root: string) => readFileSync(join(root, 'package-lock.ista'), 'utf8');

/** The package folders under `root`'s vendor/, relative to it, as `host/owner/name@version-hash8`. */
export function vendored(root: string): readonly string[] {
  const vendor = join(root, 'vendor');
  if (!existsSync(vendor)) {
    return [];
  }
  return readdirSync(vendor, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.includes('@'))
    .map((entry) => join(entry.parentPath, entry.name).slice(vendor.length + 1))
    .sort();
}

/** `vendored`, each folder without its hash: what a test knows before the hash is made. */
export const vendoredVersions = (root: string) =>
  vendored(root).map((folder) => folder.replace(hashSuffix, ''));
