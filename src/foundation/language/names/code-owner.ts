/**
 * Whose code a name is of: the program's author's, a library's (a package the program links), or
 * the std's. The one reading of it, in three values, so whoever asks says which of them it means;
 * a yes-or-no question would merge two, one way here and another there.
 *
 * Read off the root a canonical path begins with (path-segments.ts), so of a module's path and of
 * whatever begins with one alike, a function's qualified name or an extern's key. A module no path
 * names (an unsaved buffer's URI) is the author's, as it imports as the root package does.
 */

import { packageRoot, stdRoot } from './path-segments.ts';

export type CodeOwner = 'author' | 'library' | 'std';

/** Whose the module at the canonical path `path` is, or what is declared in it, named from it. */
export function ownerOf(path: string): CodeOwner {
  if (path.startsWith(`${stdRoot}/`)) {
    return 'std';
  }
  return path.startsWith('/') && !path.startsWith(`${packageRoot}/`) ? 'library' : 'author';
}
