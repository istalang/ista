/**
 * Where a project's texts come from: the disk (files/disk-files.ts), a memory
 * (files/memory-files.ts), or an editor's open documents laid over either.
 *
 * The file loader owns the toolchain's path syntax (file-loader.ts); this seam only says whether a
 * file or a folder is there, what a file holds, which files a folder's sources are and whether
 * one is a std module's source, so open documents are served by the same loader, under the same ids and names,
 * as the files they stand for. An open document counts as a file even before it is saved, so a new
 * module can be imported while it is being written; but it is found by name only: which sources a
 * folder holds, and whether a file is the toolchain's own, are for what lies under the documents
 * to say.
 *
 * - No Node built-in is imported here or by what reads a project through this seam, and no reader
 *   falls back to the disk: whoever composes an app names its files, so a browser holds a project
 *   in memory and the same loader serves it. Paths are absolute and written with `/`, as `pathe`
 *   writes them on every platform.
 * - A limit that buys it: `pathe` reads `\\` as a separator on every platform, so a file or folder
 *   whose name holds one, as POSIX allows, is not found.
 * - **One rule of "still as it was read"** (`readings`): whoever keeps what it made of some files
 *   (a program, a package's list of files, a bundle) asks for the files through a reading, and
 *   keeps what it made while that reading is current. Each half says what current is, as only it
 *   can: the disk by its stamps, a memory by the texts themselves. So nothing is told of what
 *   changed, and no watcher has to remember to say: a watcher only asks again.
 * - What was looked for and not found is a reading too, or a file added later would stay
 *   missing to whoever looked.
 * - Rejected: a `resolvedPath` member, for the project to compare with the toolchain's std
 *   sources. It served that one question, which only the disk can answer, so the question itself
 *   is the member (`stdModuleAt`).
 */

import type { StdModuleName } from '../stdlib/std-sources.ts';

/** The files of a project, by absolute path. */
export interface ProjectFiles {
  readonly isFile: (path: string) => boolean;
  readonly isDirectory: (path: string) => boolean;
  /** The text of the file at `path`; the system refusing it throws, for the app to report. */
  readonly read: (path: string) => string;
  /** Every source under `directory` whose name ends in `suffix` (sources.ts), sorted. */
  readonly sourcesIn: (directory: string, suffix: string) => readonly string[];
  /**
   * The std module whose source the file at `path` is, in the running toolchain's own checkout
   * (toolchain/toolchain-files.ts); undefined for any other file, and wherever there is no
   * checkout.
   */
  readonly stdModuleAt: (path: string) => StdModuleName | undefined;
  /** These files, with what is asked of them from now on noted (banner). */
  readonly readings: () => Readings;
}

/** What was asked of some files from one moment on, and whether all of it still stands. */
export interface Readings {
  /** The files, each asking of which is noted, one that found nothing too. */
  readonly files: ProjectFiles;
  /** Notes the file at `path`, as it stands, for whoever reads it by other means (a bundler). */
  readonly note: (path: string) => void;
  /** Whether everything noted so far would be answered now as it was. */
  readonly isCurrent: () => boolean;
  /**
   * Every path noted so far, a file's or a folder's, found or not: where a change may end
   * `isCurrent`, for whoever watches instead of asking.
   */
  readonly paths: () => readonly string[];
}

/**
 * `files`, with the texts in `open`, by absolute path, in place of theirs or beside them. `open`
 * is never changed once given, so a reading of these is current while `files`' part of it is.
 */
export function overlaidFiles(
  open: ReadonlyMap<string, string>,
  files: ProjectFiles,
): ProjectFiles {
  return {
    isFile: (path) => open.has(path) || files.isFile(path),
    isDirectory: files.isDirectory,
    read: (path) => open.get(path) ?? files.read(path),
    sourcesIn: files.sourcesIn,
    stdModuleAt: files.stdModuleAt,
    readings: () => {
      const read = files.readings();
      return { ...read, files: overlaidFiles(open, read.files) };
    },
  };
}
