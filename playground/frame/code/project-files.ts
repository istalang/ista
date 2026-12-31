/**
 * A project's files as a page holds them, whoever does: the files it edits (`FilesHeld`), and
 * where the page itself makes, renames and deletes them, how (`FilesChanged`: the web shell's
 * documents are both, `ProjectFiles`). `ista dev`'s page edits the files its disk holds and
 * changes none of which there are: its explorer lists what the build names.
 */

/** What a project holds: its files, and the folders there with no file in them, by path. */
export interface FilesListed {
  readonly files: readonly string[];
  readonly folders: readonly string[];
}

/** The files of a project a page edits. */
export interface FilesHeld {
  readonly get: () => FilesListed;
  readonly subscribe: (changed: () => void) => () => void;
}

/** How a page makes, renames and deletes the files of a project. */
export interface FilesChanged {
  /** The program's own file, which stays: a build is rooted at it. None where nothing names a program. */
  readonly main: string | undefined;
  /** Makes a file at `path`, empty. */
  readonly create: (path: string) => void;
  readonly createFolder: (path: string) => void;
  /** Moves the file, or the folder and all in it, from `from` to `to`. */
  readonly rename: (from: string, to: string) => void;
  /** Deletes the file, or the folder and all in it. */
  readonly remove: (path: string) => void;
}

/** The files of a project a page edits, and makes, renames and deletes too. */
export interface ProjectFiles extends FilesHeld, FilesChanged {}

/** Whether what lies at `path` is `held`, or lies in it, a folder's. */
export const isAtOrIn = (path: string, held: string): boolean =>
  path === held || path.startsWith(`${held}/`);

/** Where what lies at `path` lies once `from` went to `to`. */
export const movedPath = (path: string, from: string, to: string): string =>
  isAtOrIn(path, from) ? `${to}${path.slice(from.length)}` : path;
