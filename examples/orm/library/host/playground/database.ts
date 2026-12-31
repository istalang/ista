/**
 * The library's playground part (docs/arch/playground-plugins.md): a program's database as a stand-in, over any
 * driver, so one part serves a scratch file under `ista dev` (../sqlite/playground.ts) and a database in memory in a
 * page (../sqlite-wasm/playground.ts). It names no database: what differs is the driver its host file gives.
 *
 * - **The externs are the library's own** (../database.ts), heard by the base as they settle: a statement is
 *   described by its SQL and what it gave, as a line of Logs among what the program logged, and the state is read
 *   again. Nothing is added to a driver for it. Every other extern (a connection, a transaction's bounds) is the
 *   library's plumbing, listed nowhere: a program wrote none of them.
 * - **Two panels:** its databases as a list under Files (databases-panel.tsx), and one of them in the main area,
 *   opened from that list at its name (database-panel.tsx). The databases are the library's (`Databases`): one, `main`.
 * - **The database is opened when the part is connected,** with the folder the base gives, which is where a
 *   database on disk is kept. Run with no playground, it is opened with no folder as the program first asks for
 *   it: a host file gives one that needs none, in memory.
 * - **Tables are read from the database's catalog,** by the SQL the library itself asks it with
 *   (sql/catalogs.ista, a constant of the build's interface), and rows by plain `select`s every dialect reads; the
 *   schema is the program's own `Schema` constant. So the part holds no SQL of one database.
 * - **Read on a connection of its own,** after each of the program's calls. A database that takes one user at a time
 *   refuses the read while a transaction is open: what was published then stands, and the call that ends the
 *   transaction is read after as any other.
 * - **The first page of every table is published,** so a panel shows it after the run ended, when nothing more can be
 *   asked; another page is a command's answer, never published.
 */

import { isSuccess, type ResultValue } from '@istalang/ista/host';
import {
  type Base,
  type CallWords,
  counted,
  type PlaygroundPart,
  thrownMessage,
} from '@istalang/ista/playground';
import { type Databases, type DbError, databaseExterns } from '../database.ts';
import type { Cell, Connection, Driver, StatementResult } from '../driver.ts';
import { DriverError } from '../failures.ts';
import { type CatalogSql, catalogOf, isExecute, tablesDeclared } from './discovered.ts';
import {
  type CellShown,
  type ColumnShown,
  type DatabaseState,
  pageSize,
  panelIds,
  type RowsAsked,
  type RowsPage,
  type TableShown,
} from './shown.ts';

type Externs = ReturnType<typeof databaseExterns>;

/** What a host file gives the part: all that differs between a database on disk and one in a page. */
export interface PlaygroundDatabase {
  /**
   * The program's database, opened once: as the part is connected, with the folder its base gives, or with none
   * as a program run with no playground first asks for it.
   */
  readonly opened: (scratch: Base['scratch']) => Driver;
}

/** The library's externs over the driver `opened` gives as the program's database, and the part that shows it. */
export function playgroundDatabase({ opened }: PlaygroundDatabase): {
  readonly externs: Externs;
  readonly playground: PlaygroundPart;
} {
  let driver: Driver | undefined;
  const databases: Databases = {
    // A playground connects the part before the program starts; with none, the program's first asking opens it.
    get main() {
      driver ??= opened(undefined);
      return driver;
    },
  };
  return {
    externs: databaseExterns(databases),
    playground: {
      id: 'database',
      summary: 'A scratch database: it starts empty and holds only what the program wrote.',
      connect: (base) => {
        const connected = opened(base.scratch);
        driver = connected;
        const catalog = catalogOf(base.manifest, connected.dialect);
        const read = base.publishes(async () => {
          const tables = await tablesRead(connected, catalog);
          // Busy: what was published stands until the call that ends the transaction is heard.
          return (
            tables &&
            ({
              name: MAIN,
              dialect: connected.dialect,
              declared: tablesDeclared(base.manifest),
              ...tables,
            } satisfies DatabaseState)
          );
        });
        base.hears({
          asked: ({ key, arguments: [, sql], call }) => {
            base.describe(
              call,
              isExecute(key)
                ? { title: String(sql), noun: 'statement', listed: 'logs' }
                : { listed: 'nowhere' },
            );
          },
          settled: ({ key, arguments: [, sql], call }, gave) => {
            if (isExecute(key)) {
              base.describe(call, gaveWords(String(sql), gave as Executed));
            }
            read();
          },
        });
        base.commands((command) => rowsPage(connected, catalog, command as RowsAsked));
        read();
      },
      panels: [
        {
          id: panelIds.list,
          title: 'Databases',
          place: { at: 'side', under: 'files' },
          page: pages.list,
        },
        {
          id: panelIds.database,
          title: 'Database',
          place: { at: 'main', icon: 'database' },
          page: pages.database,
        },
      ],
    },
  };
}

/**
 * The panels' pages. A panel is found from the host file that lists it, and every host file made of this part is in a
 * folder beside this one (sqlite/, sqlite-wasm/), so one spelling serves them all.
 */
const pages = {
  list: '../playground/databases-panel.tsx',
  database: '../playground/database-panel.tsx',
} as const satisfies Record<keyof typeof panelIds, string>;

/** The one database a program has (`Databases`). */
const MAIN = 'main';

/** What the library's `execute` gives (../database.ts). */
type Executed = ResultValue<StatementResult, DbError>;

/** What the database refused a statement with, in words: its variant, and what the database said of it. */
function dbErrorWords({ _type, message, kind, name }: DbError): string {
  const more =
    message ?? [kind, name].filter((part) => part !== undefined && part !== '').join(' ');
  return more === '' ? _type : `${_type}: ${more}`;
}

/**
 * The first words of a statement that only reads. A result does not say which it was (`changed` counts the rows given
 * as well as the rows written), so the statement's own verb does; one written `with … insert … returning` reads as a
 * read, the one statement this mistakes, which the library writes none of.
 */
const readVerb = /^\s*(?:select|with|values|pragma|explain)\b/iu;

/**
 * What the statement `sql` gave, as its line of Logs says it: the rows it read, or wrote (those it gives back with
 * `returning` are written ones), or what the database refused it with.
 */
function gaveWords(sql: string, executed: Executed): Pick<CallWords, 'result' | 'failed'> {
  if (!isSuccess(executed)) {
    return { result: dbErrorWords(executed.error), failed: true };
  }
  const { rows, changed } = executed.value;
  if (readVerb.test(sql)) {
    return { result: rows.length > 0 ? `${counted(rows.length, 'row')} read` : 'no rows read' };
  }
  return { result: changed > 0 ? `${counted(changed, 'row')} written` : 'nothing written' };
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
    return { tables: [], problem: thrownMessage(error) };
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
