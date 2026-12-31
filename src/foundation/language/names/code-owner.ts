/**
 * Where a piece of Ista code lies, read off its canonical path alone (path-segments.ts): under
 * `/pkg` it is the program's author's, under any other root a library's, of a package the program
 * links or of the std. The one home of that question. Every file is compiled, recorded and shown
 * the same, so nothing carries whose it is beside its path: who must know asks here.
 *
 * Of a module's path and of whatever begins with one alike, a function's qualified name or an
 * extern's key. What no path names (an unsaved buffer's URI) is the author's, as it imports as the
 * root package does.
 */

import { packageRoot, stdRoot } from './path-segments.ts';

/** Whether what is at `path` is a library's, the std's among them, and not the program's author's. */
export const isOfLibrary = (path: string): boolean =>
  path.startsWith('/') && !path.startsWith(`${packageRoot}/`);

/**
 * Whether what is at `path` is the std's: asked only for what the language does itself in its
 * name, as where a wait it made for the program is shown.
 */
export const isOfStd = (path: string): boolean => path.startsWith(`${stdRoot}/`);
