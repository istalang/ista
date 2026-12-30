/**
 * SQLite as a driver, over Node's own `node:sqlite`, so it needs no package: the engine of connections.ts that is a
 * file on disk.
 *
 * - In WAL mode a read waits for no writer.
 * - Integers are read as bigints, exact to 64 bits.
 */

import { DatabaseSync, type StatementResultingChanges } from 'node:sqlite';
import type { Cell, Driver } from '../driver.ts';
import {
  type SqliteDatabase,
  type SqliteEngine,
  type SqliteOptions,
  sqliteDriverOver,
} from './connections.ts';

/** The database in the file at `path`, made if missing. */
export function sqliteDriver(path: string, options: SqliteOptions = {}): Driver {
  if (path === '' || path === ':memory:') {
    // Each connection would open a database of its own.
    throw new Error('The SQLite driver needs a file: a database in memory has one connection.');
  }
  return sqliteDriverOver(fileEngine(path), options);
}

function fileEngine(path: string): SqliteEngine {
  return {
    open: (timeout) => {
      const database = new DatabaseSync(path, { timeout, enableForeignKeyConstraints: true });
      database.exec('pragma journal_mode = wal');
      return opened(database);
    },
    faultOf: (error) =>
      isSqliteError(error) ? { errcode: error.errcode, message: error.message } : undefined,
  };
}

function opened(database: DatabaseSync): SqliteDatabase {
  return {
    isOpen: () => database.isOpen,
    isTransaction: () => database.isTransaction,
    exec: (sql) => database.exec(sql),
    setLockWait: (milliseconds) => database.exec(`pragma busy_timeout = ${milliseconds}`),
    run: (text, parameters, accept) => {
      const statement = database.prepare(text);
      accept(text.slice(statement.sourceSQL.length));
      statement.setReadBigInts(true);
      if (statement.columns().length === 0) {
        const { changes }: StatementResultingChanges = statement.run(...parameters);
        return { rows: [], changed: Number(changes) };
      }
      statement.setReturnArrays(true);
      const rows = statement.all(...parameters) as unknown as readonly (readonly Cell[])[];
      return { rows, changed: rows.length };
    },
    close: () => database.close(),
  };
}

interface SqliteError extends Error {
  /** SQLite's extended result code. */
  readonly errcode: number;
}

const isSqliteError = (error: unknown): error is SqliteError =>
  error instanceof Error && 'code' in error && error.code === 'ERR_SQLITE_ERROR';
