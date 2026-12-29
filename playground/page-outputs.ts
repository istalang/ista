/**
 * What the page's build writes beside the page for `ista dev`, which bundles each panel apart from
 * it: the page tells it what it shares and which classes it already styles.
 *
 * - `importmap.json`: an import map, each module a panel shares with the page (React, the kit) to
 *   the page's file of it, so a panel's bundle keeps those imports bare.
 * - `react-exports.json`: each shared module's name to its export names. React is CommonJS, so
 *   an ES module standing for it has to be written with its names known.
 * - `classes.txt`: the page's class names, one per line, for the one stylesheet built over the
 *   page's and the panels'.
 *
 * Written empty until the page has a kit to share: each file in its format, so its reader is
 * written against the real thing.
 */

import type { Plugin } from 'vite';

/** A page output's file name, to its text. */
const outputs: Readonly<Record<string, string>> = {
  'importmap.json': JSON.stringify({ imports: {} }),
  'react-exports.json': JSON.stringify({}),
  'classes.txt': '',
};

/** Writes the page's outputs into its build. */
export function pageOutputs(): Plugin {
  return {
    name: 'ista-playground-page-outputs',
    generateBundle() {
      for (const [fileName, source] of Object.entries(outputs)) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
