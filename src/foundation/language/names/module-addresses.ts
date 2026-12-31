/**
 * Addresses a module is imported or started from, where no path is written out: a module's
 * neighbour as the running code has it, and a module that is only a text.
 */

import { hashText } from '../values/hashes.ts';

/**
 * The module `name` beside the module at `url` (its `import.meta.url`), with that module's own
 * extension: `.ts` run from the sources, `.js` built. How a thread's entry is found, which is
 * started by its file and so imported by no one.
 */
export function neighbourModule(url: string, name: string): URL {
  return new URL(`./${name}${url.slice(url.lastIndexOf('.'))}`, url);
}

/**
 * The address a JavaScript module of the text `code` is imported from, with no file.
 *
 * The address holds the whole text, and an engine names every frame of a stack by its module's
 * address: a program of a megabyte would make each stack read megabytes a frame, which a run that
 * reads its stack at every recorded call pays thousands of times. So the text names itself
 * (`sourceURL`), by its own hash: its frames read by a short name, the same for the same text.
 * A blob's address is short too, but Node imports none.
 */
export function textModuleAddress(code: string): string {
  const named = `${code}\n//# sourceURL=text-module-${hashText(code)}.js`;
  return `data:text/javascript;charset=utf-8,${encodeURIComponent(named)}`;
}
