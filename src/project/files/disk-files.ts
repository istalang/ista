/**
 * The files seam over the disk (../project-files.ts): Node's half of it, which an app on Node names
 * at its composition root (cli/main.ts, into the environment its commands read; `ista lsp` its own
 * kept ones), and nothing a browser bundles imports.
 *
 * - Two of them: `diskFiles` reads a file at every asking, as a command run once does;
 *   `keptDiskFiles` keeps each text while its file is alike, as a language server asks at every
 *   keystroke, where reading the files nobody has open cost most of a build, and a file left alike
 *   then gives back the very text it gave before, whose tree a build reuses at a glance.
 * - A scan of a folder's sources is kept the same way (`DiskReadings`) by both, while every folder
 *   it walked is alike, so a build stats a few folders rather than walking the tree.
 * - Paths are `pathe`'s, written with `/` as the rest of a project's are, which Node's file system
 *   takes on every platform.
 */

import { globSync, readFileSync, type Stats, statSync } from 'node:fs';
import { join, normalize, resolve } from 'pathe';
import { orNothing } from '../errno.ts';
import { manifestFileName } from '../package-root.ts';
import type { ProjectFiles } from '../project-files.ts';
import { stdModuleSourcedAt } from '../toolchain/toolchain-files.ts';
import { holdsNoSources, sourcesAmong } from './source-rule.ts';

/** The files on disk, each read afresh. */
export const diskFiles: ProjectFiles = {
  isFile: (path) => statOnDisk(path)?.isFile() ?? false,
  read: (path) => readFileSync(path, 'utf8'),
  sourcesIn: (directory, suffix) => {
    const root = resolve(directory);
    return keptScans.read(`${suffix}\0${root}`, () => scanned(root, suffix));
  },
  stdModuleAt: stdModuleSourcedAt,
};

/** What is at `path` on disk, through links; `undefined` for nothing there (`orNothing`). */
function statOnDisk(path: string): Stats | undefined {
  return orNothing(() => statSync(path, { throwIfNoEntry: false }));
}

/**
 * How old a path's mtime must be for what was read from it to be kept: the coarsest file system
 * timestamp (FAT's two seconds). A change in the same tick as one made just before the reading would
 * keep the mtime the reading saw, and go unseen.
 */
const settledMilliseconds = 2000;

/** What `compute` read from disk: its value, and every path that value depends on. */
interface DiskReading<Value> {
  readonly value: Value;
  readonly paths: readonly string[];
}

/**
 * Values computed from what is on disk, by key, each kept while every path it read keeps the stat it
 * had, for a reader asking again and again, as an editor's build does at every keystroke. An entry
 * is kept only once every path's mtime is settled, so a change in the same timestamp tick can't
 * hide behind it; a path gone is never settled. The `limit` most recently read entries are kept.
 */
export class DiskReadings<Value> {
  readonly #limit: number;
  readonly #kept = new Map<
    string,
    { readonly value: Value; readonly stamps: ReadonlyMap<string, string> }
  >();

  constructor(limit: number) {
    this.#limit = limit;
  }

  /** The value of `key`: the one kept while it holds, else `compute`'s, kept if settled. */
  read(key: string, compute: () => DiskReading<Value>): Value {
    const kept = this.#kept.get(key);
    this.#kept.delete(key);
    if (
      kept !== undefined &&
      [...kept.stamps].every(([path, stamp]) => stampOf(statOnDisk(path)) === stamp)
    ) {
      this.#kept.set(key, kept);
      return kept.value;
    }
    const startedAt = Date.now();
    const { value, paths } = compute();
    const stats = paths.map((path) => [path, statOnDisk(path)] as const);
    const settled = stats.every(
      ([, stat]) => stat !== undefined && stat.mtimeMs < startedAt - settledMilliseconds,
    );
    if (settled) {
      const stamps = new Map(stats.map(([path, stat]) => [path, stampOf(stat)]));
      this.#kept.set(key, { value, stamps });
      const [oldest] = this.#kept.keys();
      if (this.#kept.size > this.#limit && oldest !== undefined) {
        this.#kept.delete(oldest);
      }
    }
    return value;
  }
}

/**
 * What tells a path's change in its stat: its inode, size, mtime and ctime, so a write setting its
 * mtime back still shows; none for nothing there.
 */
function stampOf(stat: Stats | undefined): string {
  return stat === undefined ? 'none' : `${stat.ino} ${stat.size} ${stat.mtimeMs} ${stat.ctimeMs}`;
}

/** What tells a change of the file at `path` on disk, as it stands now (`stampOf`). */
export const diskStamp = (path: string): string => stampOf(statOnDisk(path));

/** How many scans are kept: one per package root and suffix an app asks of. */
const keptScanCount = 64;

/**
 * The last scan of each directory for each suffix, kept while it holds. An entry is created,
 * removed or renamed only through its directory, which takes a new mtime, so a scan holds while
 * every directory it walked is alike: an editor building at every keystroke stats a few
 * directories rather than walking the tree.
 */
const keptScans = new DiskReadings<readonly string[]>(keptScanCount);

/**
 * One walk for the sources and the directories alike, the scanned one first. Any name ending in
 * `suffix` is a source, a directory's too, which then is reported where a root names no file.
 */
function scanned(root: string, suffix: string): DiskReading<readonly string[]> {
  const entries = globSync([`**/*${suffix}`, `**/${manifestFileName}`, '**/'], {
    cwd: root,
    exclude: (entry) =>
      entry.isDirectory() && holdsNoSources(entry.name, normalize(entry.parentPath) === root),
    withFileTypes: true,
  }).map((entry) => ({ entry, path: join(entry.parentPath, entry.name) }));
  const directories = entries.flatMap(({ entry, path }) => (entry.isFile() ? [] : [path]));
  const manifests = new Set(
    entries.flatMap(({ entry }) =>
      entry.isFile() && entry.name === manifestFileName ? [normalize(entry.parentPath)] : [],
    ),
  );
  const sources = sourcesAmong(
    entries.map(({ path }) => path),
    root,
    suffix,
    (folder) => manifests.has(folder),
  );
  return { value: sources, paths: [root, ...directories.filter((path) => path !== root)] };
}

/** How many files' texts are kept: as many as a large project holds. */
const keptTextCount = 10_000;

const keptTexts = new DiskReadings<string>(keptTextCount);

/** The files on disk, each text read again only once its file changes (`DiskReadings`). */
export const keptDiskFiles: ProjectFiles = {
  ...diskFiles,
  read: (path) => keptTexts.read(path, () => ({ value: diskFiles.read(path), paths: [path] })),
};
