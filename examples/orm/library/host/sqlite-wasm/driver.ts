/**
 * SQLite as a driver over its WebAssembly build (`@sqlite.org/sqlite-wasm`), for where there is no Node: a page's
 * worker. The engine of ../sqlite/connections.ts that is a database in memory.
 *
 * - **One database in memory, a connection each.** SQLite's `memdb` file system shares a database named with a leading
 *   `/` among the connections of its process, so every caller has its own connection and transaction, as on a file.
 *   Rejected: one connection shared by all, whose transactions would be one.
 * - **A read waits for a writer here,** where a file in WAL mode lets it through: `memdb` has no such mode. It is
 *   refused as busy, as a database that takes one user at a time refuses.
 * - **No statement waits inside the engine for a lock:** every connection is of this one thread, so whoever holds the
 *   lock could not let go of it meanwhile, and the wait would only stop the thread until it gave up. A `begin` still
 *   waits its turn, as a promise (../sqlite/connections.ts).
 * - The module is loaded once and kept: it is the same for every database.
 */

import sqlite3InitModule, { type Database, type Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import type { Cell, Driver, StatementResult } from '../driver.ts';
import {
  type SqliteCell,
  type SqliteDatabase,
  type SqliteEngine,
  type SqliteOptions,
  sqliteDriverOver,
} from '../sqlite/connections.ts';

let loaded: Promise<Sqlite3Static> | undefined;

const quiet = () => undefined;

/**
 * The build, loaded once. It prints nothing of its own: it would write every refused statement to the console, which a
 * driver gives its caller as a failure instead. The global is the one way the build takes that (its `sqlite3ApiConfig`).
 */
function sqlite(): Promise<Sqlite3Static> {
  Object.assign(globalThis, { sqlite3ApiConfig: { warn: quiet, error: quiet } });
  loaded ??= sqlite3InitModule();
  return loaded;
}

let made = 0;

/** A new database in memory, which lives as long as a connection to it does. */
export async function memoryDriver(options: SqliteOptions = {}): Promise<Driver> {
  made += 1;
  return sqliteDriverOver(memoryEngine(await sqlite(), `/memory-${made}`), options);
}

function memoryEngine(sqlite3: Sqlite3Static, name: string): SqliteEngine {
  // One connection the driver never gives away keeps the database, which goes with its last.
  const kept = new sqlite3.oo1.DB(`file:${name}?vfs=memdb`, 'c');
  return {
    open: () => {
      const database = new sqlite3.oo1.DB(kept.filename, 'c');
      database.exec('pragma foreign_keys = on; pragma busy_timeout = 0');
      return opened(sqlite3, database);
    },
    faultOf: (error) =>
      error instanceof sqlite3.SQLite3Error
        ? { errcode: extendedCodeOf(error), message: wordsOf(error.message) }
        : undefined,
  };
}

/** The extended result code the build put on an error, where it did; else its primary one. */
const extendedCodeOf = (error: { readonly resultCode: number; readonly extended?: number }) =>
  error.extended ?? error.resultCode;

const ownWords = /^SQLITE_\w+: sqlite3 result code \d+: /u;

/** An error's message as SQLite wrote it, without the build's own words before it. */
const wordsOf = (message: string) => message.replace(ownWords, '');

function opened(sqlite3: Sqlite3Static, database: Database): SqliteDatabase {
  const { capi } = sqlite3;
  /** What throws as the engine's own error, with the extended code its database holds. */
  const coded = <Given>(work: () => Given): Given => {
    try {
      return work();
    } catch (error) {
      if (error instanceof sqlite3.SQLite3Error && database.isOpen()) {
        // None where the build refused what it was given before asking SQLite (a parameter with no place): its own
        // code for that stands, which says the statement is the trouble.
        const extended = capi.sqlite3_extended_errcode(database);
        if (extended !== capi.SQLITE_OK) {
          Object.assign(error, { extended });
        }
      }
      throw error;
    }
  };
  return {
    isOpen: () => database.isOpen(),
    isTransaction: () => capi.sqlite3_get_autocommit(database) === 0,
    exec: (sql) => coded(() => database.exec(sql)),
    // Never any (the banner): `open` set none, and none is ever set.
    setLockWait: () => undefined,
    run: (text, parameters, accept) =>
      coded(() => {
        const statement = database.prepare(text);
        try {
          accept(text.slice(capi.sqlite3_sql(statement).length));
          parameters.forEach((parameter, at) => {
            bound(sqlite3, database, { statement, place: at + 1 }, parameter);
          });
          return ran(sqlite3, database, statement);
        } finally {
          statement.finalize();
        }
      }),
    close: () => database.close(),
  };
}

type Statement = ReturnType<Database['prepare']>;

/**
 * Binds `cell` as the parameter `place` of `statement`: a number as a float, a whole one too. The build's own `bind`
 * takes a whole number for an integer, so `3.0 / 2` would be 1 here and 1.5 on Node's SQLite; an integer is a bigint.
 */
function bound(
  { capi }: Sqlite3Static,
  database: Database,
  { statement, place }: { readonly statement: Statement; readonly place: number },
  cell: SqliteCell,
): void {
  if (typeof cell === 'number') {
    // A place the statement hasn't is the database's error, as it is the build's own `bind`'s.
    database.checkRc(capi.sqlite3_bind_double(statement, place, cell));
  } else {
    statement.bind(place, cell);
  }
}

function ran(sqlite3: Sqlite3Static, database: Database, statement: Statement): StatementResult {
  if (statement.columnCount === 0) {
    statement.step();
    return { rows: [], changed: database.changes() };
  }
  const rows: Cell[][] = [];
  while (statement.step()) {
    rows.push(
      Array.from({ length: statement.columnCount }, (_, at) => cellAt(sqlite3, statement, at)),
    );
  }
  return { rows, changed: rows.length };
}

/** The cell of the row a statement stands at: an integer exact to 64 bits, a float a number. */
function cellAt({ capi }: Sqlite3Static, statement: Statement, at: number): Cell {
  switch (capi.sqlite3_column_type(statement, at)) {
    case capi.SQLITE_NULL:
      return null;
    case capi.SQLITE_INTEGER:
      return capi.sqlite3_column_int64(statement, at);
    case capi.SQLITE_FLOAT:
      return capi.sqlite3_column_double(statement, at);
    default:
      return capi.sqlite3_column_text(statement, at);
  }
}
