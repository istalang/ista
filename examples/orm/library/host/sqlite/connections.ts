/**
 * SQLite as a driver over any engine of it that is synchronous: Node's own (driver.ts) and the WebAssembly build
 * (../sqlite-wasm/driver.ts). An engine opens databases and reads its own errors; everything a driver promises is here.
 *
 * - **A connection each.** Every caller gets a connection of its own, closed when let go of: what
 *   one sets (`pragma foreign_keys`) reaches no other.
 * - **Writers of this process take turns.** An engine is synchronous, so a second `begin` waiting
 *   for the lock would stop the event loop, and with it the transaction holding it, until the
 *   timeout. Here it waits for its turn as a promise. A program makes one driver per database for that.
 * - **A writer of another process is waited for by asking again,** for as long as `timeout` says, so the event loop goes
 *   on meanwhile. The engine's own wait, which stops it, is left to the short locks no `begin` meets.
 * - `begin immediate` takes the write lock at once: a transaction that read first and wrote later
 *   could fail halfway for a write another made in between.
 */

import type { Cell, Connection, Driver, StatementResult } from '../driver.ts';
import {
  attempted,
  type ConstraintKind,
  DriverError,
  type Lost,
  letGoOf,
  type Refusal,
} from '../failures.ts';

/** A cell as SQLite takes one: it has no boolean, and Ista sends 0 or 1. */
export type SqliteCell = Exclude<Cell, boolean>;

/** One open database of an engine. */
export interface SqliteDatabase {
  readonly isOpen: () => boolean;
  readonly isTransaction: () => boolean;
  /** Runs statements that give nothing. */
  readonly exec: (sql: string) => void;
  /**
   * How long a statement of this connection waits inside the engine for another's lock, in milliseconds. The engine's
   * to say how, and whether at all: one whose connections share a thread can never be let through while it waits.
   */
  readonly setLockWait: (milliseconds: number) => void;
  /**
   * Runs the first statement of `text`, every integer read as a bigint, once `accept` took the text after it: an
   * engine takes the first statement of a text and says nothing of the rest.
   */
  readonly run: (
    text: string,
    parameters: readonly SqliteCell[],
    accept: (rest: string) => void,
  ) => StatementResult;
  readonly close: () => void;
}

/** An error of SQLite's, as an engine reads its own. */
interface SqliteFault {
  /** The extended result code, whose low byte is the primary one. */
  readonly errcode: number;
  readonly message: string;
}

/** A synchronous build of SQLite. */
export interface SqliteEngine {
  /** A new connection to the driver's database, its foreign keys enforced, its own wait for a lock `timeout`. */
  readonly open: (timeout: number) => SqliteDatabase;
  /** What `error` is, where it is SQLite's. */
  readonly faultOf: (error: unknown) => SqliteFault | undefined;
}

export interface SqliteOptions {
  /** How long a write waits for one of another process, in milliseconds. */
  readonly timeout?: number;
}

const defaultTimeout = 5000;
/** How long a write waits before it asks again whether another process is done, in milliseconds. */
const askedAgainAfter = 10;

const delay = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** The driver of the database `engine` opens. */
export function sqliteDriverOver(
  engine: SqliteEngine,
  { timeout = defaultTimeout }: SqliteOptions = {},
): Driver {
  const turns = turnsOf();
  const open = new Set<Connection>();
  const refusalOf = refusalReader(engine);
  return {
    dialect: 'SQLite',
    connect: () =>
      attempted('unavailable', refusalOf, () => {
        const connection = connectionOver(engine.open(timeout), {
          turns,
          timeout,
          refusalOf,
          released: () => open.delete(connection),
        });
        open.add(connection);
        return connection;
      }),
    close: async () => {
      await Promise.all([...open].map((connection) => connection.release()));
    },
  };
}

type Turns = ReturnType<typeof turnsOf>;

/** Turns taken one after another: `next` settles with what ends the caller's once it is theirs. */
function turnsOf() {
  let last = Promise.resolve();
  return {
    next: async (): Promise<() => void> => {
      const before = last;
      const { promise, resolve } = Promise.withResolvers<void>();
      last = promise;
      await before;
      return resolve;
    },
  };
}

type RefusalOf = (error: unknown) => Refusal | undefined;

interface ConnectionOptions {
  readonly turns: Turns;
  readonly timeout: number;
  readonly refusalOf: RefusalOf;
  readonly released: () => void;
}

/** Whether it took the lock every writer needs, which another process may hold now. */
function takesLock(database: SqliteDatabase, timeout: number, refusalOf: RefusalOf): boolean {
  if (!database.isOpen()) {
    throw letGoOf();
  }
  database.setLockWait(0);
  try {
    database.exec('begin immediate');
    return true;
  } catch (error) {
    if (refusalOf(error)?.kind === 'busy') {
      return false;
    }
    throw error;
  } finally {
    database.setLockWait(timeout);
  }
}

/** Begins a transaction once no other process holds the lock, asking until the time `last`. */
async function begun(
  database: SqliteDatabase,
  { timeout, refusalOf }: Pick<ConnectionOptions, 'timeout' | 'refusalOf'>,
  last = performance.now() + timeout,
): Promise<void> {
  if (takesLock(database, timeout, refusalOf)) {
    return;
  }
  if (performance.now() >= last) {
    throw new DriverError({ kind: 'busy' });
  }
  await delay(askedAgainAfter);
  await begun(database, { timeout, refusalOf }, last);
}

/** What may follow a statement: white space, comments and `;`. */
const nothing = /^(?:[\s;]|--[^\n]*(?:\n|$)|\/\*(?:[^*]|\*(?!\/))*\*\/)*$/u;

/**
 * `text`, refused where it holds no statement: an engine has its own way to refuse one, neither an error of SQLite's,
 * so it is refused here, as the statement's own, before either is asked.
 */
function stated(text: string): string {
  if (nothing.test(text)) {
    throw new DriverError({ kind: 'invalid', message: 'It holds no statement' });
  }
  return text;
}

function alone(rest: string): void {
  if (!nothing.test(rest)) {
    throw new DriverError({
      kind: 'invalid',
      message: 'It holds more than one statement: each is run by itself',
    });
  }
}

function connectionOver(
  database: SqliteDatabase,
  { turns, timeout, refusalOf, released }: ConnectionOptions,
): Connection {
  let endTurn: (() => void) | undefined;
  const ended = () => {
    endTurn?.();
    endTurn = undefined;
  };
  const rollback = () => {
    try {
      if (database.isTransaction()) {
        database.exec('rollback');
      }
    } finally {
      ended();
    }
  };
  /** Each thing asked of the connection, refused once it was let go of. */
  const asked = <Given>(lost: Lost, work: () => Given | Promise<Given>) =>
    attempted(lost, refusalOf, () => {
      if (!database.isOpen()) {
        throw letGoOf();
      }
      return work();
    });
  return {
    execute: (text, parameters) =>
      asked('unavailable', () =>
        database.run(stated(text), parameters as readonly SqliteCell[], alone),
      ),
    begin: async () => {
      // Its own from here on: whatever ends the connection ends the turn.
      endTurn = await turns.next();
      try {
        await attempted('unavailable', refusalOf, () => begun(database, { timeout, refusalOf }));
      } catch (error) {
        ended();
        throw error;
      }
    },
    commit: async () => {
      await asked('uncertain', () => database.exec('commit'));
      ended();
    },
    release: () =>
      attempted('unavailable', refusalOf, () => {
        if (!database.isOpen()) {
          return;
        }
        released();
        try {
          rollback();
        } finally {
          database.close();
        }
      }),
  };
}

/** How many extended result codes each primary one has room for (sqlite.org/rescode.html). */
const extendedCodes = 256;

/**
 * What a primary result code comes to. Any other says that the file, not the statement, is the
 * trouble: it is read-only, full, locked away or damaged.
 */
const kindOfCode: Readonly<Record<number, 'constraint' | 'busy' | 'invalid'>> = {
  1: 'invalid', // SQL it can't read, or naming what isn't there
  5: 'busy', // busy
  6: 'busy', // locked
  18: 'invalid', // a value too big
  19: 'constraint',
  20: 'invalid', // a value of another type
  25: 'invalid', // a parameter that isn't there
};

/** The constraint an extended result code names. */
const constraintOfCode: Readonly<Record<number, ConstraintKind>> = {
  275: 'check',
  787: 'foreignKey',
  1299: 'notNull',
  1555: 'unique', // the primary key
  2067: 'unique',
  2579: 'unique', // the row id
};

const refusalReader =
  ({ faultOf }: SqliteEngine): RefusalOf =>
  (error) => {
    const fault = faultOf(error);
    if (fault === undefined) {
      return;
    }
    const { errcode, message } = fault;
    return {
      kind: kindOfCode[errcode % extendedCodes],
      message,
      constraint: constraintOfCode[errcode],
      // `UNIQUE constraint failed: users.mail`; a foreign key's names nothing.
      name: message.split(': ').slice(1).join(': '),
    };
  };
