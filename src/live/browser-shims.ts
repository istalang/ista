/**
 * What a bundler must be told to bundle the package for a browser (`@istalang/ista/browser-shims`):
 * the one home of it, for the examples, the playground's workspace and a user's own page.
 *
 * - The need is avsc's, the Definition's encoding (definition/formats/avro/): it requires Node's
 *   `buffer` and `util`, which its package doesn't map for a browser, so each is replaced by the npm
 *   package of its name, which the bundling package installs. The trailing slash names the package
 *   where the bare name would name Node's built-in.
 * - `util`'s port reads `process.env.NODE_DEBUG` as it loads, the one `process` read on avsc's
 *   path, so that is defined rather than a whole `process` shimmed.
 * - Written as data, in no bundler's own shape, so it imports nothing and a bundler's configuration
 *   loads it under Node: Vite takes `alias` as `resolve.alias` and `define` as it is.
 * - src/live/browser-bundle.test.ts holds a browser bundle to exactly these built-ins.
 * - Rejected: removing the need, a Definition encoding with no Node built-in. It is a change to
 *   `definition/`, and the runtime's bundles would still need this until it is made.
 */

/** A browser bundle's replacements for Node's built-ins, and the constants it defines. */
export interface BrowserShims {
  /** Each Node built-in a browser bundle imports, to the package standing in for it. */
  readonly alias: Readonly<Record<string, string>>;
  /** Each expression replaced as the bundle is made, to the text of its value. */
  readonly define: Readonly<Record<string, string>>;
}

export const browserShims: BrowserShims = {
  alias: { buffer: 'buffer/', util: 'util/' },
  define: { 'process.env.NODE_DEBUG': 'false' },
};
