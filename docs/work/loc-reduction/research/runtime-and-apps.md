---
description: LOC and quality audit of src/{runtime,live,stdlib,packages,project,cli,foundation,documentation} — ranked reductions with evidence, then root causes; read before planning a reduction in those folders
owner: reviewer (audit-hizema)
status: active
applies_to: src/runtime, src/live, src/stdlib, src/packages, src/project, src/cli, src/foundation, src/documentation
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [audit, loc, dry, runtime, stdlib, packages, cli]
---

# LOC audit: runtime and apps

A second witness, not an instruction: check each finding yourself and make your own decision.

## Verdict

The area is about 61k lines, tests included, and it is already well factored. A token clone scan
(exact runs of 40+ tokens, identifier-normalised runs of 75+) found **no exact clone between
production TypeScript files**. What is left is one *shape* written by hand several times, plus test
setup. Expect about **-700 lines**, roughly 200 of them outside this area (finding 1), not thousands.

**How it was checked.** Read in full: runtime production code, std natives, the package codecs and
graph. Read in part: the prelude, `time`, `decimal`, `json`, `futures`, foundation, documentation,
the CLI, and the tests the scan pointed at. Not read: `testing.ista`, `runtime.ista`,
`reactives.ista`, `rpc.ista`, `collections.ista`, `random.ista`, `crypto.ista`, and
`foundation/structures/memo/entries/`; for these only the clone scan speaks.

**Net LOC** is an estimate unless it says *measured*. "Prototyped" means run in a scratch project on
the built `ista`, never in this repo.

## Summary

| # | Finding | Principle | Net LOC | Risk |
|---|---|---|---|---|
| 1 | Exhaustive `default` written as four lines | DRY | -240 repo-wide (-40 here) | very low |
| 2 | Package schema spelled by hand for reading and for writing | Single source of truth | -140 | medium |
| 3 | Snapshot translation walks by hand what `renumbered` walks by schema | DRY, no double standards | -100 | medium |
| 4 | Package-manager tests each carry their own kit | DRY (tests) | -95 | low |
| 5 | `compiledEncoded(lines(…))` nesting | DRY (tests) | -70 | very low |
| 6 | SPEC: mixed `Int` operators, one overload pair per type | Step back | -50 | medium |
| 7 | Run primitives forwarded one by one | Shallow wrapper | -40 | low |
| 8 | "How it ended" in four shapes | No double standards | -30 | low |
| 9 | Graph reachability re-implemented in tests | DRY (tests) | -30 | low |
| 10 | A live start's request in three shapes | No double standards | -20 | low (one public type) |
| 11 | `futures.all`, `any`, `quorum`: one loop three times | DRY | -20 | low |
| 12 | "Is nothing there" decided in two places | No double standards | -15 | very low |
| 13 | Two calendars behind `/std/time` | No double standards | about -10 | medium |

Findings 8 and 10-13 are under 40 lines; each is here as a double standard or a repeated rule.

## Findings

### 1. The exhaustive `default` is four lines, 122 times

- **Principle:** DRY; `foundation/structures/unreachable.ts` is already the home of "can't happen".
- **Where:** measured 122 exact occurrences in `src/`: 88 `never` defaults are in `compiler/`, about
  20 in this area (`runtime` 9, `packages` 6, `cli` 2, `foundation` 2, `project` 1).
- **Evidence:**
  ```ts
  default: {
    const unhandled: never = value;
    return unhandled;
  }
  ```
  A second idiom, `return end satisfies never` (`runtime/host/entries/programs.ts` `stateOf`), does
  the same job, so there are two ways already.
- **One home:** `unhandled(value: never): never` beside `unreachable`; the site becomes
  `default: return unhandled(value);`.
- **Net:** 2 lines a site, about -240. It also throws on a kind that slips past the types, where
  today's form returns it silently.
- **Checked:** `tsc` accepts it with every case handled and reports TS2345 when one is missing.
- **Risk:** very low; one `tsm grep` rewrite.

### 2. The package schema is written once per direction

- **Principle:** single source of truth.
- **Where:** `packages/schema/codec/{lock,manifest,source}.ts` (475 lines), over
  `data-decoding.ts` (131) and `schema-text.ts` (120).
- **Evidence:** every struct has a hand decoder and a hand writer listing the same fields:
  `lockedOf`/`lockedValue`, `pinnedOf`/`pinnedValue`, `sourceOf`/`sourceValue`,
  `decodeManifest`/`manifestText`, `programs`/`programValue`. Inside that:
  - `pinnedOf` and `sourceOf` parse the same `Git(url, ref, dir)` and `Path(dir)`, `Path` line for
    line, with the same "not a variant" guard.
  - Each decoder ends in its own ladder of `x === undefined || y === undefined || …`.
  - `copyPathAt` (lock) and `linkKeyAt` (source) both read a link key, with different reports.
- **One home:** a field table per struct or variant, each field naming its codec (`read` and
  `write`), as zod does for every other persisted format here. Decoding, writing and the
  "all present" check then derive from it. `Decoding`'s collected problems and paths stay.
- **Net:** about -140 after the combinators (not prototyped).
- **Risk:** medium. Diagnostics must keep their codes, order and paths; `lock.test.ts`,
  `manifest.test.ts` and `manifest-check.test.ts` cover them. Two fields need custom codecs: `ista`
  (checked against the toolchain) and `links` (duplicate keys).

### 3. Snapshot translation repeats the snapshot's schema by hand

- **Principle:** DRY; no double standards.
- **Where:** `runtime/host/programs/translation/index.ts` `keptIn` and `translators` (about 90 lines);
  `runtime/host/instances/snapshot/format.ts` `statusWith` and `replayWith` (about 35).
- **Evidence:** the zod schema in `format.ts` already says where every object id, type id and value
  is. `keptIn` lists all 18 fields again to map a few (`seed: snapshot.seed`,
  `sequence: snapshot.sequence`, …), and `translators` does so per object kind. A schema-driven walk
  exists: `renumbered(schema, value, …)` (`definition/references.ts`), whose banner says it finds
  references "never by knowing its shapes", and `translation/plan.ts` already calls it.
- **One home:** `definition/references.ts`, with two more leaf kinds: `object` (a snapshot's object
  id) and `value` (a whole value, handed over and not entered). Then `keptIn`, `statusWith`,
  `replayWith` and the `future`, `endedCall`, `resource` and unshared `cell` translators become one
  call. What means more stays by hand: `execution`, a shared cell, context constants.
- **Net:** about -100.
- **Risk:** medium, from four details:
  - `objectId` is an alias of the same schema object as `bindingId` (`table-ids.ts`), and the walk
    tells kinds apart by identity, so it needs an `indexSchema()` of its own.
  - A weak reference's `target` must not count as reached (`written` relies on it).
  - `instance` renaming runs after the `function` kind, so mapping both would translate twice.
  - `allOf` makes a new persisted field fail to compile here. With the walk a new field is carried
    by its schema instead, which is safer for ids and values and silent for anything else.
- **Related:** `write.ts`, `restore.ts` and `holdings.ts` also list what each object holds, but
  convert to and from live objects, so they are not the same rule. Leave them.

### 4. Package-manager tests each carry their own kit

- **Principle:** DRY; AGENTS.md puts shared helpers in `*.test-kit.ts`.
- **Where:** `cli/commands/packages/package-{manager,lifecycle,security}.slow.test.ts`,
  `cli/commands/packages.test.ts`, `cli/commands/programs.test.ts`,
  `project/packages/packages.test-kit.ts`.
- **Evidence:**
  - Six functions named `manifest` write a manifest's text; the kit's own differs from the three slow
    tests' only in the import line and a name prefix.
  - `vendored`, `lockOf`, `licenseFile` and `hashSuffix` are each defined in two or three of the slow
    tests.
  - `package-manager.slow.test.ts` 147-161 and 355-369 are the same 15 lines (forms at 1.4 and 1.7,
    a router over 1.4), and a near copy stands at 184-201.
- **One home:** `manifest` from `project/packages/packages.test-kit.ts`, taking extra lines; the
  vendor helpers and a `routerOverForms()` beside `vendoring/git.test-kit.ts`.
- **Net:** about -95. **Risk:** low.

### 5. `compiledEncoded(lines(…))`

- **Principle:** DRY.
- **Where:** measured 35 call sites nest `compiledEncoded(` and `lines(` on lines of their own, and 8
  more inline, most in `runtime/host/**`.
- **Evidence:** `translation.test-kit.ts` already has the variadic form, `encoded(...source)`, for its
  own tests. `call(id, start, given)` is likewise defined three times: `translation.test-kit.ts`,
  `host-contexts.test-kit.ts` and `activation.test.ts`.
- **One home:** `encodedLines(...source)` in `compiler/compile.test-kit.ts`; `call` in
  `runtime/runtime.test-kit.ts`.
- **Net:** about -70, and one level less nesting. **Risk:** very low.

### 6. SPEC: one overload pair per operator, not per type

- **Principle:** Step back; a construct that is a case of an existing mechanism.
- **Where:** `stdlib/decimal/decimal.ista` (measured: 20 overloads mixing `Int`, 89 lines),
  `stdlib/math/math.ista` (10 overloads, 26 lines).
- **Evidence:** each one only converts: `fn op_add(left: Decimal, right: Int) -> Decimal: left +
  Decimal(right)`, and the same for `Float`, for every operator, on both sides.
- **Reduction:** generic overloads over traits that exist:
  ```ista
  fn op_add<T: Addable & Subtractable & Convertible<Int>>(left: T, right: Int) -> T: left + T(right)
  ```
- **Prototyped** for `+` and `<` on a user struct: `m + 2`, `2 + m`, `m > 2`, `1.5 + 2` and `"a" + 1`
  all gave the right value. Without `Subtractable`, `"a" + 1` is ambiguous (error 5003), since
  `String` converts from `Int`.
- **Why SPEC:** any type with these traits gains mixed operators, which is new to users.
- **Net:** about -50. The named `divide`, `div`, `floorDiv` and `mod` overloads stay.
- **Risk:** medium: messages of 5003, golden files, and the number of instances in a release build,
  none of which I measured.

### 7. Each run primitive is spelled four times

- **Principle:** deep modules; shallow wrapper.
- **Where:** `stdlib/prelude/run-natives.ts` (96 lines), between the externs in `prelude.ista` and
  `runtime/run/run-primitives.ts` (82), typed by `runtime/natives/run-primitives.ts` (53).
- **Evidence:** 9 of its 14 natives only unwrap, forward and give `null`:
  ```ts
  [keys.of('_settle', future, value)]: fixed(([settling, settled], { run }) => {
    run.settle(given(settling), given(settled));
    return null;
  }),
  ```
- **One home:** one adapter in that file, `doing((run, a, b) => run.settle(a, b))`, which checks its
  arguments and gives `null`.
- **Net:** about -40. **Risk:** low. Removing the interface too is not possible: the layers keep the
  std from importing the run.

### 8. "How it ended" has four shapes and converters between them

- **Principle:** no double standards: one shape per concept.
- **Where:** `InstanceEnd` (`runtime/run/instances/instances.ts`), `PersistedStatus`
  (`snapshot/format.ts`), `InstanceState` (`runtime/instance-state.ts`), `LiveEnd`
  (`definition/run/live-ends.ts`).
- **Evidence:** `finished {outcome, encoded?}` and `panicked {message, trace}` are the same in the
  first three. `commits.ts` `statusOf` turns an `InstanceEnd` into a status and `resident.ts` `endOf`
  turns it back; `standing.ts` `committedState` and `programs.ts` `stateOf` convert again.
- **One home:** `InstanceEnd` as the shared part. `InstanceState` extends it, and a status carries it
  as it is, adding `segmentStartedAt` and `replay`. The persisted text need not change.
- **Net:** about -30. **Risk:** low.

### 9. Brute-force reachability, three times

- **Principle:** DRY.
- **Where:** `foundation/structures/graphs/strongly-connected.test.ts` 12-26 and
  `foundation/structures/memo/entries/entries.test.ts` 51-65 are identical (115 tokens);
  the closed sets' test has a third over a map of edges.
- **One home:** `nodesReachedFrom` (`graphs/reachable.ts`), as the dominators' test uses, started
  from a node's targets ("by one edge or more"). It has tests of its own, so it can be the oracle here.
- **Net:** about -30. **Risk:** low.

### 10. A live start's request is renamed twice on its way in

- **Principle:** no double standards; a converter owned on both sides.
- **Where:** `live/program.ts`, `runtime/program.ts`, `runtime/host/entries/programs.ts`.
- **Evidence:** `LiveStart {function, name}` becomes `Start {key, instance}` through five conditional
  spreads, and `deployedStart` turns `key` back into `function` for `StartRequest`.
- **One home:** `StartRequest`'s names throughout, `Start` adding only the run's name.
- **Net:** about -20. **Risk:** low; `LiveStart` is public, so keep its names and change the inner
  one. Five test files and kits outside `live/` import `runtime/program.ts`.

### 11. One arrival loop in three functions

- **Principle:** DRY.
- **Where:** `stdlib/futures/futures.ista` `all`, `any`, `quorum`.
- **Evidence:** all three await a `First` of what is out, drop the position and sort `Ok` from `Err`.
  They differ in how many `Ok`s they need: every one, 1, and `n`.
- **One home:** a private `_arrived(n, futures) -> Result<Map<Int, T>, Map<Int, E>>`. A map keeps the
  order of arrival, so `quorum` reads `values()`, `all` reads by position, and `all`'s error is the
  first one in.
- **Prototyped** for `all`: right values in position order, and the first error to arrive.
- **Net:** about -20. **Risk:** low; `any([])` must stay `Err([])` and `quorum`'s bounds check stays
  its own.

### 12. "Nothing is there" is decided in two places

- **Principle:** no double standards.
- **Where:** `project/project-files.ts` `isNothingThere` (ENOENT or ENOTDIR, private, used twice);
  `cli/directory-store.ts` tests ENOENT by itself, twice, in the same try/catch shape.
- **One home:** `orNothing(read)` beside `isSystemError` in `project/errno.ts`, for all four sites.
- **Net:** about -15. **Risk:** very low.

### 13. `/std/time` has two calendars

- **Principle:** no double standards; "prefer .ista over natives".
- **Where:** `stdlib/time/time.ista` `_civilDays`, `_civilDate`, `_daysInMonth`, `_yearText`;
  `stdlib/time/zones.ts` natives `toString(DateTime)`, `weekday`, `addDays`.
- **Evidence:** a `Time` is written as ISO text in Istalang, a `DateTime` by Temporal, though
  `_wallClock` reads both. `weekday` and `addDays` need no zone, only the day count `_civilDays`
  gives.
- **One home:** the three in `time.ista`; Temporal is left with what needs zone data.
- **Net:** about -10 (three natives and their externs go, a few Istalang lines come).
- **Risk:** medium: an invalid `DateTime` built by hand must still panic, which Temporal does today.

## Looked at and dropped

- **`log.ista`'s eight functions into four** by defaulting `fields` to `[:]`: prototyped, and refused
  (error 5300, an empty `[:]` for a type parameter).
- **The ISO oracle** (`iso-oracle.test-kit.ts`, 131 lines) replaced by Temporal: only `durationText`
  can go (about -15). Temporal also reads `pt1s` and `PT0.0001S`, which the std refuses.
- **A derived text codec** for the `toJson`/`fromJson` pairs of `Time`, `Duration`, `Zone`,
  `DateTime`, `Decimal` and `Regex` (8 lines each): the compiler work would cost about what it saves.
- **Native keys** (`keys.of('_settle', future, value)`) repeat the extern's signature, but
  `istalang/live` ships no compiler to derive them, and `natives.test.ts` holds the two together.
- **`wellKnown`** tops the clone scan; it is a table of distinct data.

## Root causes

1. **Schemas validate; only one walker derives from them.** The project states shapes well (zod for
   formats, `package.ista` for manifests) but mostly writes the traversal of a shape by hand. The
   schema-driven walk in `definition/references.ts` is seen as "a Definition's", so the snapshot, also
   zod, didn't reach for it (2, 3).
2. **Safety idioms were settled by copying, not by a unit.** Four-line `never` defaults, and leaving
   out an undefined field by either `allOf` or `...(x === undefined ? {} : { x })`: `write.ts` uses the
   spread for the objects `translation/index.ts` builds with `allOf`. The second pair is a double
   standard with little LOC in it: pick one (1).
3. **Each layer names its own version of a boundary concept.** Run, snapshot, host and live entry each
   declared how a run ends and how one starts, joined by converters (8, 10).
4. **Test kits grow per file.** `docs/reuse/testing.md` lists the kits, but nothing fails when a test
   writes its own `manifest` or `call`; `tsm.json` leaves tests out of the cohesion check (4, 5, 9).

**Suggested order:** 1, 5 and 12 are mechanical; then 4, 7 and 9; then 3 and 2, each its own change.
6 needs a spec decision first.

## Seen elsewhere

- `compiler/`: 88 of the `never` defaults of finding 1; `definition/` 15, `codegen/` 3, `editor/` 1.
- `compiler/checker/diagnostics/{index,patterns}.ts`, `cli/report.ts`, `sync.ts`, `verify.ts`: the
  plural `${n === 1 ? '' : 's'}` is written out six times; `report.ts` has a private `counted`.
- `stdlib/runtime/key-of.test.ts`: its input is only `.ista` text and its assertions only run values,
  so by AGENTS.md it belongs in `test/conformance/19-standard-library/`.
- `editor/lsp/{diagnostics,served-projects}.test.ts` also write `package.ista` texts by hand; check
  them against finding 4's kit.
