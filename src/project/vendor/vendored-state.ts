/**
 * Whether a lock entry's folder still holds what the lock recorded (proposal 18, Vendoring): the
 * one judgement `ista vendor` and `ista verify` share. It hashes the bytes a folder holds on disk
 * (package-files.ts), so it is Node's and apart from vendored.ts, which the loader reads through
 * the files seam and a browser bundles.
 */

import { existsSync } from 'node:fs';
import { contentHash, packageFolderOf } from '../../packages/hash.ts';
import type { Locked } from '../../packages/lock.ts';
import { packageFilesIn } from './package-files.ts';
import { folderPathOf } from './vendored.ts';

/**
 * The hash of the vendored files at `folder`, relative to `root`; undefined when it is missing, or
 * holds a symbolic link, which no hash a lock records can be of.
 */
export function vendoredHash(root: string, folder: string): string | undefined {
  const walked = isVendored(root, folder) ? packageFilesIn(folderPathOf(root, folder)) : undefined;
  return walked?.kind === 'vendored' ? contentHash(walked.value) : undefined;
}

/** Whether `folder`, relative to `root`, is there. */
function isVendored(root: string, folder: string): boolean {
  return existsSync(folderPathOf(root, folder));
}

/** How a lock entry's folder stands against the entry: the one judgement the loader and `verify` share. */
export type VendoredState =
  | { readonly kind: 'missing' | 'differs' | 'intact' }
  | { readonly kind: 'linked'; readonly link: string };

/**
 * How `locked`'s folder stands: missing, holding a symbolic link, holding files that don't hash to
 * the entry, or intact. A root's own `Path` folder is intact when it is there: the lock records no
 * hash of it.
 */
export function vendoredStateOf(root: string, locked: Locked): VendoredState {
  const folder = packageFolderOf(locked);
  if (!isVendored(root, folder)) {
    return { kind: 'missing' };
  }
  if (locked.source.kind !== 'git') {
    return { kind: 'intact' };
  }
  const walked = packageFilesIn(folderPathOf(root, folder));
  if (walked.kind === 'linked') {
    return walked;
  }
  return { kind: contentHash(walked.value) === locked.source.hash ? 'intact' : 'differs' };
}

/** Whether `locked`'s folder still holds what the lock recorded. */
export function isIntact(root: string, locked: Locked): boolean {
  return vendoredStateOf(root, locked).kind === 'intact';
}
