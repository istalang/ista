/**
 * A project held in memory: the files seam over texts by path, for an app with no disk, as a page
 * running the toolchain in a browser. It answers as the disk would of the same files
 * (disk-files.ts), by the one rule of what a source is (source-rule.ts). It holds files alone, so a
 * folder is there only as a part of their paths, and none is ever listed for its own name.
 */

import { dirname } from 'pathe';
import { manifestFileName } from '../package-root.ts';
import type { ProjectFiles } from '../project-files.ts';
import { holdsNoSources, sourcesAmong } from './source-rule.ts';

/**
 * The files `texts` holds, by absolute path written with `/`, read as they are at each asking: a
 * text set later is a file from then on. None is a std module's source: a memory is no checkout.
 */
export function memoryFiles(texts: ReadonlyMap<string, string>): ProjectFiles {
  const holdsManifest = (folder: string) => texts.has(`${folder}/${manifestFileName}`);
  return {
    isFile: (path) => texts.has(path),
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
  };
}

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
