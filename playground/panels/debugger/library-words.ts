/**
 * Whose a library's frame is, in the call stack's words (the canvas, DebugLibrary): the package
 * its function is of with its version, `library orm 0.3.1`, the standard library as `library std`.
 *
 * - A module's canonical path begins with its package's (spec §13.2), which the program's
 *   interface lists with each package's version, so the longest package path leading to the
 *   module is its package's.
 * - **A package is named as the person's code reaches it,** by the last part of that path
 *   (`/lib/orm` is `orm`): a manifest's own name is an address
 *   (`github.com/istalang/ista/examples/orm/library`), which no import writes.
 */

import type { ProgramInterface } from '@istalang/ista/interface';
import { modulePath } from '../../kit/words/function-name.ts';

const LIBRARY = 'library';
const std = '/std/';

/** Whether `module` is the package at `path`'s: its manifest's folder, or beneath it. */
const isOf = (module: string, path: string): boolean =>
  module === path || module.startsWith(`${path}/`);

/** What a library frame running `function_` is said to be of. */
export function libraryWords(
  function_: string,
  { packages }: Pick<ProgramInterface, 'packages'> = { packages: {} },
): string {
  const module = modulePath(function_);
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
