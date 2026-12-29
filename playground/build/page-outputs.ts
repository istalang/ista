/**
 * The page's build writing what it tells `ista dev` of the page: the files' names and formats are
 * the package's (`@istalang/ista/playground`, `writtenPageOutputs`), which `ista dev` reads them
 * through.
 *
 * - **The import map** leads each shared module (shared-modules.ts) to the page's file of it.
 * - **The class names** are the candidates Tailwind's own scanner finds in the workspace's
 *   sources, tests left out: `ista dev` builds one stylesheet over them and each panel's.
 * - **The stylesheet's source** goes with them, its own scan of this folder turned off: the
 *   theme and the variants a panel's classes are built against.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { writtenPageOutputs } from '@istalang/ista/playground';
import { Scanner } from '@tailwindcss/oxide';
import type { Plugin } from 'vite';
import { exportNamesOf, sharedFiles } from './shared-modules.ts';

const workspace = join(import.meta.dirname, '..');

/** The page's stylesheet, and how it names the folder Tailwind scans for it. */
const stylesheet = { file: 'page.css', scanned: 'source(".")', unscanned: 'source(none)' } as const;

/** The file `ista dev` reads the stylesheet's source from: the package's, once it names it. */
const stylesFile = 'styles.css';

/** The class names the page's own sources may use, as Tailwind finds them. */
function classNames(): readonly string[] {
  const scanner = new Scanner({
    sources: [
      { base: workspace, pattern: '**/*.{ts,tsx,html}', negated: false },
      {
        base: workspace,
        pattern: '**/*.{test,test-kit,nightly.test,slow.test}.{ts,tsx}',
        negated: true,
      },
      { base: workspace, pattern: 'build/**', negated: true },
    ],
  });
  return scanner.scan();
}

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
        classes: classNames(),
      });
      const styles = readFileSync(join(workspace, stylesheet.file), 'utf8').replace(
        stylesheet.scanned,
        stylesheet.unscanned,
      );
      for (const [fileName, source] of Object.entries({ ...written, [stylesFile]: styles })) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
