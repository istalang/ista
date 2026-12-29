/**
 * The folders `ista dev` watches for changes: a project's own, with everything below it, and
 * each folder outside it that holds a file a build or a panel read (a linked package's sources,
 * its host module's panels).
 *
 * - **Folders, never files:** an editor saving a file replaces it, and a watch on the file itself
 *   goes on watching what was replaced.
 * - **Told of any change, not of which:** what a change means is its reader's to say, by what it
 *   read (project-builds.ts, panels.ts), so nothing here knows a source from a panel.
 * - What an installer or Git writes below the project is no change of it.
 * - Node's own `watch`: recursive on every platform Node 24 runs on, and the toolchain needs
 *   nothing of a watcher but "something moved here".
 */

import { type FSWatcher, watch } from 'node:fs';
import { dirname, relative, sep } from 'node:path';

/** Folders below a project whose changes are none of its sources'. */
const unwatched: ReadonlySet<string> = new Set(['node_modules', '.git']);

/** Whether `folder` is `root` or below it. */
const isWithin = (root: string, folder: string): boolean =>
  !relative(root, folder).startsWith('..');

export class WatchedFolders {
  readonly #changed: () => void;
  readonly #root: FSWatcher;
  readonly #rootFolder: string;
  readonly #outside = new Map<string, FSWatcher>();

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

  /** Watches, beside the project's own, the folders of exactly `files`, those outside it. */
  watching(files: readonly string[]): void {
    const folders = new Set(
      files.map((file) => dirname(file)).filter((folder) => !isWithin(this.#rootFolder, folder)),
    );
    for (const [folder, watcher] of [...this.#outside]) {
      if (!folders.has(folder)) {
        watcher.close();
        this.#outside.delete(folder);
      }
    }
    for (const folder of folders) {
      if (!this.#outside.has(folder)) {
        const watcher = watch(folder, () => this.#changed());
        watcher.on('error', () => undefined);
        this.#outside.set(folder, watcher);
      }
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
