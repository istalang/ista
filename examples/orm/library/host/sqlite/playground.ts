/**
 * The library's externs for a program `ista dev` runs: Node's own SQLite over a scratch file, with the playground part
 * that shows it (../playground/database.ts). A program's manifest lists this file in place of environment.ts.
 *
 * - **Empty at every clean start:** a new runner loads this module anew, and it begins by deleting the file.
 * - **One file per `ista dev`,** named by its process in the system's folder for temporary files, so two projects
 *   open at once share none, and nothing is written into the project. Rejected: a new folder per start, which a
 *   runner that is killed never removes.
 */

import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { playgroundDatabase } from '../playground/database.ts';
import { sqliteDriver } from './driver.ts';

const scratch = join(tmpdir(), `ista-playground-${process.pid}.db`);
// The database's own files beside it, in WAL mode.
for (const file of [scratch, `${scratch}-wal`, `${scratch}-shm`]) {
  rmSync(file, { force: true });
}

const { externs, playground: part } = playgroundDatabase(sqliteDriver(scratch));

export const playground = part;
export default externs;
