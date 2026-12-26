---
description: every place the ORM library depends on the TableOf value or the generated-keys type parameter G; read before redesigning tables as types or @Generated
status: active
applies_to: examples/orm/library
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [orm, schema]
---

# Where the library depends on `TableOf<R, G>` (raw research, at 029b459876)

Paths under `examples/orm/library/`.

- **Signatures naming `TableOf` or `G`:** `schema/table.ista` 28 (`struct TableOf<R: {}, G: keyof(R) = Never>`, `G` phantom, only
  field `info: TableInfo`), 32 `tableOf`, 68 `generated`; `statements/sources.ista:33` `origin`; `statements/update.ista` 12 `update`,
  23 `delete`, 27 `_onRows`; `statements/insert.ista` 17 and 25 `insert` (`row: Omit<R, G>`, `rows: Array<Omit<R, G>>`);
  `statements/patch.ista` 12 `Patch<R, G>`, 17, 23, 31 (`K in keyof(R) - G`), 43 `patched`. `query`/`join` take
  `any(Source<R> & Inert)`, not `TableOf`.
- **Readers of `.info`:** `table.ista` 73, 97 (through `trait AnyTable`); `sources.ista:34`; `update.ista` 21, 36; `insert.ista` 23, 32, 34.
- **Type-level uses of `G`:** `Omit<R, G>` in `insert.ista` 19, 23, 27, 33; `keyof(R) - G` in `patch.ista` 23, 31.
- **The flag:** `TableColumn.generated: Bool` (`schema/shapes.ista:52`), set in `table.ista:75-80` and `migrations/describe.ista:135`;
  read by `shapes.ista` (`isCounted`, `isUnfilled`), `soundness.ista:32-48`, `table.ista:136`, `sql/creation.ista`, `migrations/`
  (`sqlite`, `postgres`, `changes`, `state`, `check`, `source`).
- **Call sites** (`tableOf<` / `.generated(`): library code 2/2 (`running/done.ista`, `migrations/applied.ista`); library tests and
  kits 74/19 over 19 files (`schema/table.test.ista` alone 34/6); shop 4/3; README 1/1; `check-speed.ts` 2 templates.
- **Migrations** take the schema as a program argument (`migrations/migrate.ista:19`), only `generate` reads it.
  `Schema.of(tables: Array<any(AnyTable)>)` checks clashing names, references, self-reference to a generated key, circles of
  required references. Per-table soundness runs in `_made`, from `tableOf` and from `generated`.
- **Sizes:** `schema/` 604 lines of code and 471 of tests; `statements/` 953 and 1,092.
