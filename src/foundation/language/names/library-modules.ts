/**
 * Whose a module is, by its canonical path alone: the one place a module's name is read as a
 * library's, for whoever holds nothing else of it (a site read back from a trace's text, a
 * build's file, an entry's mark as lowering writes it).
 */

import { modulePlaceOf } from './import-paths.ts';
import { rootCopy, stdCopy } from './package-paths.ts';

/**
 * Whether the module at the canonical path `module` is a library's: of a package the program
 * links, neither the root package's, its author's, nor the std's. The one reading wherever a
 * module's name is all there is to ask: a site, a build's file.
 */
export function isLibraryModule(module: string): boolean {
  const copy = modulePlaceOf(module)?.copy;
  return copy !== undefined && copy !== rootCopy && copy !== stdCopy;
}
