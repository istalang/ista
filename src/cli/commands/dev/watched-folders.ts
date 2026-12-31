/**
 * The folders `ista dev` watches for changes: a project's own, with everything below it, and
 * outside it each folder a build or a panel read, or read a file of (a linked package's
 * sources, its host module's panels).
 *
 * - **Folders, never files:** an editor saving a file replaces it, and a watch on the file itself
 *   goes on watching what was replaced. A path with nothing at it, looked for and not found, is
 *   watched by the nearest folder above it that is there, where making it shows.
 * - **Told of any change, not of which:** what a change means is its reader's to say, by what it
 *   read (project/project-builds.ts, panels.ts), so nothing here knows a source from a panel.
 * - What an installer or Git writes below the project is no change of it.
 * - **A change may go untold:** one made before a watch just asked for is live, or after it
 *   failed. Whoever reads at a change reads now and then with none (dev-playground.ts).
 * - Node's own `watch`: recursive on every platform Node 24 runs on, and the toolchain needs
 *   nothing of a watcher but "something moved here".
 */

import { type FSWatcher, watch } from 'node:fs';
import { basename, dirname, relative, sep } from 'node:path';
import { isSystemError } from '../../../project/errno.ts';
import { diskFiles } from '../../../project/files/disk-files.ts';

/** Folders below a project whose changes are none of its sources'. */
const unwatched: ReadonlySet<string> = new Set(['node_modules', '.git']);

/** What of a folder is watched: `all` of it, or the entries named. */
type Entries = 'all' | Set<string>;

/**
 * Where a change at `path` shows: in the folder itself, whatever moves in it, where it is one;
 * else in the nearest folder above it that is there, at the entry leading to it. So a folder
 * looked in for one file (a manifest above a project that has none) tells of that file alone,
 * whatever else is written there.
 */
function showing(path: string): { readonly folder: string; readonly entry?: string } {
  if (diskFiles.isDirectory(path) || dirname(path) === path) {
    return { folder: path };
  }
  const above = showing(dirname(path));
  return above.entry === undefined ? { folder: above.folder, entry: basename(path) } : above;
}

/** Each folder a change at one of `paths` shows in, with what of it is watched. */
function foldersShowing(paths: readonly string[]): ReadonlyMap<string, Entries> {
  const folders = new Map<string, Entries>();
  for (const { folder, entry } of paths.map(showing)) {
    const entries = folders.get(folder) ?? new Set<string>();
    folders.set(folder, entry === undefined || entries === 'all' ? 'all' : entries.add(entry));
  }
  return folders;
}

/** Whether `folder` is `root` or below it. */
const isWithin = (root: string, folder: string): boolean =>
  !relative(root, folder).startsWith('..');

export class WatchedFolders {
  readonly #changed: () => void;
  readonly #root: FSWatcher;
  readonly #rootFolder: string;
  readonly #outside = new Map<string, FSWatcher>();
  /** What of each folder outside the project is watched now. */
  #entries: ReadonlyMap<string, Entries> = new Map();

  /** Watches the folder `root` and all below it, `changed` called at any change. */
  constructor(root: string, changed: () => void) {
    this.#changed = changed;
    this.#rootFolder = root;
    this.#root = watch(root, { recursive: true }, (_, name) => {
      if (!name?.split(sep).some((part) => unwatched.has(part))) {
        changed();
      }
    });
    // A watch that fails goes quiet: what it watched is asked again at the next change elsewhere.
    this.#root.on('error', () => undefined);
  }

  /**
   * Watches, beside the project's own, exactly where a change at one of `paths` shows
   * (`showing`), those outside it.
   */
  watching(paths: readonly string[]): void {
    const folders = foldersShowing(paths.filter((path) => !isWithin(this.#rootFolder, path)));
    this.#entries = folders;
    for (const [folder, watcher] of [...this.#outside]) {
      if (!folders.has(folder)) {
        watcher.close();
        this.#outside.delete(folder);
      }
    }
    for (const folder of folders.keys()) {
      // A folder that may be passed but not listed (one above a project with no manifest,
      // where its root was looked for) refuses a watch: quiet, as one that fails later.
      const watcher = this.#outside.has(folder) ? undefined : this.#watched(folder);
      if (watcher !== undefined) {
        this.#outside.set(folder, watcher);
      }
    }
  }

  /** A watch of `folder`, quiet once it fails; none where the system refuses one. */
  #watched(folder: string): FSWatcher | undefined {
    try {
      const watcher = watch(folder, (_, name) => {
        const entries = this.#entries.get(folder) ?? 'all';
        // A change the system names no entry of may be any.
        if (entries === 'all' || name === null || entries.has(name)) {
          this.#changed();
        }
      });
      watcher.on('error', () => undefined);
      return watcher;
    } catch (error) {
      if (isSystemError(error)) {
        return undefined;
      }
      throw error;
    }
  }

  close(): void {
    this.#root.close();
    for (const watcher of this.#outside.values()) {
      watcher.close();
    }
    this.#outside.clear();
  }
}
