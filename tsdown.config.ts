/**
 * The package build: JavaScript per source module, with std `.ista` sources compiled in as text
 * (scripts/ista-text-plugin.ts). Module structure is kept under the same root as `src`, not
 * flattened into one bundle, so code that locates a file relative to itself (the CLI reading the
 * package manifest) finds it at the same relative place in `dist`.
 *
 * Each subpath export (`@istalang/ista/runtime`, …) is an entry here, read from package.json
 * (scripts/package-exports.ts), beside the `ista` executable. Its
 * declarations come from TypeScript itself (tsconfig.declarations.json, run by `npm run build`):
 * tsdown's declaration plugin needs either TypeScript's JS API, which TypeScript 7 doesn't have, or
 * code whose exported types are all written out, which the definition layer's schemas aren't.
 *
 * A standalone build's text (`ista build --standalone`) is built into `dist/bundles`, one bundle
 * of the runtime library and everything it imports.
 *
 * The VS Code client is built beside the package, into its extension folder. VS Code loads an
 * extension with `require` and installs it from that folder alone, with no node_modules, so the
 * client is one CommonJS bundle of everything it imports except `vscode`, which the editor
 * provides.
 */

import { defineConfig } from 'tsdown';
import { istaTextPlugin } from './scripts/ista-text-plugin.ts';
import { exportSources } from './scripts/package-exports.ts';

export default defineConfig([
  {
    entry: [
      'src/cli/main.ts',
      // Each a worker thread's entry, started by its file (src/cli/commands/side-runs/worker-runner.ts).
      'src/cli/commands/side-runs/supervisor.ts',
      'src/cli/commands/side-runs/runner.ts',
      // A playground runner's thread, started by its file (src/playground/runner/thread-runner.ts).
      'src/playground/runner/runner-entry.ts',
      ...exportSources().values(),
    ],
    root: 'src',
    outDir: 'dist',
    format: 'esm',
    platform: 'node',
    unbundle: true,
    fixedExtension: false,
    dts: false,
    sourcemap: true,
    plugins: [istaTextPlugin()],
  },
  {
    // What a standalone build is made of (src/live/standalone.ts): the runtime library in one
    // text, importing nothing but Node's own modules. It lies in the package's `dist`, which the
    // build above empties as it starts, so this one leaves the folder as it is.
    entry: { standalone: 'src/live/standalone.ts' },
    outDir: 'dist/bundles',
    clean: false,
    format: 'esm',
    platform: 'node',
    dts: false,
    minify: true,
    plugins: [istaTextPlugin()],
    deps: { alwaysBundle: () => true, onlyBundle: false },
  },
  {
    entry: { extension: 'src/editor/vscode-client/extension.ts' },
    outDir: '.vscode/extensions/ista/dist',
    format: 'cjs',
    platform: 'node',
    // VS Code 1.91, the oldest the client library supports, runs extensions on Node 20.
    target: 'node20',
    dts: false,
    deps: {
      neverBundle: ['vscode'],
      alwaysBundle: (id) => id !== 'vscode',
      onlyBundle: false,
    },
  },
]);
