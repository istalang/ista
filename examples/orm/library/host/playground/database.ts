/**
 * The library's playground part (docs/arch/playground-plugins.md): a program's database as a stand-in, over any
 * driver, so one part serves a scratch file under `ista dev` (../sqlite/playground.ts) and a database in memory in a
 * page (../sqlite-wasm/playground.ts). It names no database: what differs is the driver its host file gives.
 *
 * - **The externs are the library's own** (../database.ts), heard as they settle: a statement is described by its SQL
 *   and what it gave, and the state is read again. Nothing is added to a driver for it. Every other extern (a
 *   connection, a transaction's bounds) is the library's plumbing, described as quiet: a program wrote none of them.
 * - **Tables are read from the database's catalog,** by the SQL the library itself asks it with
 *   (sql/catalogs.ista, a constant of the build's interface), and rows by plain `select`s every dialect reads; the
 *   schema is the program's own `Schema` constant. So the part holds no SQL of one database.
 * - **Read on a connection of its own,** after each of the program's calls. A database that takes one user at a time
 *   refuses the read while a transaction is open: what was published then stands, and the call that ends the
 *   transaction is read after as any other.
 * - **The first page of every table is published,** so a panel shows it after the run ended, when nothing more can be
 *   asked; another page is a command's answer, never published.
 */

import { type Base, counted, type PlaygroundPart } from '@istalang/ista/playground';
import { type Databases, databaseExterns } from '../database.ts';
import type { Cell, Connection, Driver } from '../driver.ts';
import { DriverError } from '../failures.ts';
import { type CatalogSql, catalogOf, isExecute, tablesDeclared } from './discovered.ts';
import {
  type CellShown,
  type ColumnShown,
  type DatabaseState,
  pageSize,
  type RowsAsked,
  type RowsPage,
  type TableShown,
} from './shown.ts';

type Externs = ReturnType<typeof databaseExterns>;
type HostCall = Parameters<Base['describe']>[0];

/** The library's externs over `driver` as the program's database, and the playground part that shows it. */
export function playgroundDatabase(driver: Driver): {
  readonly externs: Externs;
  readonly playground: PlaygroundPart;
} {
  const databases: Databases = { main: driver };
  let connected: { readonly base: Base; readonly catalog: CatalogSql | undefined } | undefined;
  const reading = latest(async () => {
    if (connected !== undefined) {
      const { base, catalog } = connected;
      const read = await tablesRead(driver, catalog);
      // Busy: what was published stands until the call that ends the transaction is heard.
      if (read !== undefined) {
        base.publish({
          dialect: driver.dialect,
          declared: tablesDeclared(base.manifest),
          ...read,
        } satisfies DatabaseState);
      }
    }
  });
  return {
    externs: heard(databaseExterns(databases), {
      asked: (key, arguments_, call) => {
        connected?.base.describe(
          call,
          isExecute(key)
            ? { title: String(arguments_[1]), noun: 'statement', panel: panelId }
            : { quiet: true },
        );
      },
      settled: (key, call, outcome, took) => {
        if (isExecute(key)) {
          connected?.base.describe(call, { result: `${resultWords(outcome)}, ${tookWords(took)}` });
        }
        reading.again();
      },
    }),
    playground: {
      id: 'database',
      summary: 'A scratch database: it starts empty and holds only what the program wrote.',
      connect: (base) => {
        connected = { base, catalog: catalogOf(base.manifest, driver.dialect) };
        base.commands((command) => rowsPage(driver, connected?.catalog, command as RowsAsked));
        reading.again();
      },
      panels: [{ id: panelId, title: 'Database', page: '../playground/database-panel.tsx' }],
    },
  };
}

const panelId = 'database';

/** What a statement gave, in words: the rows it read or wrote; a refusal wrote none, and is said by its call. */
function resultWords(outcome: unknown): string {
  const { _type, value } = outcome as {
    readonly _type: string;
    readonly value?: { readonly rows: readonly unknown[]; readonly changed: number };
  };
  if (_type !== 'Ok' || value === undefined) {
    return NOTHING_WRITTEN;
  }
  const { rows, changed } = value;
  if (rows.length > 0) {
    return `${counted(rows.length, 'row')} read`;
  }
  return changed > 0 ? `${counted(changed, 'row')} written` : NOTHING_WRITTEN;
}

const NOTHING_WRITTEN = 'nothing written';

/** How long a statement took, to a tenth of a millisecond: the machine's time, where the run's clock is the page's. */
const tookWords = (milliseconds: number) => `${Math.round(milliseconds * tenth) / tenth} ms`;
const tenth = 10;

interface Hearing {
  /** An extern is asked, while it runs. */
  readonly asked: (key: string, arguments_: readonly unknown[], call: HostCall) => void;
  /** What it gave, once it did, and the milliseconds it took; one that throws is the runtime's to tell. */
  readonly settled: (key: string, call: HostCall, outcome: unknown, took: number) => void;
}

/** `externs`, each telling `hearing` as it is asked and as it settles; a runtime passes its call last. */
function heard(externs: Externs, { asked, settled }: Hearing): Externs {
  return Object.fromEntries(
    Object.entries(externs).map(([key, extern]) => [
      key,
      (...arguments_: unknown[]) => {
        const call = arguments_.at(-1) as HostCall;
        asked(key, arguments_, call);
        const began = performance.now();
        const given = (extern as (...given: unknown[]) => unknown)(...arguments_);
        const heardOf = (outcome: unknown) =>
          settled(key, call, outcome, performance.now() - began);
        if (given instanceof Promise) {
          given.then(heardOf).catch(() => undefined);
        } else {
          heardOf(given);
        }
        return given;
      },
    ]),
  );
}

/** `work`, run one at a time: asked again while it runs, it runs once more after. */
function latest(work: () => Promise<void>) {
  let running = false;
  let isAskedAgain = false;
  const run = async (): Promise<void> => {
    running = true;
    try {
      await work();
    } finally {
      running = false;
    }
    if (isAskedAgain) {
      isAskedAgain = false;
      await run();
    }
  };
  return {
    again: () => {
      if (running) {
        isAskedAgain = true;
      } else {
        // What it publishes says why it could not read; nothing waits for it.
        run().catch(() => undefined);
      }
    },
  };
}

/** What `work` gives over a connection of its own, let go of after. */
async function connectedTo<Given>(
  driver: Driver,
  work: (connection: Connection) => Promise<Given>,
): Promise<Given> {
  const connection = await driver.connect();
  try {
    return await work(connection);
  } finally {
    await connection.release();
  }
}

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;

const safe = (cell: bigint) =>
  cell >= BigInt(Number.MIN_SAFE_INTEGER) && cell <= BigInt(Number.MAX_SAFE_INTEGER);

function shown(cell: Cell): CellShown {
  if (typeof cell !== 'bigint') {
    return cell;
  }
  return safe(cell) ? Number(cell) : String(cell);
}

/** The columns of every table, by table, read as the library's catalog names them. */
async function columnsRead(
  connection: Connection,
  catalog: CatalogSql,
): Promise<ReadonlyMap<string, readonly ColumnShown[]>> {
  const { rows } = await connection.execute(catalog.columns, []);
  const tables = new Map<string, (ColumnShown & { readonly place: number })[]>();
  // counted, keyed, name, optional, stamped, table, type (sql/catalogs.ista).
  for (const [, keyed, name, optional, , table, type] of rows) {
    const columns = tables.get(String(table)) ?? [];
    tables.set(String(table), columns);
    columns.push({
      name: String(name),
      type: String(type),
      place: Number(keyed),
      keyed: Number(keyed) > 0,
      optional: Boolean(optional),
    });
  }
  const unkeyed = Number.MAX_SAFE_INTEGER;
  return new Map(
    [...tables].map(([table, columns]) => [
      table,
      columns
        .toSorted((one, other) => (one.place || unkeyed) - (other.place || unkeyed))
        .map(({ place: _, ...column }) => column),
    ]),
  );
}

/** A page of `table`'s rows in the order of its key, and how many it holds. */
async function pageRead(
  connection: Connection,
  table: string,
  columns: readonly ColumnShown[],
  page: number,
): Promise<RowsPage> {
  const names = columns.map(({ name }) => quoted(name)).join(', ');
  const [[total = 0n] = []] = (
    await connection.execute(`select count(*) from ${quoted(table)}`, [])
  ).rows;
  const first = Math.max(0, Math.trunc(page)) * pageSize;
  const { rows } = await connection.execute(
    `select ${names} from ${quoted(table)} order by ${names} limit ${pageSize} offset ${first}`,
    [],
  );
  return { rows: rows.map((row) => row.map(shown)), total: Number(total) };
}

/**
 * The tables of `driver`'s database with their first pages, or why they could not be read; undefined while another
 * holds the database.
 */
async function tablesRead(
  driver: Driver,
  catalog: CatalogSql | undefined,
): Promise<Pick<DatabaseState, 'tables' | 'problem'> | undefined> {
  if (catalog === undefined) {
    return { tables: [], problem: 'The build exports no catalog of this database to read it by.' };
  }
  try {
    return await connectedTo(driver, async (connection) => {
      const columns = await columnsRead(connection, catalog);
      const tables: TableShown[] = [];
      for (const [name, its] of columns) {
        // biome-ignore lint/performance/noAwaitInLoops: one connection runs one statement at a time.
        tables.push({ name, columns: its, ...(await pageRead(connection, name, its, 0)) });
      }
      return { tables };
    });
  } catch (error) {
    if (error instanceof DriverError && error.failure.kind === 'busy') {
      return;
    }
    // Whatever stops the reading is the panel's to say: nothing else waits for it.
    return { tables: [], problem: error instanceof Error ? error.message : String(error) };
  }
}

/** The page a panel asked for; a table there isn't has none. */
async function rowsPage(
  driver: Driver,
  catalog: CatalogSql | undefined,
  { kind, table, page }: RowsAsked,
): Promise<RowsPage> {
  if (kind !== 'rows' || catalog === undefined) {
    throw new Error(`The database takes no '${String(kind)}'.`);
  }
  return await connectedTo(driver, async (connection) => {
    const columns = (await columnsRead(connection, catalog)).get(table);
    if (columns === undefined) {
      throw new Error(`The database has no table '${table}'.`);
    }
    return pageRead(connection, table, columns, page);
  });
}
