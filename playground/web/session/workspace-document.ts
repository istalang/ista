/**
 * Where a page's project lies, for its editor and its session's worker alike: held in memory at
 * `root`, its `main.ista` the module a build is rooted at. Its files are the editor's documents,
 * by their paths from the root; those of a package it links lie outside it (`../library/`).
 */

import { type DocumentAddresses, documentAddresses } from '../../editor/document-addresses.ts';

/** The project's root. */
export const workspaceRoot = '/play';

const inProject = `${workspaceRoot}/`;

/** The program's file by its path from the root, as a build names it. */
export const programPath = 'main.ista';

const base = `file://${inProject}`;

/** Where a file lies, given by its path from the project's root: `../library/a.ista`. */
export const projectFile = (path: string): string => new URL(path, base).pathname;

/** The project's files as the editor's and the language server's documents. */
export const projectAddresses: DocumentAddresses = documentAddresses(`file://${workspaceRoot}`);

/** The program's document. */
export const programDocument = projectAddresses.documentOf(programPath);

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
