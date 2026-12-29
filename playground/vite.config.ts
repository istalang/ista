/**
 * The playground page's dev server and build.
 *
 * - **Built into the package:** the build goes straight to the package's `dist/playground-page/`, the
 *   one place it ships from, so no step copies it and no second copy goes stale. The package's own
 *   build empties `dist` as it starts, so the root's `npm run build` runs this one after it.
 * - **Fixed file names** (`page.js`, `page.css`): `ista dev` serves the page by them, and a hash
 *   would have to be told to it. One stylesheet, `page.css`; any other asset keeps its own name.
 * - **What a panel shares with the page is an entry each** (build/shared-modules.ts), at a fixed
 *   name too: the page's import map leads a panel's imports to them.
 * - **A relative base:** `ista dev` serves the page below a path of its own choosing.
 * - **The browser shims** are the package's own (`@istalang/ista/browser-shims`): what the page
 *   bundles of the package needs them, and the packages they name are installed here.
 */

import { join } from 'node:path';
import { browserShims } from '@istalang/ista/browser-shims';
import { pageFiles } from '@istalang/ista/playground';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vite';
import { pageOutputs } from './build/page-outputs.ts';
import { sharedEntries, sharedModules } from './build/shared-modules.ts';

const workspace = import.meta.dirname;

/** Where the built page ships from, in the package. */
const builtPage = join(workspace, '..', 'dist', 'playground-page');

const stylesheet = /\.css$/u;

/** The page's one stylesheet at its fixed name; any other asset keeps its own. */
function nameOfAsset({ names }: { readonly names: readonly string[] }): string {
  return names.some((name) => stylesheet.test(name)) ? pageFiles.stylesheet : '[name][extname]';
}

/** The config serving and building the page. */
export const pageConfig: UserConfig = {
  root: workspace,
  base: './',
  plugins: [react(), tailwindcss(), sharedModules(), pageOutputs()],
  resolve: { alias: browserShims.alias },
  define: browserShims.define,
  build: {
    outDir: builtPage,
    emptyOutDir: true,
    rolldownOptions: {
      input: { page: join(workspace, 'index.html'), ...sharedEntries },
      // A shared module's entry is imported by a panel, by its export names: an app's build
      // would drop them, nothing in the page importing through the entry.
      preserveEntrySignatures: 'exports-only',
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name].js',
        assetFileNames: nameOfAsset,
      },
    },
  },
};

export default defineConfig(pageConfig);
