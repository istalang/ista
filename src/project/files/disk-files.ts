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
 * - What is kept here and what an app keeps of the files (project-files.ts `readings`) hold by
 *   one rule, `DiskStamps` (disk-stamps.ts): a path's stamp, and its settled tick.
 * - Paths are `pathe`'s, written with `/` as the rest of a project's are, which Node's file system
 *   takes on every platform.
 */

import { globSync, readFileSync } from 'node:fs';
import { join, normalize, resolve } from 'pathe';
import { manifestFileName } from '../package-root.ts';
import type { ProjectFiles, Readings } from '../project-files.ts';
import { stdModuleSourcedAt } from '../toolchain/toolchain-files.ts';
import { DiskStamps, statOnDisk } from './disk-stamps.ts';
import { holdsNoSources, sourcesAmong } from './source-rule.ts';

/** What `compute` read from disk: its value, and every path that value depends on. */
interface DiskReading<Value> {
  readonly value: Value;
  readonly paths: readonly string[];
}

/** A value read from disk, with the paths it was read from as they stood. */
interface Stamped<Value> {
  readonly value: Value;
  readonly stamps: DiskStamps;
}

/**
 * Values computed from what is on disk, by key, each kept while the paths it read are current
 * (`DiskStamps`), for a reader asking again and again, as an editor's build does at every
 * keystroke. The `limit` most recently read entries are kept.
 */
export class DiskReadings<Value> {
  readonly #limit: number;
  readonly #kept = new Map<string, Stamped<Value>>();

  constructor(limit: number) {
    this.#limit = limit;
  }

  /** The value of `key`: the one kept while it holds, else `compute`'s, kept if settled. */
  read(key: string, compute: () => DiskReading<Value>): Value {
    return this.stamped(key, compute).value;
  }

  /** The value of `key` as `read` gives it, with the paths it was read from. */
  stamped(key: string, compute: () => DiskReading<Value>): Stamped<Value> {
    const kept = this.#kept.get(key);
    this.#kept.delete(key);
    if (kept?.stamps.isCurrent() === true) {
      this.#kept.set(key, kept);
      return kept;
    }
    const stamps = new DiskStamps();
    const { value, paths } = compute();
    for (const path of paths) {
      stamps.note(path);
    }
    if (stamps.isSettled) {
      this.#kept.set(key, { value, stamps });
      const [oldest] = this.#kept.keys();
      if (this.#kept.size > this.#limit && oldest !== undefined) {
        this.#kept.delete(oldest);
      }
    }
    return { value, stamps };
  }
}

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

/** The sources under `directory` ending in `suffix`, with every folder the scan walked. */
function sourcesStamped(directory: string, suffix: string): Stamped<readonly string[]> {
  const root = resolve(directory);
  return keptScans.stamped(`${suffix}\0${root}`, () => scanned(root, suffix));
}

/** The files on disk, their texts read by `read`. */
function diskFilesReading(read: (path: string) => string): ProjectFiles {
  const files: ProjectFiles = {
    isFile: (path) => statOnDisk(path)?.isFile() ?? false,
    isDirectory: (path) => statOnDisk(path)?.isDirectory() ?? false,
    read,
    sourcesIn: (directory, suffix) => sourcesStamped(directory, suffix).value,
    stdModuleAt: stdModuleSourcedAt,
    readings: () => readingsOf(files, []),
  };
  return files;
}

/**
 * A reading of `files`, the disk's: each path asked of is stamped before it is asked, so a change
 * while it is read still shows, and a folder's sources stand while the folders their scan walked
 * do. `within` are the readings this one was asked of, which note what it does too.
 */
function readingsOf(files: ProjectFiles, within: readonly DiskStamps[]): Readings {
  const stamps = new DiskStamps();
  const noting = [...within, stamps];
  const note = (path: string) => {
    for (const each of noting) {
      each.note(path);
    }
  };
  const noted =
    <Answer>(ask: (path: string) => Answer) =>
    (path: string): Answer => {
      note(path);
      return ask(path);
    };
  const read: ProjectFiles = {
    isFile: noted(files.isFile),
    isDirectory: noted(files.isDirectory),
    read: noted(files.read),
    sourcesIn: (directory, suffix) => {
      const sources = sourcesStamped(directory, suffix);
      for (const each of noting) {
        each.noteAll(sources.stamps);
      }
      return sources.value;
    },
    stdModuleAt: files.stdModuleAt,
    readings: () => readingsOf(files, noting),
  };
  return { files: read, note, isCurrent: () => stamps.isCurrent(), paths: () => stamps.paths };
}

/** The files on disk, each read afresh. */
export const diskFiles: ProjectFiles = diskFilesReading((path) => readFileSync(path, 'utf8'));

/** How many files' texts are kept: as many as a large project holds. */
const keptTextCount = 10_000;

const keptTexts = new DiskReadings<string>(keptTextCount);

/** The files on disk, each text read again only once its file changes (`DiskReadings`). */
export const keptDiskFiles: ProjectFiles = diskFilesReading((path) =>
  keptTexts.read(path, () => ({ value: diskFiles.read(path), paths: [path] })),
);
