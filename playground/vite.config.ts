/**
 * The playground page's dev server and build.
 *
 * - **Built into the package:** the build goes straight to the package's `dist/playground-page/`, the
 *   one place it ships from, so no step copies it and no second copy goes stale. The package's own
 *   build empties `dist` as it starts, so the root's `npm run build` runs this one after it.
 * - **Fixed file names** (`page.js`, `page.css`): `ista dev` serves the page by them, and a hash
 *   would have to be told to it. The page's stylesheet is `page.css`, which `ista dev` compiles
 *   anew over a panel's classes; the editor's is its own file, served as built. Any other asset
 *   keeps its own name.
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
import { editorAlone } from './build/editor-alone.ts';
import { pageOutputs } from './build/page-outputs.ts';
import { sharedEntries, sharedModules } from './build/shared-modules.ts';

const workspace = import.meta.dirname;

/** Where the built page ships from, in the package. */
const builtPage = join(workspace, '..', 'dist', 'playground-page');

/** The editor's chunk, and so its stylesheet's name. */
const editor = 'editor';
const editorModules = /[\\/]node_modules[\\/]monaco-editor[\\/]/u;
const stylesheet = /\.css$/u;

/**
 * The page's own stylesheet at its fixed name; any other asset keeps its own, the editor's
 * stylesheet among them.
 */
function nameOfAsset({ names }: { readonly names: readonly string[] }): string {
  const isPages = names.some((name) => stylesheet.test(name) && name !== `${editor}.css`);
  return isPages ? pageFiles.stylesheet : '[name][extname]';
}

/** The config serving and building the page. */
export const pageConfig: UserConfig = {
  root: workspace,
  base: './',
  plugins: [react(), tailwindcss(), sharedModules(), editorAlone(), pageOutputs()],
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
        // The editor in a chunk of its own, so its stylesheet is a file of its own: `ista dev`
        // compiles the page's (`page.css`) itself, and would serve none of the editor's in it.
        codeSplitting: { groups: [{ name: editor, test: editorModules }] },
      },
    },
  },
};

export default defineConfig(pageConfig);
