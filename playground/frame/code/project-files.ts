/**
 * A project's files as the explorer lists and changes them, whoever holds them: a page that edits
 * them gives its own (the web shell's documents); one that only reads gives none, and the
 * explorer lists what the build names.
 */

/** What a project holds: its files, and the folders there with no file in them, by path. */
export interface FilesListed {
  readonly files: readonly string[];
  readonly folders: readonly string[];
}

/** The files of a project a page edits. */
export interface ProjectFiles {
  readonly get: () => FilesListed;
  readonly subscribe: (changed: () => void) => () => void;
  /** The program's own file, which stays: a build is rooted at it. */
  readonly main: string;
  /** Makes a file at `path`, empty. */
  readonly create: (path: string) => void;
  readonly createFolder: (path: string) => void;
  /** Moves the file, or the folder and all in it, from `from` to `to`. */
  readonly rename: (from: string, to: string) => void;
  /** Deletes the file, or the folder and all in it. */
  readonly remove: (path: string) => void;
}

/** Whether what lies at `path` is `held`, or lies in it, a folder's. */
export const isAtOrIn = (path: string, held: string): boolean =>
  path === held || path.startsWith(`${held}/`);

/** Where what lies at `path` lies once `from` went to `to`. */
export const movedPath = (path: string, from: string, to: string): string =>
  isAtOrIn(path, from) ? `${to}${path.slice(from.length)}` : path;
