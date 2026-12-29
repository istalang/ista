---
description: evaluation of the playground's data axis (ideas.md F1–F4) — the ORM's schema as data, its Driver seam and a browser database, the refused `--const schema` export (cause and fix), ad-hoc Ista queries in a running app, and the two table systems — read before choosing the data design of the playground
status: active
last_updated: 2026-12-29
tags: [playground, evaluation, data, orm, tables]
---

# Evaluation: F. Data and the ORM

Marks: **[ran]** I ran it; **[patched]** ran on a patched scratch copy of the checkout (nothing in the
repo changed); **[read]** read in the code; **[unverified]** from memory, about outside packages.

## 0. What decides most

1. **The refused `--const schema` is two small defects, fixed in about six lines [patched].** With the
   fix the whole `Schema` is in the interface as plain JSON. See §1.
2. **Paging a table known only at run time works today [ran].** Ten lines of Ista over the ORM's
   public pieces (`Connection.perform<Json>`, `sqlName`, `parameter`, `ResultColumn`) page every table
   of `schema`. The research's "not found" is a missing small library function, not a missing
   capability. The write side is the same: `_inserted`, `writeOf` already work on `TableInfo` and SQL
   parts, with the row type only a phantom parameter [read].
3. **An ad-hoc query is an extra module of the project, built as a second program, run against the
   same host externs [ran].** Its result type is inferred and lands in the interface with a JSON
   Schema. No runtime or language change. See §4.
4. **So F1 reduces to F3.** A table browser is a canned scratch start (`page(shape, limit, offset)`);
   one mechanism serves both.
5. **Every database call is an `extern live async fn`** (`connect`, `begin`, `execute`, `commit`), so
   the pending-await list (B1) would show each SQL statement as a row to answer by hand. The data
   axis needs B1's "pass to the real host" to be the default for these.
6. **A fork or a rewind (B2) of a run does not rewind the database.** The ORM's write-once markers
   live in the database (`running/done.ista`), so a replay against a database from another moment
   skips or repeats writes. Data and run state must be snapshotted and reset together.
7. **Declaration order of columns is lost.** Field loops run in name order (spec §5.2, §10.5), so
   `TableShape.columns` is `id, in_stock, name, price` for a struct declared `id, name, price,
   inStock` [patched output]. A table view needs an order from elsewhere.

## 1. The refused `ista build --interface --const schema`

**Reproduced [ran]** in `examples/orm/shop`: eight lines of
`/pkg/schema:72:16: this part needs a JSON form, which a union has only as an optional or as literals.`

**Cause, confirmed by minimal probes [ran].** Any constant part typed `Json` is refused, alone too:
`const c: Json = 3` fails the same way. `Json` is the union
`None | Bool | Int | Float | String | Array<Json> | Map<String, Json>` (`src/stdlib/json/json.ista:38`),
and `TableColumn.default: Json` holds one per column.

- Defect 1: `Walk.part`, case `member`, in
  `src/compiler/lowering/synthesized/boundary/program-interface/constant-export.ts:152`. It asks only
  `tellsMembersApart(form.holder)` and refuses. It never asks whether the union's own type has a
  codec, which `Json` does. Fix: when the members can't be told apart, write the part as a leaf if
  `checker.json.codecOf(type, 'write')` exists, refuse otherwise (the existing message stays for
  `Home | Away`).
- Defect 2, hidden behind the first: `filled` in `.../program-interface/assemble.ts:92` reads
  `leaves.get(json.leaf) ?? unreachable(…)`. A leaf whose JSON is `null` (a `Json` holding `none`)
  is taken as a missing leaf and throws `Unreachable: The leaves' program wrote every leaf`. Fix:
  test `=== undefined`. This is the project's "no punning" rule broken in one line.

**Fix size: S [patched].** Two edits, about six lines, plus tests (a `Json` root, a `Json` field
holding `none`, a number, a nested map; the walk-equals-codec property test should gain `Json`).
On the patched copy: `Json = none` → `null`, `["a": [1, none]]` → `{"a":[1,null]}`, the shop's
`schema` exports whole (`tables[].shape.columns[].default: 0` for `inStock`), and the 26 existing
tests of `src/cli/program-interface-constants.test.ts` and `synthesized/boundary` pass.

**What the exported schema still lacks** (independent of the bug):

- The row struct's name. `TableInfo` is `{shape, columnOf}`; nothing ties `products` to
  `/pkg/schema.Product`, so a tool can't join a table to the row type's JSON Schema in `types`.
  Proposal: `TableInfo.row: String` filled by `TypeName<R>` in `tableOf` (one line in
  `library/schema/table.ista`).
- Field types finer than a column type: `OrderState = "placed" | "paid" | "cancelled"` is `Text`. With
  the row's name, the interface's schema gives the `enum`.
- Declaration order (§0.7).
- The schema's interface `schema` is `{}` inside `default` (a declared codec), which is right.

## 2. F1 Table browser from the schema

**What it takes, verified:**

| Piece | State | Size |
| --- | --- | --- |
| Schema to the page | `--const schema` after §1's fix; or a scratch start returning `schema` (works today) | S |
| Page rows of any table | works by composition [ran]; to add as `library/browse/` in Ista: `page(on, shape, limit, offset, order)`, `count` | S |
| Decode cells | `rowOf(columns, cells, dialect)` already data-driven; used by the probe through `perform<Json>` | none |
| Untyped insert, update by key, delete | `_inserted(info, fields, rows)` and `writeOf(info, sql)` are untyped under private names [read]; add `put(info, Map<String, Json>)`, `patch(info, key, changes)`, `remove(info, key)` beside them | S–M |
| Validation of an edit | `parameter(value, type)` converts per dialect; a value outside the field's Ista type (a fourth `OrderState`) passes the column and breaks the app's next read with `DbError.Shape`. Needs `TableInfo.row` and a decode against the row type, or read-only | S with row name |
| Tables of a database not made by this schema | `describe(on)` in `library/migrations/describe.ista` gives `TableShape`s from the catalog | none |
| The panel | depends on D4/G1: a JS panel, or an Ista view over uikit's `table` (`uikit/records/table`) drawing `page()`'s rows | M |

All Ista additions belong in the ORM library, not the playground: "prefer Ista over TypeScript",
and migrations or an admin page of an app would use the same functions.

**For N:** little. A newcomer's first programs have no database; a docs page on the ORM could show a
live table beside the code.
**For P:** the main data tool: see rows a process wrote, fix a row to unblock a case, seed data.

**Risks:**

- Untyped edits bypass the row type (above) and the once-writes bookkeeping; editing `orm` 's own
  `done` table breaks idempotence. Hide the library's tables (`librarySchema`) or show them read-only.
- A browser edit during a run's open transaction waits (SQLite, one writer) or, behind a single
  shared connection (F2), deadlocks unless turns are taken.
- Name-ordered columns read badly; primary key first, then name order, is the fallback.
- `Decimal` and big `Int` cross as text or exact JSON numbers; the page must not round them through
  JavaScript numbers.

**Depends on / enables:** needs a discovery answer (C1 or C7: where is the schema; today the constant
is named `schema` by convention only). Enables G1 tier 1 (tables derived from types) as its first
real client. Conflicts with nothing. With B2 see §0.6.

**Size: M overall** (S fix, S–M Ista library functions, M panel).

## 3. F2 Browser database behind `Driver`

**The seam [read]** (`library/host/driver.ts`, 38 lines): `Driver{dialect, connect, close}`,
`Connection{execute(text, parameters) → {rows: Cell[][], changed}, begin, commit, release}`, errors as
`DriverError` with a `Failure` kind. `library/host/database.ts` (the externs over drivers) and
`failures.ts` import no Node built-in; only `environment.ts` (`process.env`), `files.ts` (migration
files) and the two drivers do. `driver.test-kit.ts` is a conformance kit any new driver runs.

**What a browser SQLite driver takes:**

- A WebAssembly SQLite new enough for the dialect: `strict` tables, `returning`, `json_object`,
  `json_group_array`, `pragma_table_list` (3.37+) [read in `sql/dialects.ista`, `sql/catalogs.ista`].
  The official `@sqlite.org/sqlite-wasm`, `wa-sqlite` and `sql.js` should all qualify **[unverified]**.
- **One underlying connection.** The Node driver refuses `:memory:` because "a database in memory has
  one connection", and gives each caller a connection of its own. A browser driver hands out
  connections that take turns on one handle: `begin` holds the turn until `commit`/`release`, a
  statement outside a transaction takes it for itself. `turnsOf()` in `sqlite/driver.ts` is that
  queue already and should be shared, not copied.
- **Integers as `bigint`**, every one, as `Cell` says; wasm APIs return numbers for small integers
  unless asked per column type.
- **Error codes:** `kindOfCode`, `constraintOfCode` and the message parsing in `sqlite/driver.ts` are
  SQLite's, not Node's. Extract them to one module both drivers use (one home).
- **One statement per text** refused otherwise; the wasm prepare API gives the tail, simpler than the
  Node driver's regex.
- A `Databases` object for the page in place of `environment.ts`.
- Tables: a new browser database is empty. `createTables(schema, dialect)` (`sql/creation.ista`) or
  `migrate apply` over the `migrations` constant makes them; `generate` needs files and stays local.

**Persistence options:** in memory (lost on reload); the database bytes saved beside the instance
snapshots (hosted-app's `host/browser/local-storage.ts` pattern; size limits); OPFS (a worker;
some VFSs need COOP/COEP headers, as B5 does) **[unverified]**. Whatever is chosen, snapshots and
database must persist and reset together (§0.6).

**Postgres in the page** (PGlite) would keep the `Postgres` dialect for developers who deploy on it;
several MB more, one connection too **[unverified]**.

**For N:** the only way a website page (A1) can run ORM code at all.
**For P:** none if the studio is A2 (Node holds `node:sqlite` and `pg`, the real drivers). Under A3
with the program in the page and a local server, a ~60-line proxy `Driver` over the session socket
reaches the real database instead.

**Risks:** bundle weight on top of the 766 KB gzip compiler bundle; a deadlock where live code holds a
transaction and opens a second connection (works on the Node driver in WAL mode, waits for ever on a
single handle; needs a timeout giving `busy`); behaviour differing from the deployed database, which
the driver kit and the nightly Postgres tests don't cover for the wasm build unless it joins them
(wasm SQLite runs in Node, so the kit can run it in the quick tier).

**Depends on / enables:** required by A1 for any data panel; unneeded by A2. Enables H1/H4 pages with
real queries. Interacts with B1 (§0.5) and B2 (§0.6).

**Size: M** (driver ~200 lines plus the shared code tables, turns queue, kit run, page `Databases`);
**L** with OPFS persistence and PGlite both.

## 4. F3 Query console: an ad-hoc Ista query in a running app

**Verified route [ran]:** a module `scratch.ista` in the project,

```ista
from '/lib/orm/expressions/expr' import expr
from '/lib/orm/running/database' import db
from '/lib/orm/statements/query' import query
from './schema' import products

ista async fn scratch():
  await db.all(query(from: products, where: expr { it.inStock >= 0 }))
```

- `ista build scratch.ista --start scratch --interface …` builds it as a program of its own. The
  interface gives the start `/pkg/scratch.scratch()` with the inferred result
  `Result<Array</pkg/schema.Product>, DbError>` and its JSON Schema, and the externs it needs (a
  subset of the app's). So the page can draw a table with typed columns without running anything.
- A live variant ran against the shop's SQLite file and returned rows (4.9 s cold from TypeScript
  sources; a warm language-service recheck is tens of ms per the runtime research).
- "In the app's context" therefore means: **same sources, same host externs, same database; another
  program and another run.** It does not see a running instance's locals or inboxes. That deeper
  form needs debug information and a decoder (B2/B4's needs) and is out of this axis.

**What is missing:**

1. A front door: "this project plus one text as an extra root, built to a `LiveProgram`". The same
   lack as runtime-control §7.1 (`buildProgram` + `stdEnvironment` + side runner assembled per
   caller). The language service `Workspace` already holds open texts over a project, so the scratch
   buffer gets completion and diagnostics from the same overlay.
2. Hosts for an entry that is no listed program. `ista run scratch.ista` fails with "No native
   implements /lib/orm/running/externs…" and `--host ../library/host/environment.ts` keys the
   externs as the root's, not the library's [ran]. A dev server binds the scratch program to the
   chosen program's hosts itself; the CLI could take `--hosts-of <program>`.
3. The wrapper. Either the console is a real module (the person writes imports; auto-import quick
   fixes exist in the language service), or the page wraps one expression in a function and adds the
   schema's imports. The first is no new concept; the second is friendlier and is page work only.
4. A guard on writes: a scratch `db.run(delete(…))` is a real write. A read-only toggle can be the
   driver's (wrap `Connection`, refuse what is not a `select`, or SQLite's `query_only` pragma).

**General "scratch start"** (the idea's second half): the same route is not about data. Any
expression over the app's modules can be run this way (call a service, format a value, start a
process with typed arguments). It is the REPL of the playground, and F1's browser and D1's view
preview can both be canned scratch starts. This is the "reduce to existing features" option.

**For N:** a REPL feel: write an expression, see its typed value. With F2, query a sample database.
**For P:** the daily tool: check a query before putting it in a process, inspect data with the app's
own types, call one service with arguments.

**Risks:** two programs against one database at once is fine (it is what two processes do), but a
scratch run that starts durable work leaves instances of a program nobody deployed; run scratch
starts as live or in a throwaway store. Compile time per keystroke-run grows with the app; reuse the
previous build (`buildProgram(options, previous)`).

**Depends on / enables:** needs A5's exports (compiler entry) in the browser, or A2's server. Enables
F1, D1 (preview a view by a scratch start), B7 (a saved scratch is a scenario step), G4 (an agent
runs a query through the same call). No conflict.

**Size: M** (front door S–M shared with A; hosts binding S; console and result table M). **S** as a
first cut under A2: a `scratch.ista` file, watched, each top-level function a button.

## 5. F4 ORM placement and the two table systems

| | ORM (`examples/orm`) | hosted-app `Table<R>` |
| --- | --- | --- |
| Declared as | `@Table` struct + `tableOf<R>()`, `Schema.of([...])` | `extern balances: Table<Balance>` |
| Model | SQL tables, keys, references, indexes, migrations | documents: `Row{id, created, updated, data: R}`, no schema |
| Reads | typed queries, joins, groups, nested rows | `eq` conditions and a limit |
| Writes | insert, update, delete, transactions, once per durable step | insert, patch by id; no delete; `op` key for once |
| Host seam | 7 externs over a `Driver` | 3 externs (`findRows`, `insertRow`, `updateRow`), mock of 72 lines in memory |
| Discovery today | constant `schema` (after §1's fix) | interface `externs` of type `Table<R>`, `R` in `types` [research, ran there] |
| Columns for a browser | `TableShape` (column types, keys) | the row struct's JSON Schema (sorted, `Time` and `Decimal` both strings) |

Two answers to one problem in the examples: a double standard by the project's own rule. Options:

- **F4a Keep both, one browser contract.** The data panel talks to a small "data source" contract
  (list tables with columns; page; optionally write), and each system provides it: the ORM from
  `TableShape` and SQL, hosted-app's store from its rows and the interface types. The ORM's provider
  ships with the ORM as its plug-in (the pluggability test the idea names). Honest about today,
  costs a second provider (S) and keeps the double standard.
- **F4b `Table<R>` kept as the platform's contract, implemented over the ORM.** The mock store
  becomes Ista over one SQL table `(id, table, created, updated, data json)`. One storage engine, one
  browser provider, apps unchanged. Gains persistence across restarts for free (the research's 1.8
  gap). M. The document model stays a second API.
- **F4c The ORM replaces `Table<R>`.** Apps declare `@Table` structs and get `db`; the platform runs
  migrations at install. One way. L, and it decides the real platform's data model: migrations per
  installed app version, tenant isolation, and the ORM's `Driver` in the platform's host.
- **F4d The ORM is promoted** (a package under the toolchain's name, or std). Needed for F4c and for
  a template (H3) that uses it without a relative link. Promotion to std conflicts with "the only
  TypeScript is a driver": std natives would gain `pg`. A package keeps the toolchain free of them.

Staying an example and contributing a panel (F4a) is the cheapest proof of G2; it also proves that
the playground core knows nothing of tables.

## 6. Ideas missing from the list

- **F5 Statement log.** Every statement a run sent: text, parameters, rows changed, time, failure,
  the instance and step that sent it. A decorator over `Driver` (`unreliable.test-kit.ts` wraps one
  the same way for tests), S. For P this explains a process better than the table view does, and it
  is where B1's rows for database externs should go instead of the pending list (§0.5).
- **F6 Data state travels with run state.** A session's reset, fork (B2) and scenario (B7) include
  the database: copy the SQLite file or serialize the wasm database at each fork point, restore on
  rewind. Without it B2 is wrong for any app with data. S–M on SQLite, not offered on a shared
  Postgres.
- **F7 Seed data as Ista.** `const seed: Array<Write<…>>` or a `live async fn seed(tx)` the playground
  runs on a new database; the template (H3) ships one. Typed, checked, one way. S.
- **F8 Migration status.** The dev server runs `check` (`library/migrations/check.ista`) on each
  rebuild and shows "the schema is ahead of the database: generate / apply". The pieces exist; S.
- **F9 Remote driver.** A `Driver` over the session protocol for A3 (program in the page, database in
  the local server), ~60 lines.
- **F10 Row type name and order in the schema.** `TableInfo.row` by `TypeName<R>`; and a language
  answer for declaration order (§8, question 6).

## 7. Combinations

- **Smallest useful (P, A2):** §1's fix + `library/browse` (page, count) + F3 as a watched
  `scratch.ista` + F5 statement log. No browser database, no new seam. S–M in total.
- **One mechanism:** F3's scratch start as the only way the page asks the app anything about data;
  F1 = canned scratch starts from the ORM's plug-in; D1 previews the same way. Fewest concepts.
- **Website (N, A1):** F2 in memory + F7 seed + F3 console on a docs page for the ORM. Needs the
  ORM reachable as a package in the browser build (F4d) and packages in a browser, which the runtime
  research lists as not verified.
- **Panel in Ista (D4 + G1 tier 2):** the ORM's panel is an Ista view using uikit's `table` and
  `pagination` over `page()`. The plug-in then ships no JavaScript at all, and it tests D4.
- **F4b + F6:** one SQL file holds all of hosted-app's rows, so a fork copies one file.

## 8. Questions only the human can answer

1. **What does the real platform give an app for data?** (a) a document store like `Table<R>`;
   (b) SQL through the ORM; (c) both. Decides F4a/b/c.
2. **Where does the ORM live?** (a) stays an example; (b) a published package; (c) std.
3. **Does the website playground need a database?** (a) no, data panels are studio-only (A2);
   (b) SQLite in memory; (c) SQLite persisted; (d) Postgres in the page too.
4. **May the table browser write?** (a) read-only; (b) edits checked against the row type;
   (c) raw edits, the developer's risk. And are the library's own tables shown?
5. **Console language:** (a) Ista only; (b) Ista and raw SQL (`Connection.execute` is there).
6. **Declaration order of fields** (also the JSON Schema's sorted properties, and the wishlist's
   "enum case's ordinal"): (a) accept name order, key first; (b) an annotation such as `@Order{2}`;
   (c) a language addition giving a field's declared position at compile time, e.g.
   `positionOf<R, K>()` beside `annotation<…>` (§5.5), which forms and tables both need.
7. **Is the schema found by convention (`const schema`), by the registration constant (C1), or by
   type (C3: any constant of type `Schema`)?** The export fix serves all three.
8. **Should a fork of a run fork the database** (F6), or is time travel offered only for runs
   without external state?

## 9. Requirements on the page (for the UX designer)

- A list of the app's tables, each with its columns: name, type, optional, key, unique, generated,
  default, and what it references. A reference can be followed to the row it names.
- Rows of a table in pages, with a total count, sortable by a column, filterable by a simple
  condition. Long text, JSON, `Decimal`, big integers and times are shown exactly, never rounded.
- Which database the page is looking at (file, URL or "in this browser"), its dialect, and whether
  what is shown may be stale; a refresh, and updating after a run writes.
- If edits are allowed: add a row (generated columns not asked), change a cell, delete a row, each
  with the error the database or the row type gives, said in place; a clear mark that edits bypass
  the app's logic. A read-only mode that is visibly on.
- A console: write Ista against the app's schema with completion and errors as in the editor; run;
  see the result as a table when it is rows, as a value otherwise; see an `Err` as an error, not an
  empty table; keep a history; save a query.
- The statements a run sent, in order, each with parameters, rows changed, time and failure, linked
  to the process and step that sent it; and from a row, a way to see what wrote it when known.
- Reset the data, load seed data, and know that a rewind or a fork of a run does (or doesn't) take
  the data with it.
- Migration state: whether the database matches the schema, and what differs.
- Where an app has no database, the data area says so and nothing else is shown.
- For tables of another system (hosted-app's `Table<R>`), the same list and rows, with what that
  system lacks (no schema, no delete) not offered.
