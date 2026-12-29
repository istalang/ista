/**
 * Which files under a folder are its sources (§13.1 project sources): every name ending in the
 * suffix asked for, skipping hidden names, `node_modules/`, the folder's own `vendor/`, the lockfile
 * and every folder holding a manifest of its own, which is another package (proposal 18). The rule
 * is stated here once, over names alone, so each kind of files (../project-files.ts `sourcesIn`)
 * lists what it holds its own way, the disk by one walk and a memory by its keys, and both answer
 * alike (memory-files.test.ts).
 */

import { compareOrdered } from '../../foundation/language/values/order.ts';
import { vendorFolderName } from '../../packages/hash.ts';
import { packageFileOf } from '../package-root.ts';

/**
 * Whether a folder named `name` holds no source of the scan passing it, whatever is in it: a
 * hidden one, dependencies at any depth, and, `atRoot` of the scan, the vendored packages (§13.2).
 */
export function holdsNoSources(name: string, atRoot: boolean): boolean {
  return name.startsWith('.') || name === 'node_modules' || (atRoot && name === vendorFolderName);
}

/**
 * The sources of a scan of `root` for `suffix` among `paths`, each found under `root` through no
 * folder that `holdsNoSources`, sorted: any name ending in `suffix` but the root's own and a hidden
 * one, the lockfile and the files of a package nested in the root (`holdsManifest`) left out.
 */
export function sourcesAmong(
  paths: readonly string[],
  root: string,
  suffix: string,
  holdsManifest: (directory: string) => boolean,
): readonly string[] {
  return paths
    .filter((path) => {
      const name = path.slice(path.lastIndexOf('/') + 1);
      return (
        path !== root &&
        name.endsWith(suffix) &&
        !name.startsWith('.') &&
        packageFileOf(path, root, holdsManifest) === 'own'
      );
    })
    .sort(compareOrdered);
}
