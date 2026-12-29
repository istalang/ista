/**
 * A package's vendored files (proposal 18, Vendoring), defined once, by one walk of its folder on
 * disk: its modules (vendored.ts `vendoredModulesIn`), its manifest among them, and its license
 * files. What is hashed when a package is fetched, what `ista verify` hashes again,
 * what is copied into `vendor/`, and what the loader serves of a vendored copy are all this walk's
 * result, so the hash always states the files the compiler loads.
 *
 * A package folder holds no symbolic link anywhere: a link could stand for any file outside it, and
 * would be loaded through while hashed as something else. Where files are vendored, hashed or
 * verified (`packageFilesIn`), the walk finds none or refuses the folder, naming the link, for its
 * caller to report as it reports a refusal. The loader reads only which modules are vendored
 * (vendored.ts `vendoredModulesIn`), through its files: what a folder holds besides is
 * `ista verify`'s to judge.
 */

import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'pathe';
import { compareOrdered } from '../../foundation/language/values/order.ts';
import type { PackageFile } from '../../packages/hash.ts';
import { diskFiles } from '../files/disk-files.ts';
import { vendoredModulesIn } from './vendored.ts';

/** A license file's name, at a package's top: `LICENSE`, `LICENSE.md`, `COPYING`, … */
export const licenseName = /^(?:licen[cs]e|copying|unlicense|notice)(?:[.-][^/]*)?$/iu;

/** What a package folder vendors, or the symbolic link that keeps it from vendoring anything. */
type Walked<Value> =
  | { readonly kind: 'vendored'; readonly value: Value }
  | { readonly kind: 'linked'; readonly link: string };

/** The `/`-separated paths of the files the package folder `folder` vendors, sorted. */
function vendoredPathsIn(folder: string): readonly string[] {
  const tops = readdirSync(folder, { withFileTypes: true }).filter(
    (entry) => entry.isFile() && licenseName.test(entry.name),
  );
  const paths = new Set([
    ...vendoredModulesIn(folder, diskFiles),
    ...tops.map((entry) => entry.name),
  ]);
  return [...paths].sort(compareOrdered);
}

/** The vendored files of the package folder `folder`, their bytes read. */
export function packageFilesIn(folder: string): Walked<readonly PackageFile[]> {
  const link = linkIn(folder);
  if (link !== undefined) {
    return { kind: 'linked', link };
  }
  const files = vendoredPathsIn(folder).map((path) => ({
    path,
    bytes: readFileSync(join(folder, ...path.split('/'))),
  }));
  return { kind: 'vendored', value: files };
}

/** The first symbolic link under `folder`, walked without following any; undefined for none. */
function linkIn(folder: string): string | undefined {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isSymbolicLink() || lstatSync(path).isSymbolicLink()) {
      return path;
    }
    const inner = entry.isDirectory() ? linkIn(path) : undefined;
    if (inner !== undefined) {
      return inner;
    }
  }
  return undefined;
}
