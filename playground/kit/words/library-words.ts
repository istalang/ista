/**
 * Whose a library's code is, in the call stack's words (the canvas, DebugLibrary), wherever a
 * file, a line or a frame of one is shown: the package its module is of with its version,
 * `library orm 0.3.1`, the standard library as `library std`.
 *
 * - A module's canonical path begins with its package's (spec §13.2), which the program's
 *   interface lists with each package's version, so the longest package path leading to the
 *   module is its package's.
 * - **A package is named as the person's code reaches it,** by the last part of that path
 *   (`/lib/orm` is `orm`): a manifest's own name is an address
 *   (`github.com/istalang/ista/examples/orm/library`), which no import writes.
 */

import type { ProgramInterface } from '@istalang/ista/interface';
import type { ProjectShown } from '@istalang/ista/playground';

const LIBRARY = 'library';
const std = '/std/';

/** Whether `module` is the package at `path`'s: its manifest's folder, or beneath it. */
const isOf = (module: string, path: string): boolean =>
  module === path || module.startsWith(`${path}/`);

/** What the library's module `module` is said to be of. */
export function libraryWords(
  module: string,
  { packages }: Pick<ProgramInterface, 'packages'> = { packages: {} },
): string {
  if (module.startsWith(std)) {
    return `${LIBRARY} std`;
  }
  const [path] = Object.keys(packages)
    .filter((each) => isOf(module, each))
    .sort((first, second) => second.length - first.length);
  const held = path === undefined ? undefined : packages[path];
  return path === undefined || held === undefined
    ? LIBRARY
    : `${LIBRARY} ${path.slice(path.lastIndexOf('/') + 1)} ${held.version}`;
}

/** Whose the file of the module `module` is, where `project` lists it as a library's; else none. */
export function libraryOfFile(
  module: string | undefined,
  project: ProjectShown | undefined,
): string | undefined {
  const file = project?.files.find((each) => each.module === module);
  return file?.library === true ? libraryWords(file.module, project) : undefined;
}
