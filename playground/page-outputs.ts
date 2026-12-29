/**
 * The page's build writing what it tells `ista dev` of the page: the files' names and formats are
 * the package's (`@istalang/ista/playground`, `writtenPageOutputs`), which `ista dev` reads them
 * through.
 *
 * Written empty until the page has a kit to share: each file in its format, so its reader is
 * written against the real thing.
 */

import { writtenPageOutputs } from '@istalang/ista/playground';
import type { Plugin } from 'vite';

/** Writes the page's outputs into its build. */
export function pageOutputs(): Plugin {
  return {
    name: 'ista-playground-page-outputs',
    generateBundle() {
      const written = writtenPageOutputs({ imports: {}, sharedExports: {}, classes: [] });
      for (const [fileName, source] of Object.entries(written)) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
