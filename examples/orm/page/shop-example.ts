/**
 * The shop as an example of a page's playground (page.tsx): its playground program in the editor, and around it the
 * files a build of it reads, the shop's own and the library's it links, each as the checkout holds it. Its host is the
 * library's for a page: SQLite's WebAssembly build over a database in memory (library/host/sqlite-wasm/playground.ts).
 *
 * The files are taken whole, by pattern: a module added to the shop or the library is the example's too.
 */

import type { Example } from 'ista-playground/web/examples';
import program from '../shop/playground.ista?raw';

/** Every Ista file of the two packages, by its path from this folder; the tests' aside. */
const sources: Readonly<Record<string, string>> = import.meta.glob(
  ['../shop/**/*.ista', '../library/**/*.ista', '!**/*.test.ista'],
  { query: '?raw', import: 'default', eager: true },
);

const shopFolder = '../shop/';

/** The path of `file` from the shop's folder, the project's root. */
const fromShop = (file: string) =>
  file.startsWith(shopFolder) ? file.slice(shopFolder.length) : file;

/** Where the page's bundle holds the library's host module and its panel. */
export const address = {
  host: 'orm:/host/sqlite-wasm/playground.ts',
  panel: 'orm:/host/playground/database-panel.tsx',
} as const;

/** The path the shop mounts the library at (shop/package.ista). */
const library = '/lib/orm';

export const shop: Example = {
  id: 'shop',
  title: 'Shop',
  introduction:
    'A purchase on a database in this page: the migrations are applied, the shop is stocked, and an order is written once it is paid. The Database panel shows the tables, the statements and the schema.',
  text: program,
  hosts: [],
  linked: { [library]: [address.host] },
  files: Object.fromEntries(Object.entries(sources).map(([file, text]) => [fromShop(file), text])),
};
