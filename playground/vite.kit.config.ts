/**
 * The kit as a library: what `@istalang/ista/playground/kit` is to whoever imports it by name, a
 * plug-in's own tests and a shell's bundle alike.
 *
 * - **Apart from the page's build,** whose file of the kit carries the page's React: an importer
 *   brings its own React, so here React and the package are left to it. What else the kit is
 *   built on is bundled, so the package gains no dependency.
 * - **Into the page's folder,** after the page's build, which empties it: the package ships the
 *   workspace's whole output from one place.
 * - Its styles are no part of it: the classes it uses are Tailwind's, built by whoever builds the
 *   page's stylesheet (`ista dev`, a shell).
 */

import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const workspace = import.meta.dirname;

/** What an importer of the kit brings itself. */
const theirs = /^(?:react|react-dom|@istalang\/ista)(?:\/.*)?$/u;

export default defineConfig({
  root: workspace,
  plugins: [react()],
  build: {
    outDir: join(workspace, '..', 'dist', 'playground-page', 'library'),
    emptyOutDir: true,
    lib: { entry: join(workspace, 'kit', 'kit.ts'), formats: ['es'], fileName: 'kit' },
    rolldownOptions: { external: theirs },
  },
});
