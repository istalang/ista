/**
 * Where a page's project lies, for its editor and its session's worker alike: held in memory at
 * `root`, its `main.ista` the module a build is rooted at. Its files are the editor's documents,
 * by their paths from the root; those of a package it links lie outside it (`../library/`).
 */

/** The project's root. */
export const workspaceRoot = '/play';

const inProject = `${workspaceRoot}/`;

/** The program's file by its path from the root, as a build names it. */
export const programPath = 'main.ista';

const base = `file://${inProject}`;

/** Where a file lies, given by its path from the project's root: `../library/a.ista`. */
export const projectFile = (path: string): string => new URL(path, base).pathname;

/**
 * A file as a document, as the editor and the language server name it; one named by a document's
 * address already (a std module's) by that.
 */
export const projectDocument = (file: string): string => new URL(file, base).href;

/** The program's document. */
export const programDocument = projectDocument(programPath);

const scheme = 'file://';

/**
 * The file of the document at `address`, as a build names it by its path from the root; the
 * address itself where it is no file (a std module's). The root lies in the disk's own, so what
 * lies outside it is one folder up.
 */
export function fileOfDocument(address: string): string {
  if (!address.startsWith(scheme)) {
    return address;
  }
  const path = address.slice(scheme.length);
  return path.startsWith(inProject) ? path.slice(inProject.length) : `..${path}`;
}

/** Whether the file at `path` is one of the project's own, not of a package it links. */
export const isInProject = (path: string): boolean => projectFile(path).startsWith(inProject);

type Files = Readonly<Record<string, string>>;

const filesWhere = (files: Files, holds: (path: string) => boolean): Files =>
  Object.fromEntries(Object.entries(files).filter(([path]) => holds(path)));

/** Of an example's `files`, those outside the project: the packages' it links. */
export const outsideProject = (files: Files = {}): Files =>
  filesWhere(files, (path) => !isInProject(path));

/** An example's project: its program's text and, of its `files`, those of the project itself. */
export const projectOf = ({
  text,
  files = {},
}: {
  readonly text: string;
  readonly files?: Files;
}) => ({
  ...filesWhere(files, isInProject),
  [programPath]: text,
});
