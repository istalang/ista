/**
 * A project held in memory: the files seam over texts by path, for an app with no disk, as a page
 * running the toolchain in a browser. It answers as the disk would of the same files
 * (disk-files.ts), by the one rule of what a source is (source-rule.ts). It holds files alone, so a
 * folder is there only as a part of their paths, and none is ever listed for its own name.
 */

import { dirname } from 'pathe';
import { manifestFileName } from '../package-root.ts';
import type { ProjectFiles, Readings } from '../project-files.ts';
import { holdsNoSources, sourcesAmong } from './source-rule.ts';

/**
 * The files `texts` holds, by absolute path written with `/`, read as they are at each asking: a
 * text set later is a file from then on. None is a std module's source: a memory is no checkout.
 */
export function memoryFiles(texts: ReadonlyMap<string, string>): ProjectFiles {
  const holdsManifest = (folder: string) => texts.has(`${folder}/${manifestFileName}`);
  const files: ProjectFiles = {
    isFile: (path) => texts.has(path),
    isDirectory: (path) => [...texts.keys()].some((file) => file.startsWith(`${path}/`)),
    read: (path) => {
      const text = texts.get(path);
      if (text === undefined) {
        throw new Error(`No file is at ${path}.`);
      }
      return text;
    },
    sourcesIn: (directory, suffix) =>
      sourcesAmong(
        [...texts.keys()].filter((path) => liesUnder(path, directory)),
        directory,
        suffix,
        holdsManifest,
      ),
    stdModuleAt: () => undefined,
    readings: () => readingsOf(files, texts),
  };
  return files;
}

/**
 * A reading of `files`, which hold `texts`: current while each file asked of holds the text it
 * held, one not there still none, and each folder asked of is there and holds the sources it did.
 * A memory has no stamp to tell a change by and needs none: the texts are at hand, so what was
 * asked is asked again.
 */
function readingsOf(files: ProjectFiles, texts: ReadonlyMap<string, string>): Readings {
  /** Whether each thing asked would be answered as it first was, by what was asked. */
  const stands = new Map<string, () => boolean>();
  const paths = new Set<string>();
  const noted = <Answer>(
    kind: string,
    path: string,
    ask: () => Answer,
    isSame: (one: Answer, other: Answer) => boolean = Object.is,
  ): Answer => {
    const answer = ask();
    const key = `${kind}\0${path}`;
    paths.add(path);
    if (!stands.has(key)) {
      stands.set(key, () => isSame(ask(), answer));
    }
    return answer;
  };
  const note = (path: string) => {
    noted('text', path, () => texts.get(path));
  };
  const noting: ProjectFiles = {
    isFile: (path) => {
      note(path);
      return files.isFile(path);
    },
    isDirectory: (path) => noted('directory', path, () => files.isDirectory(path)),
    // Noted before it is read, which throws where no file is.
    read: (path) => {
      note(path);
      return files.read(path);
    },
    sourcesIn: (directory, suffix) =>
      noted(`sources\0${suffix}`, directory, () => files.sourcesIn(directory, suffix), isSameList),
    stdModuleAt: files.stdModuleAt,
    // What a reading within this one asks is asked of this one too.
    readings: () => readingsOf(noting, texts),
  };
  return {
    files: noting,
    note,
    isCurrent: () => [...stands.values()].every((stand) => stand()),
    paths: () => [...paths],
  };
}

const isSameList = (one: readonly string[], other: readonly string[]): boolean =>
  one.length === other.length && one.every((each, at) => each === other[at]);

/** Whether `path` is found under `root` through no folder a scan of `root` skips. */
function liesUnder(path: string, root: string): boolean {
  if (!path.startsWith(`${root}/`)) {
    return false;
  }
  for (let folder = dirname(path); folder !== root; folder = dirname(folder)) {
    const parent = dirname(folder);
    if (holdsNoSources(folder.slice(parent.length + 1), parent === root)) {
      return false;
    }
  }
  return true;
}
