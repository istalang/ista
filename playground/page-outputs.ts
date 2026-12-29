/**
 * The page's build writing what it tells `ista dev` of the page: the files' names and formats are
 * the package's (`@istalang/ista/playground`, `writtenPageOutputs`), which `ista dev` reads them
 * through.
 *
 * Written empty until the page has a kit to share: each file in its format, so its reader is
 * written against the real thing. The stylesheet is the page's own source, which imports no file
 * of its own yet.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writtenPageOutputs } from '@istalang/ista/playground';
import type { Plugin } from 'vite';

/** The page's stylesheet, as Tailwind reads it. */
const styles = (): string => readFileSync(join(import.meta.dirname, 'page.css'), 'utf8');

/** Writes the page's outputs into its build. */
export function pageOutputs(): Plugin {
  return {
    name: 'ista-playground-page-outputs',
    generateBundle() {
      const written = writtenPageOutputs({
        imports: {},
        sharedExports: {},
        classes: [],
        styles: styles(),
      });
      for (const [fileName, source] of Object.entries(written)) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
