/**
 * The playground page's dev server and build.
 *
 * - **Built into the package:** the build goes straight to the package's `dist/playground/`, the
 *   one place it ships from, so no step copies it and no second copy goes stale. The package's own
 *   build empties `dist` as it starts, so the root's `npm run build` runs this one after it.
 * - **Fixed file names** (`page.js`, `page.css`): `ista dev` serves the page by them, and a hash
 *   would have to be told to it. One stylesheet: every style asset is `page.css`.
 * - **A relative base:** `ista dev` serves the page below a path of its own choosing.
 * - **The browser shims** are the package's own (`@istalang/ista/browser-shims`): what the page
 *   bundles of the package needs them, and the packages they name are installed here.
 */

import { join } from 'node:path';
import { browserShims } from '@istalang/ista/browser-shims';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vite';
import { pageOutputs } from './page-outputs.ts';

const workspace = import.meta.dirname;

/** Where the built page ships from, in the package. */
const builtPage = join(workspace, '..', 'dist', 'playground');

/** The config serving and building the page. */
export const pageConfig: UserConfig = {
  root: workspace,
  base: './',
  plugins: [react(), tailwindcss(), pageOutputs()],
  resolve: { alias: browserShims.alias },
  define: browserShims.define,
  build: {
    outDir: builtPage,
    emptyOutDir: true,
    rolldownOptions: {
      output: { entryFileNames: 'page.js', assetFileNames: 'page[extname]' },
    },
  },
};

export default defineConfig(pageConfig);
