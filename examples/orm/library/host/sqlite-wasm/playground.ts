/**
 * The library's externs for a program a page runs: SQLite's WebAssembly build over a database in memory, with the
 * playground part that shows it (../playground/database.ts). A new runner loads this module anew, so its database is
 * empty at every clean start.
 */

import { playgroundDatabase } from '../playground/database.ts';
import { memoryDriver } from './driver.ts';

// Made as the module loads: `connect` can't wait for it.
const driver = await memoryDriver();

const { externs, playground: part } = playgroundDatabase({
  opened: () => driver,
  panels: {
    list: '../playground/databases-panel.tsx',
    database: '../playground/database-panel.tsx',
  },
});

export const playground = part;
export default externs;
