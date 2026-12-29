/**
 * What a panel shares with the page (docs/work/playground/contracts.md §6): React and the kit,
 * each one instance on a page. `ista dev` bundles a panel with these left out, and the page's
 * import map leads each name to the page's own file of it.
 *
 * - **Each is an entry of the page's build,** so its file has a fixed name and the page's own
 *   code reaches the same module through it: nothing is bundled twice.
 * - **React is CommonJS,** whose export names a bundler cannot read off its source, so its
 *   entries are written here, one export a name, from the names the installed React has.
 */

import { createRequire } from 'node:module';
import type { Plugin } from 'vite';

const kit = '@istalang/ista/playground/kit';

/** Each shared module, to the name of the page's file of it. */
export const sharedFiles = {
  react: 'react',
  'react/jsx-runtime': 'react-jsx-runtime',
  'react-dom': 'react-dom',
  [kit]: 'kit',
} as const;

/** The shared modules that are the workspace's own source, each at its entry. */
const ownEntries: Readonly<Record<string, string>> = { [sharedFiles[kit]]: 'kit/kit.ts' };

const prefix = '\0shared:';
const require = createRequire(import.meta.url);

/** The export names of the installed CommonJS module `name`, its default left out. */
export const exportNamesOf = (name: string): readonly string[] =>
  Object.keys(require(name) as object).filter((exported) => exported !== 'default');

/** The shared modules written here: every one but the workspace's own. */
const written = Object.entries(sharedFiles).filter(([, file]) => !(file in ownEntries));

/** The build's entries of the shared modules, by the name of each one's file. */
export const sharedEntries: Readonly<Record<string, string>> = {
  ...ownEntries,
  ...Object.fromEntries(written.map(([name, file]) => [file, `${prefix}${name}`])),
};

/** Writes each CommonJS shared module's entry: its names as exports of an ES module. */
export function sharedModules(): Plugin {
  return {
    name: 'ista-playground-shared-modules',
    resolveId: (id) => (id.startsWith(prefix) ? id : undefined),
    load(id) {
      if (!id.startsWith(prefix)) {
        return;
      }
      const name = id.slice(prefix.length);
      const names = exportNamesOf(name).join(', ');
      return `import shared from ${JSON.stringify(name)};\nexport default shared;\nexport const { ${names} } = shared;\n`;
    },
  };
}
