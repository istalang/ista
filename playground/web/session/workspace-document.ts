/**
 * Where a page's one program lies, for its editor and its session's worker alike: a project held
 * in memory at `root`, its `main.ista` the document the editor opens and the module a build is
 * rooted at. An example's other files lie around it, by their paths from the root.
 *
 * All in lower case: Monaco's language client lower-cases a document's address as it syncs it
 * but not in its requests, so an address that is already so is one document to both.
 */

/** The project's root. */
export const workspaceRoot = '/play';

/** The program's file. */
export const programFile = `${workspaceRoot}/main.ista`;

/** The module the program's file is, as a build names it. */
export const programModule = '/pkg/main';

/** Where a file of the project lies, given by its path from the project's root: `../library/a.ista`. */
export const projectFile = (path: string): string =>
  new URL(path, `file://${workspaceRoot}/`).pathname;

/** A file of the project as a document, as the editor and the language server name it. */
export const projectDocument = (path: string): string => `file://${projectFile(path)}`;

/** The program's document. */
export const programDocument = `file://${programFile}`;
