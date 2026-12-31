/**
 * The library's externs for a program `ista dev` runs: Node's own SQLite over a scratch file, with the playground part
 * that shows it (../playground/database.ts). A program's manifest lists this file in place of environment.ts.
 *
 * - **The file is in the folder the playground gives its stand-ins** (`Base.scratch`): empty at every clean start,
 *   apart from any other project's, and removed by the playground when it ends. So this module names no path of the
 *   machine's and removes nothing.
 * - **Run with no playground, the database is in memory,** as a page's is (../sqlite-wasm/driver.ts): `ista run` and a
 *   test of the program connect nothing, so nothing gives a folder, and a scratch database lasts one run either way.
 *   Node's own SQLite keeps one in memory for a single connection, where the library takes several. Loaded only
 *   then, so `ista dev` loads no WebAssembly.
 */

import { join } from 'node:path';
import type { Driver } from '../driver.ts';
import { playgroundDatabase } from '../playground/database.ts';
import { sqliteDriver } from './driver.ts';

/** A database in memory, made as it is first connected to. */
function memoryDatabase(): Driver {
  let made: Promise<Driver> | undefined;
  const driver = () => {
    made ??= import('../sqlite-wasm/driver.ts').then(({ memoryDriver }) => memoryDriver());
    return made;
  };
  return {
    dialect: 'SQLite',
    connect: async () => (await driver()).connect(),
    close: async () => (await made)?.close(),
  };
}

const { externs, playground: part } = playgroundDatabase({
  opened: (scratch) =>
    scratch === undefined ? memoryDatabase() : sqliteDriver(join(scratch(), 'main.db')),
  panels: {
    list: '../playground/databases-panel.tsx',
    database: '../playground/database-panel.tsx',
  },
});

export const playground = part;
export default externs;
