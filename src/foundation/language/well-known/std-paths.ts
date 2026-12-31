/**
 * How the std's modules are named (§13.1, §19.2): by their canonical path under `/std`, which every
 * compiled name, extern key and trace spells, and, in an editor, by a document scheme no file can
 * have. One home, so the compiler, the natives' keys and the editor can't spell a std module apart.
 */

import { stdRoot } from '../names/path-segments.ts';

/**
 * The scheme of a std module's document in an editor, `std:<name>.ista`. No file can have it, so a
 * std module's document is never confused with a project file's; an editor shows one by asking the
 * language server for its text.
 */
export const stdScheme = 'std';

/** What a std document's name ends in, as every Ista file's does. */
export const stdExtension = '.ista';

/** The address of the std module `name`'s document, which a build lists its file by too: `std:time.ista`. */
export const stdDocumentOf = (name: string): string => `${stdScheme}:${name}${stdExtension}`;

/** A std module's canonical path, which every name and key spells it by: `/std/time`. */
export function stdModulePath(name: string): string {
  return `${stdRoot}/${name}`;
}
