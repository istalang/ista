/**
 * The library's externs for a program `ista dev` runs: Node's own SQLite over a scratch file, with the playground part
 * that shows it (../playground/database.ts). A program's manifest lists this file in place of environment.ts.
 *
 * The file is in the folder the playground gives its stand-ins (`Base.scratch`): empty at every clean start, apart
 * from any other project's, and removed by the playground when it ends. So this module names no path of the
 * machine's and removes nothing.
 */

import { join } from 'node:path';
import { playgroundDatabase } from '../playground/database.ts';
import { sqliteDriver } from './driver.ts';

const { externs, playground: part } = playgroundDatabase({
  opened: (scratch) => {
    if (scratch === undefined) {
      throw new Error(
        'This database is a file in the folder a playground gives: run the program with `ista dev`.',
      );
    }
    return sqliteDriver(join(scratch(), 'main.db'));
  },
  panel: '../playground/database-panel.tsx',
});

export const playground = part;
export default externs;
