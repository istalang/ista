/**
 * Addresses a module is imported or started from, where no path is written out: a module's
 * neighbour as the running code has it, and a module that is only a text.
 */

/**
 * The module `name` beside the module at `url` (its `import.meta.url`), with that module's own
 * extension: `.ts` run from the sources, `.js` built. How a thread's entry is found, which is
 * started by its file and so imported by no one.
 */
export function neighbourModule(url: string, name: string): URL {
  return new URL(`./${name}${url.slice(url.lastIndexOf('.'))}`, url);
}

/** The address a JavaScript module of the text `code` is imported from, with no file. */
export function textModuleAddress(code: string): string {
  return `data:text/javascript;charset=utf-8,${encodeURIComponent(code)}`;
}
