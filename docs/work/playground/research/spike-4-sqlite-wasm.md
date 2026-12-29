---
description: SQLite as WebAssembly behind the ORM's driver seam — passes the driver kit and the ORM's own SQLite suites, runs the shop in a browser worker; what the playground part needs of the seam, the schema constant and the plug-in contract — read before building P3 or the constant export of P1b
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, spike]
---

# Spike 4: SQLite as WebAssembly behind the ORM's driver seam

Scratch root `S` = `/private/tmp/claude-501/s/135030569812/scratchpad/spike-4`; `S/repo` is the patched copy
of the worktree, `S/patch/` the spike's own files copied out. Paths under `library/` are in `examples/orm/`.
Versions: `@sqlite.org/sqlite-wasm` 3.55.0-build1 (SQLite 3.55.0, as Node 26.9's own), headless Chromium 148.

## 1. Verdict per question

1. **The seam: held as designed.** It is asynchronous and knows no table. The design's key
   `/orm/driver/perform` doesn't exist: the externs are `/pkg/running/externs.connect | begin | execute | commit`
   (`extern live async fn`), `fail | failureOf | dispose` (`extern live fn`) and the constant
   `/pkg/running/database.db`. `design.md` §4's example should use a real key.
2. **A wasm driver: held, with three conditions.** It passes `driver.test-kit.ts` 12/12, and 268 of the 274
   ORM tests that run on SQLite in the day's suite; the other 6 are about files and other processes (§2.2). Conditions:
   - connections share a file of the library's in-memory file system (`new oo1.DB('shop.db')`), **not**
     `:memory:` and **not** the `memdb` VFS, which refuses reads during a write;
   - rows and parameters go through the C API, not `oo1`'s conversions (§3.1);
   - the SQLite half of the existing driver is split from `node:sqlite`, so both libraries share it.
   Asynchronous init needs no special step: the first `connect` awaits it. `dialect`, the only thing read
   synchronously, is static.
3. **Size and init: measured.** 482 KB gzip in all, about 20 ms to init (§5).
4. **The shop in a browser worker, end to end: held.** Built by the CLI, bundled by Vite, it migrates, sells and ends
   `Ok({order: 1, total: 84.8})`. Two things the design doesn't say: externs must be **mounted**, and a **clean
   start has no tables**, so the shop's own `main` panics; the playground needs a program that migrates first (§3.4).
5. **Playground needs, over any driver:**
   - (a) tables and pages with a total: held, with **no new driver member**. Structure comes from the schema
     constant; which tables exist from the ORM's own catalog SQL (`library/sql/catalogs.ista`), already
     written for both dialects and exportable by `--const`. Ran on SQLite only (both libraries); Postgres not run.
   - (b) the statement record: held, and **no driver wrapper is needed**. The base's recorded `execute` calls hold
     the text, parameters, duration and failure.
   - (c) emptied at a clean start: held in the web (a new worker is a new database). **Must change locally:** the Node
     driver refuses `:memory:`, and Node's `memdb` has the same locking. Use a scratch file in a temporary folder.
6. **The schema constant: held after the patch.** Enough for tables, columns, types, keys, indexes and relations. It
   lacks declaration order, the row struct's name and literal unions (`OrderState` is `Text`).
7. **Files:** §3.5.

## 2. What was run

### 2.1 Which in-memory database

`node S/repo/probe.mjs`: two connections, one with a transaction open.

| Database | The other connection reads meanwhile | It begins |
| --- | --- | --- |
| `file:/one?vfs=memdb` | `SQLITE_BUSY: database is locked` | `SQLITE_BUSY` |
| `file:one?mode=memory&cache=shared` | `no such table: t` (built with `OMIT_SHARED_CACHE`) | separate database |
| `/one.db` in the library's in-memory file system | `[[1]]`, the committed state | **succeeds: no locks** |

The third behaves as Node's driver does in WAL mode, provided that:

- the driver's own turns keep writers apart, by database, since nothing else does;
- `pragma cache_spill = off`: uncommitted pages never reach the shared file. 200,000 rows inserted in an open
  transaction stayed invisible to the other connection, and `integrity_check` said `ok` afterwards;
- `pragma journal_mode = memory`: no journal file another connection could take for a crash's. WAL isn't
  available there (`pragma journal_mode = wal` answers `delete`).

I set the last two by reasoning and saw them work; I did not run the failing case without them.

### 2.2 The ORM's tests

`npx vitest run --project quick examples/orm`, in `S/repo`, through `herd queue`. A switch in
`library/host/sqlite/driver.ts` gives every SQLite test the wasm driver when `WASM=1`.

| Driver | Result |
| --- | --- |
| Node, on the split core (§3.1) | 274 passed |
| wasm | 268 passed, 6 failed (`S/orm-wasm.log`) |

The six, none a statement or a value:

- `requireMigrated … not where it says`, `a file that can not be opened is unavailable`: there is no path to get wrong.
- `goes on past a file gone read-only`: the test changes a disk file's mode.
- `needs a file` (`:memory:` refused): the Node driver's own rule.
- `waits … for another process only so long`, `that another keeps waiting past its time is busy`: drivers of one database
  share one queue here, so the second waits instead of timing out as busy.

The kit alone: `library/host/sqlite/wasm.test.ts`, 12 passed. The kit ran in Node only; in the browser the shop's program ran.

### 2.3 Differences from `node:sqlite`

`node S/repo/examples/orm/diff.mts`: 47 statements through both drivers, 41 the same. Same: integers to ±2^63 as bigint,
whole floats, `-0`, `NaN` → `null`, booleans, NUL and lone surrogates in text, blobs, `returning`, `on conflict`, change counts,
JSON functions, constraint names, every SQLite error's message.

| Case | Node | wasm |
| --- | --- | --- |
| a bigint past 64 bits | `TypeError`, so a bug that ends the run | `invalid` |
| empty text, or only a comment | `TypeError` | `invalid` |
| too many parameters | `invalid`, "column index out of range" | `invalid`, "Bind index 2 is out of range." |
| `pragma journal_mode` | `wal` | `memory` |
| `sqlite_dbpage` | no such table | there (build option) |

The first two are gaps in the **existing Node driver**, whose contract says it throws a `DriverError` for what the database refuses.

What `oo1` alone would have got wrong, by its documented behaviour or as seen while writing the driver: it binds the float `3` as an integer, gives small
integers as numbers, prefixes error messages with `sqlite3 result code N:` (`name` is parsed from the message), and logs a
console warning on every failed step.

### 2.4 The shop in a browser worker

```
cd S/repo/examples/orm/shop
node S/repo/dist/cli/main.js build play --interface … --const /pkg/schema.schema \
  --const /lib/orm/sql/catalogs.sqliteCatalog --const /lib/orm/sql/catalogs.postgresCatalog --out S/repo/spikeweb/play.js
npx vite build -c spikeweb/vite.config.mjs     # buffer/util aliases as examples/vite.config.ts
node S/dl/drive.mjs S/repo/spikeweb-out 5 S/browser-result.json
```

Five fresh browser contexts, each ended `finished`, `{"order":1,"total":"84.8"}`, in 2.11–2.12 s, 2 s of which is the
program's own `time.delay`. No cross-origin isolation was needed (`crossOriginIsolated: false`).
Pages read on a connection of their own, one second in, while the program waited:

```
meanwhile products {total: 2, rows: [[1n,12n,"lamp","19.9"],[2n,4n,"chair","45"]]}, orders {total: 0}
after     orders {total: 1, rows: [[1n,1n,1798563222176n,"paid"]]}, order_lines {total: 2, …}
```

First attempts failed usefully: externs not mounted ("No native implements /lib/orm/running/…"), and a page asked of a
table not made yet ("no such table: customers").

### 2.5 The same files on Node, and statements from the calls

`node S/repo/examples/orm/node-surface.mts`: the same `browse.ts` and `play.js` over the Node driver on a temporary
file. Only the extern functions were wrapped, as the base will do; of 56 calls, 30 were `execute`, each complete:

```
0.14 ms ["7","insert into \"order_lines\" … values (?1, ?2, ?3), (?4, ?5, ?6)",[1n,1n,2n,1n,2n,1n]] {"_type":"Ok","value":{"rows":[],"changed":2}}
```

### 2.6 The schema constant

Unpatched (main checkout): `/pkg/schema:72:16: this part needs a JSON form, which a union has only as an optional or as literals.`
Patched: the interface is written, 124 KB, constant `/pkg/schema.schema`. One table of its value:

```json
{"columnOf": {"customerId": "customer_id", "id": "id", "placedAt": "placed_at", "state": "state"},
 "shape": {"name": "orders", "primaryKey": ["id"],
  "indexes": [{"columns": ["customer_id", "placed_at"], "unique": false}],
  "columns": [{"column": {"name": "customer_id", "optional": false, "type": {"_type": "Integer"}},
               "default": null, "generated": false, "references": {"table": "customers", "column": "id"}}, …]}}
```

The 26 tests of `program-interface-constants.test.ts` and `synthesized/boundary` pass with the patch.

## 3. What the contract must say

### 3.1 One SQLite driver over two libraries

`library/host/sqlite/connections.ts` holds what is SQLite's: turns, waiting, transactions, letting go, result codes, constraint
names, "more than one statement". Each library is a handle:

```ts
export interface SqliteHandle {
  readonly isOpen: boolean;
  readonly isTransaction: boolean;
  readonly exec: (sql: string) => void;
  readonly run: (text: string, parameters: readonly Cell[]) => StatementResult;
  readonly close: () => void;
}
export class SqliteError extends Error { readonly errcode: number }   // extended code, SQLite's own message
export function driverOver(opened: (timeout: number) => SqliteHandle, options?: SqliteOptions, turns?: Turns): Driver;
export function sqliteDriver(path: string, options?: SqliteOptions): Driver;           // node.ts
export function wasmDatabase(name: string): (options?: SqliteOptions) => Driver;       // wasm.ts
```

`Driver` and `Connection` don't change. In `wasm.ts`: floats by `sqlite3_bind_double`, integers by `sqlite3_column_int64`, the message by
`sqlite3_errmsg` only when `sqlite3_extended_errcode` equals the thrown code (otherwise it reads "not an error").

### 3.2 The playground part

```ts
export function databasePlayground(driver: Driver): { id: 'database'; connect(base): void; panels: … };
tablesIn(driver, catalogs): Promise<readonly string[]>;                  // which tables exist now
page(driver, shape, limit, offset): Promise<{ total: number; rows: readonly (readonly Cell[])[] }>;
```

- It reads by a connection of its own, so it sees what is committed, never an open transaction; the panel should say so.
- A table of the schema that doesn't exist yet is an ordinary state, not an error.
- Rows hold bigints, and the page protocol is JSON: send integers as text, never as JavaScript numbers.
- A table outside the schema (`_orm_done`, `_orm_migrations`) has no exported shape: hide it, or read its columns by `catalog.columns`.

### 3.3 What the plug-in contract (`design.md` §4) lacks

- **A command needs an answer.** Paging is a request: `session.send(command): Promise<Json>`, with the handler's return value as the
  answer. With only `publish`, every page becomes shared state.
- **`session.calls` must carry arguments, answer and duration,** not only "context, line and state". Then the Statements tab is
  derived from it, with context and line, and no second record is kept.
  `execute` after a transaction's first failure returns that failure again without reaching the database; the panel should say "not run".
- **Rows after the run ended:** `send` is then refused, so no page can be turned. Either the runner answers commands until the next clean start, or the
  panel keeps only the pages last read. This needs a decision.
- **The interface needs the constants named before the build.** `--const` takes names; "constants of its library's types"
  (§5) needs the session to export by type, or the example to list them.

### 3.4 A clean start has no tables

`ista run main` on an empty database: `panic: The database 'main' lacks the migrations orm/0001_done, 0001_initial.` The
`migrate` program can't serve in the web, since its `files.ts` writes to disk. What ran is a third program of the shop, `S/patch/play.ista`: `apply(db, withLibrary(migrations)…)`, then the shop's `main`.
It fits "two programs with different `hosts`" (§3). `apply` and `withLibrary` need no host file.

### 3.5 Where the files live

| File in `examples/orm/` | Imports |
| --- | --- |
| `library/host/sqlite/connections.ts` | `driver.ts`, `failures.ts` only |
| `library/host/sqlite/node.ts` (today's `driver.ts`) | `node:sqlite` |
| `library/host/sqlite/wasm.ts` | `@sqlite.org/sqlite-wasm` |
| `library/playground/browse.ts`, `database.ts`, `database.panel.tsx` | `host/driver.ts`; no database |
| `library/playground/scratch-file.ts`, the Node host file | `node.ts`, `database.ts`, a temporary folder |
| `library/playground/scratch-memory.ts`, the web host file | `wasm.ts`, `database.ts` |
| `shop/play.ista`, program `play`, hosts `["/lib/orm/playground/scratch-file.ts"]` | |

Each host file's default export is `databaseExterns({ main: driver })`, its `playground` export
`databasePlayground(driver)` over the same driver. The web gives `scratch-memory.ts` through `createPlayground`. Neither may be `environment.ts`: it
imports `node:sqlite` and `pg` together, and its `DATABASE_URL` may be a real database, which a clean start must never empty.
The bundle of `wasm.ts` alone has no Node import. The two host files themselves were not written.

## 4. Changes the toolchain needs

| File | What | Lines |
| --- | --- | --- |
| `src/compiler/lowering/synthesized/boundary/program-interface/constant-export.ts`, case `member` | a union with a codec of its own is a leaf; refused only without one | 4 |
| `…/program-interface/assemble.ts`, `filled` | a leaf written as `null` is not a missing leaf | 6 |
| the web runner (P2c) | mount each host module's externs: `mountedExterns(externs, '/lib/orm', interface.packages)`, exported today as `@istalang/ista/externs` | few |

Patch: `S/constant-export.patch`. In the ORM: about 230 lines of `connections.ts`, nearly all moved from `driver.ts`, 50 of `node.ts`, 90 of `wasm.ts`.
`@sqlite.org/sqlite-wasm` becomes a dependency of `examples/package.json`, beside `pg`.

## 5. Costs measured

| Part | Raw | gzip | brotli |
| --- | --- | --- | --- |
| `sqlite3.wasm` | 909 KB | 415 KB | 360 KB |
| the package's JavaScript with the driver, minified | 222 KB | 67 KB | 58 KB |
| externs and shared core, without the package | 4.5 KB | 1.9 KB | 1.7 KB |
| the shop's built module, for scale | 2,374 KB | 357 KB | not measured |

In a browser worker, five fresh contexts, files from localhost: init (fetch and compile) 19–21 ms, first `connect` 8 ms; in Node, init 12 ms.
A bundler also emits `sqlite3-opfs-async-proxy.js` (32 KB), which was never requested.

## 6. Failed attempts

- `memdb`, shared cache: §2.1.
- `sqlite3_errmsg` for every error: gave "not an error" for the library's own refusals; fixed as in §3.1.
- Calling the main checkout's `dist/cli/main.js` inside `S/repo` to show the unpatched refusal: the CLI hands over to the install of the project it runs in, so it ran the patched build. Run in the main checkout instead.

`wasm.ts` has one type error left (`sqlite3_bind`'s types know no boolean, as Node's don't): a cast, as the Node driver has.

## 7. Reuse and quality notes

- `library/sql/catalogs.ista` and `library/migrations/describe.ista` already list tables, columns, keys, references and indexes for both dialects. Don't write catalog SQL in TypeScript.
- `library/playground/record.ts` in the scratch copy (a recording driver) worked, but duplicates the base's record of calls. Leave it out.
- `TableShape.columns` come in name order, a language rule for field loops; the panel can put the primary key first.
- `cli/hosts/program-hosts.ts` is the only composition of mounting and "two modules for one extern"; P1a's move must give the web runner both.
- The built shop lists 133 starts, most of them the ORM's internals: the page's list of what to start must filter by package.
- `driver.test-kit.ts` needs no change for a third driver. The process and file tests in `sqlite/driver.test.ts` stay Node's.
