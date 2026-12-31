/**
 * Monaco as the page bundles it: the editor and its language-server client, with none of the
 * languages Monaco's own entry brings.
 *
 * `monaco-editor` registers every language it knows as it is imported, four of them with a
 * worker of their own (TypeScript's alone weighs 7 MB), and the page's editor is of one
 * language, coloured and served by the language server. So the page's imports of
 * `monaco-editor` are led to the two modules they use: the editor's API, and the client, whose
 * module registers the editor's own features.
 *
 * Rejected: importing those two by path in the sources. The client's module is no export of the
 * package, so its types are the entry's alone, which the sources go on importing.
 */

import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

const named = 'monaco-editor';
const resolved = '\0editor-alone';

/** Leads the page's imports of `monaco-editor` to its editor and its language client alone. */
export function editorAlone(): Plugin {
  const entry = createRequire(import.meta.url).resolve(named);
  const root = join(dirname(entry), '..', '..');
  const api = join(root, 'esm', 'vs', 'editor', 'editor.api.js');
  const client = join(root, 'esm', 'external', 'monaco-lsp-client', 'out', 'index.js');
  return {
    name: 'ista-playground-editor-alone',
    enforce: 'pre',
    resolveId: (source) => (source === named ? resolved : undefined),
    load: (id) =>
      id === resolved
        ? `export * from ${JSON.stringify(api)};\nimport * as lsp from ${JSON.stringify(client)};\nexport { lsp };\n`
        : undefined,
  };
}
