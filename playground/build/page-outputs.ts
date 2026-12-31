/**
 * The page's build writing what it tells `ista dev` of the page: the files' names and formats are
 * the package's (`@istalang/ista/playground`, `writtenPageOutputs`), which `ista dev` reads them
 * through.
 *
 * - **The import map** leads each shared module (shared-modules.ts) to the page's file of it.
 * - **The stylesheet's source** goes with it, its own scan of this folder turned off: the theme
 *   and the variants a panel's classes are built against. The page's class names are no output:
 *   `ista dev` reads them off the built scripts and HTML, as it reads a panel's off its sources.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writtenPageOutputs } from '@istalang/ista/playground';
import type { Plugin } from 'vite';
import { exportNamesOf, sharedFiles } from './shared-modules.ts';

const workspace = join(import.meta.dirname, '..');

/** The page's stylesheet, and how it names the folder Tailwind scans for it. */
const stylesheet = { file: 'page.css', scanned: 'source(".")', unscanned: 'source(none)' } as const;

/** Writes the page's outputs into its build. */
export function pageOutputs(): Plugin {
  return {
    name: 'ista-playground-page-outputs',
    generateBundle(_options, bundle) {
      const files = Object.entries(sharedFiles);
      const exportsOf = (name: string, file: string): readonly string[] => {
        const chunk = bundle[`${file}.js`];
        return chunk?.type === 'chunk' && chunk.facadeModuleId?.startsWith('\0') === false
          ? chunk.exports
          : exportNamesOf(name);
      };
      const written = writtenPageOutputs({
        imports: Object.fromEntries(files.map(([name, file]) => [name, `./${file}.js`])),
        sharedExports: Object.fromEntries(
          files.map(([name, file]) => [name, exportsOf(name, file)]),
        ),
        styles: readFileSync(join(workspace, stylesheet.file), 'utf8').replace(
          stylesheet.scanned,
          stylesheet.unscanned,
        ),
      });
      for (const [fileName, source] of Object.entries(written)) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
