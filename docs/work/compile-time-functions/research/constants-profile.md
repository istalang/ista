---
description: where the time of checking many ORM tables and queries in constants goes, what grows faster than linear, and what each fix saves; read before changing how constants are computed
status: active
applies_to: src/compiler/lowering (side programs, field loops), src/compiler/checker/surface/flow, src/codegen
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [performance, constants, orm]
---

# Checking tables and queries in constants: the profile

Measured at `029b459876`, on a machine of load 8 to 11. The base case is `check-speed.ts`'s shape: 60 structs of 15 columns, each
with a `tableOf` and a `query` constant. **13.7 s** here (19.6 s when P3 timed it, on a busier machine), against 0.84 s for one
line, 16 times; the target, five times, is 4.2 s. The same tables in functions, checked and never run, take 2.9 s.

## Since `029b459876` (main's 663 commits merged)

Everything was measured again. **Main fixed none of it, and nothing here got better or worse:** the function counts are the same to
the last one, and the times are within the noise of the first profile (`a8302d1880`: 13.4 s). Main only renamed around the slow places
(`blockOf` is `blockAt`, `PassScope` is `PassTables`).

| Fix below | Its place now | Fixed by main? |
|---|---|---|
| A1 | `checker/surface/flow/held-reads.ts` `changedBeforeUse` | no |
| A2 | `lowering/flow/field-loops/aligned.ts` `alike`, through `lowering/tables/folding/classes.ts` `shapeOf` | no |
| A3 | `lowering/flow/writer.ts` `#isValues` | no |
| B | `foundation/structures/memo/entries/entry.ts` `Entry.context`, held by the `constant runs` table of `lowering/synthesized/side-programs/constant-evaluator.ts` | no |
| C | the same file's `requestKey`, and `keyedTablesOf` as `runtime/host/side-program.ts` calls it | no |
| D | `lowering/tables/std/std-reuse.ts` `#decidedByStd`, `spellsOnlyStd`; `std-types.ts` `namesOnlyStd` | no |
| E | `codegen/emit.ts` `emittedFunction` | no |
| F | `lowering/synthesized/side-programs/side-lowering.ts` `lowerSideProgram`, new tables for each call | no |

**No row of `docs/work/tracker.md` covers any of A to F**, and `docs/work/perf/` is older than constants computed by a call. Nearest are P57 (the
kept std entries are keyed by the whole set of std modules; the same mechanism as D, another gap; it still cites the file's old path,
`tables/std-lowering.ts`) and B912 (functions of thousands of registers, whose causes listed there are others).

## Where it goes

| Part | Time | Calls |
|---|---|---|
| Everything but constants (start, parse, type checking) | 2.4 s | |
| **Compiling each constant's program to IR** (lowering) | **6.4 s** | 180 programs, 25,260 functions |
| **Writing its JavaScript** (`emitProgram`, register naming the largest part) | **3.1 s** | 25,020 functions, 15 MB of text |
| Hashing its bytes for the run cache (`requestKey`) | 0.65 s | 180, 10 MB of bytes |
| Running it, V8's compiling included | 0.61 s | 180 |
| `new Function`, the program's identity, reading the result back | 0.4 s | 180 |

Of the 11.3 s constants take, running them is 5%; the rest is compiling.

A table with its query is **three** programs, as `expr {...}` is a call computed on its own:

| Constant's call | Time each | Functions | Of them taken from the kept std | JavaScript |
|---|---|---|---|---|
| `tableOf<T>()` | 96 ms | 170 | 84 | 121 KB |
| `query(...)` | 69 ms | 188 | 52 | 96 KB |
| `expr { ... }` | 23 ms | 59 | 21 | 29 KB |

A constant calling `fn f(n: Int) -> Int: n + 1` costs under 1 ms (960 of them timed at `a8302d1880`), so a program's fixed cost is small: what is paid for is the
functions it reaches.

### Inside lowering (6.4 s)

| Part | Time |
|---|---|
| Writing function bodies | 3.7 s |
| Building each body's flow | 0.84 s |
| Asking whether each function reached is free of mistakes (`isClean`, 70,000 calls) | 0.79 s |
| Finishing the tables: order by keys 0.35, fold 0.31, the rest 0.09 | 0.75 s |
| Each body at its type arguments | 0.2 s |
| Taking 9,366 kept std functions over | 0.09 s |

`fold` takes 0.3 s though a constant's program is asked not to fold.

## The main cause: the same functions compiled again

**Of 25,260 functions compiled, 2,157 are distinct.** The others are the same key, lowered and written again.

| Functions lowered (those taken over left out) | Count | Time |
|---|---|---|
| Library code naming no table (`unsound`, `_tableNamed`, `equal<Int>`), again | 7,407 | 2.38 s |
| Library code of one table (`tableOf<T7>`), first time | 1,860 | 1.89 s |
| Std code at the library's types (`map<Field, TableColumn>`), again | 6,030 | 1.0 s |
| Everything else | 597 | 0.28 s |

Writing JavaScript is alike: **2.6 of its 3.0 s** writes a function written before, and in 17,255 of 17,351 repeats of a function
with code the text differs in nothing but the numbers of the functions and constants it names. 13.3 MB is written, 1.6 MB distinct.

Why the std's sharing misses them: `tables/std/` keeps an entry only where its key names nothing but the std's. A library's
function, or a std function at a library's type, is never kept.

The heaviest functions, all 60 tables together: `tableOf<T>` 1,291 ms (22 ms each), `expr` 230, `soundness.unsound` 147, `query<T, ...>`
119, `_tableNamed` 78, `_columnOf` 72, `equal<Int, Int>` 72.

## What isn't linear

**Tables: linear.** 5.3, 8.2, 13.7, 25.9, 48 s for 15, 30, 60, 120, 240 tables, about 0.19 s each. No part grows faster than that.

**Columns: quadratic**, in lowering `tableOf<T>`'s field loop only. Ten tables:

| Columns | 5 | 15 | 30 | 60 | 120 | 240 |
|---|---|---|---|---|---|---|
| Computing the constants | 2.1 s | 2.2 | 2.6 | 4.0 | 8.8 | 31.7 |
| One `tableOf<T>` lowered | | 24 ms | | 182 ms | | 2,849 ms |

The number of functions doesn't grow with columns: 170 at 15 and at 240. (`decisions.md` says 221, 75 of them made per field; neither
holds in this build.) Three places make it quadratic, each doing work over the whole function for each field. Times are for 10
tables at 240 columns:

1. **`changedBeforeUse`** (`checker/surface/flow/held-reads.ts`), 12.4 s: a read used in a later block walks every block after it, not
   only those between the read and its uses.
2. **`alike`** (`lowering/flow/field-loops/aligned.ts`), 8.9 s: to compare the passes of a field loop it writes *every* register of
   the function as JSON for *each* pass; only the pass's own can differ.
3. **`#isValues`** (`lowering/flow/writer.ts`), 0.65 s: it copies the map of all registers into an array to look one up.

**Memory: 3.2 MB held for each program until the check ends** (three programs for a table and its query). 120 tables reach 2 GB, and **480 tables
crash Node at 4 GB**. 2.5 MB of it is one reference: the `constant runs` table's entry keeps the context it was asked with, which is the whole compiled program.

## What each fix saves

Each was tried in a copied build. **Every compiled program stayed byte for byte the same** (the hashes of 118 programs compared) but
where marked.

| Fix | Size | 60 tables × 15 | 10 tables × 240 |
|---|---|---|---|
| none | | 13.8 s | 31 s |
| A. The three quadratic places | small, three files | 13.3 | **7.5** (A1 alone 18, A2 alone 21, A3 alone 31) |
| B. The run's entry lets go of the program | small | same | not timed; 0.7 MB held for each program, and 480 tables pass, in 92 s |
| C. No hash of the program where nothing is reused (`ista check`) | small | 12.9 | |
| D. The kept entries hold the library's too, not only the std's | medium | **11.3** | |
| **A to D together** | | **10.0** | **7.0**; 480 tables × 15 in 62 s |
| E. The written JavaScript of a function kept, as D keeps its IR | medium | about 7.6, *estimated* | |
| F. One program all constants share, each adding only its own functions | large | about 6, *estimated* | |

- **C** wasn't compared by hash, being the hash. The editor needs it: it is what reuses a run after an edit.
- **D** is the mechanism there is (`KeptEntries`) with a wider test of what may be kept. What it must add: the library can change
  under an editor, which the std can't. A kept entry skips reading the body it stands for, so an edit there must still reach the
  constant: the kept entries keyed by the library's text, and that text logged as read. The trial did neither.
- **E and F** come from the counts above. F replaces E, and drops most of the finishing, `new Function` and V8's compiling as well.
- **None alone reaches 4.2 s.** After F, what is left is the 2.4 s of checking and about 31 ms per table of code only that table has.
  Less of the ORM generic in the row's type would cut that: `tableOf<T>` could read its fields into plain data in a few lines and
  leave the rest to `_tableNamed`, as much of it does already.

**Order I would take them in:** A and B first, as both are plain defects, on `main` still, and B is a crash; then D, then E or F.

## Not covered

- An editor's recheck after an edit, only whole `ista check` runs.
- How `query`'s cost grows with a longer condition.
- Lists of untyped lambdas, a known quadratic of the checker (`debts.md`), which these programs don't hold.

## How it was measured

`ista check` of generated modules, each time taken twice or more but for the largest; a CPU profile at 0.5 ms; and a copied build
with timers and counters around each phase and each function. The timers add under 3%. Numbers in the tables are from one run each,
so differences under 0.3 s mean nothing.
