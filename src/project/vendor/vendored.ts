/**
 * The copies the lock and `vendor/` give (proposal 18, Vendoring): where each lock entry's files
 * are, which modules a copy's folder vendors, and the graph's `Known` copies read there, for the
 * resolver (packages/graph/) to resolve the root's links over. This is the one home of the vendored
 * layout, which the loader reads and the package manager writes
 * (cli/commands/packages/vendoring/). It reads through the files seam alone, as the loader does;
 * whether a folder still holds what the lock recorded hashes bytes on disk, and is
 * vendored-state.ts's.
 *
 * - A lock entry's folder is derived from it (packages/hash.ts `packageFolderOf`): a fetched copy's
 *   in `vendor/`, a root's own `Path` package's where it lies, relative to the root.
 * - A copy whose folder holds no manifest, or that its driver doesn't admit, is left out, so
 *   resolving asks for it again (`needs`): the loader reports that as a lock that doesn't match,
 *   and the package manager fetches it. A copy whose manifest is there but doesn't read is
 *   `unreadable`, with the reading that says why, which no fetch can be said to fix. The loader admits what is there; the package manager only
 *   what is intact (vendored-state.ts `vendoredStateOf`: a fetched copy that still hashes to its entry, a `Path`
 *   folder that is there), the judgement `ista verify` reports too, so `ista vendor` repairs what
 *   `ista verify` finds.
 */

import { join, relative } from 'pathe';
import type { CopyPath } from '../../foundation/language/names/package-paths.ts';
import { sourceExtension } from '../../foundation/language/names/source-files.ts';
import { testModuleSuffix } from '../../foundation/language/well-known/testing.ts';
import type { Known, KnownCopy } from '../../packages/graph/graph.ts';
import { packageFolderOf } from '../../packages/hash.ts';
import type { Lock, Locked } from '../../packages/lock.ts';
import type { Manifest } from '../../packages/manifest.ts';
import { declaredManifest, type PackageReading, type SchemaRead } from '../packages/manifests.ts';
import type { ProjectFiles } from '../project-files.ts';

/** Where `folder`, relative to `root` and written with `/`, lies on disk. */
export function folderPathOf(root: string, folder: string): string {
  return join(root, ...folder.split('/'));
}

/** The folder holding `locked`'s copy of the project at `root`, an absolute path. */
export function vendoredFolderOf(root: string, locked: Locked): string {
  return folderPathOf(root, packageFolderOf(locked));
}

/** Which lock entries a driver takes as known: the loader every one, the package manager fewer. */
type Admits = (copy: CopyPath, locked: Locked) => boolean;

const everyEntry: Admits = () => true;

/** The copies the lock and `vendor/` give, and those whose manifest is there but doesn't read. */
interface Vendored {
  readonly known: Known;
  /** Each copy whose folder holds a manifest that doesn't read, with that reading. */
  readonly unreadable: ReadonlyMap<CopyPath, UnreadManifest>;
}

/** A manifest that is there but doesn't read: its program says why. */
type UnreadManifest = Extract<SchemaRead<Manifest>, { readonly kind: 'invalid' }>;

/**
 * The copies `lock` pins that `admits` takes, each with the manifest its folder holds, and those
 * whose manifest doesn't read, which no fetch can be said to fix.
 */
export function vendoredKnown(
  root: string,
  lock: Lock,
  reading: PackageReading,
  admits: Admits = everyEntry,
): Vendored {
  const known = new Map<CopyPath, KnownCopy>();
  const unreadable = new Map<CopyPath, UnreadManifest>();
  for (const [copy, locked] of lock) {
    const read = admits(copy, locked)
      ? declaredManifest(vendoredFolderOf(root, locked), reading)
      : undefined;
    if (read?.kind === 'read') {
      known.set(copy, { manifest: read.value, pinned: locked.source });
    } else if (read?.kind === 'invalid') {
      unreadable.set(copy, read);
    }
  }
  return { known, unreadable };
}

/**
 * The `/`-separated paths of the modules the package folder `folder` vendors, sorted as `files`
 * lists them: its sources as `ista check` finds them, tests left out. They are all the loader
 * serves of a copy, and the sources among the files its hash states (package-files.ts).
 */
export function vendoredModulesIn(folder: string, files: ProjectFiles): readonly string[] {
  return files
    .sourcesIn(folder, sourceExtension)
    .filter((file) => !file.endsWith(testModuleSuffix))
    .map((file) => relative(folder, file));
}
