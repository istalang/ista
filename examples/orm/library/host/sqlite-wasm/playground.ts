/**
 * The library's externs for a program a page runs: SQLite's WebAssembly build over a database in memory, with the
 * playground part that shows it (../playground/database.ts). A new runner loads this module anew, so its database is
 * empty at every clean start.
 */

import { playgroundDatabase } from '../playground/database.ts';
import { memoryDriver } from './driver.ts';

const { externs, playground: part } = playgroundDatabase(await memoryDriver());

export const playground = part;
export default externs;
