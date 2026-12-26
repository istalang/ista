---
description: who consumes the checker's constant walk (rules/computation) and its ConstantForm, which builds run with no runner, what blocks deleting the walk or cutting it to a literal reader, and line estimates; read before changing rules/computation or P3
status: active
applies_to: src/compiler/checker/rules/computation, src/compiler/checker/rules/annotations, src/compiler/lowering/tables/constants.ts
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [research, constants, annotations, compile-time]
---

# Consumers of the constant walk (raw, at dbeb428081)

Companion to `annotation-values.md` (what annotation values use) and `compile-time-machinery.md`.
Paths under `src/compiler/` unless said otherwise.

## Entry points

`computeConstant` has two importers outside `rules/computation/`:

- `checker/constructs/declarations/constants/constants.ts` (`ConstantChecks.#computed`; calls `run`, or `data` in a data module).
- `checker/rules/annotations/value.ts` (`annotationValue`; calls `refused`; rejects any `any` in the result).

Everything else reads the result, `ConstantForm` (`checker/surface/declared/constants/constant-form.ts`), which stays
whoever produces it (`side-programs/result-forms.ts` already produces one from a run).

## Consumers

### (a) Well-known annotations the compiler reads while checking

| Reader | Annotations | Reads from the form |
|---|---|---|
| `rules/annotations/index.ts` `textsOf`/`jsonNameOf`/`waypointOf`/`suiteTitleOf` | `JsonName`, `Waypoint`, `Suite` | String fields of a struct |
| `rules/annotations/index.ts` `#templateProblem`, `hints/index.ts` `#textsOn`/`#warning` | `OnEmpty`, `OnUnmet`, `MustUse`, `Warn` | String fields |
| `rules/annotations/index.ts` `fieldHas`/`carries` | `JsonSkip`, `JsonBigInt`, `BlocksRelease`, `MustUse` | presence only (`carries` reads syntax alone, `annotationTypeHead`) |
| `rules/lifetimes/type-facts/externs.ts` `externHeldOf` | `Holds<T>` | the annotation's type argument, no value |
| same, `isUnboundedSize`/`takes`/`sends` | `UnboundedSize`, `Takes`, `Sends` | presence |
| same, `heldAliveOf`/`checkHoldsAlive`/`namesClaimed` | `HoldsAlive` | `Map<String, Array<String>>`; `checkHoldsAlive` also reads syntax for spans |
| `lookup/key-denotations.ts` `keptParameterDenotations` | `HoldsAlive` | only that it checked |
| `compile.ts` `suitesOf`, `lowering/flow/waits/waypoints.ts` | `Suite`, `Waypoint` | String |
| `surface/declared/annotations/annotation-answers.ts` `declarationAnswer` | `TypeName` | built by the compiler, no walk |
| `rules/annotations/placements.ts` `instanceDependent` | any field/function annotation | `typesIn(form)` open keys; lambdas' syntax |
| `rules/annotations/index.ts` entry `equal` | any | `sameForm` |
| `rules/durable-keys/index.ts` | any | syntax only, no form |

Declarations (all in `src/stdlib/`): `json.ista` `JsonName{name: String}`, `JsonSkip`, `JsonBigInt`; `prelude.ista`
`Warn{message: String}`, `BlocksRelease`, `OnEmpty{message: String}`, `OnUnmet{message: String, note: String = ""}`,
`MustUse{message: String = ""}`, `Waypoint{label: String}`, `TypeName{name: String}`; `testing.ista`
`Suite{title: String}`; `lifetimes.ista` `Holds<T>`, `HoldsAlive{into: Map<String, Array<String>>}`,
`UnboundedSize`, `Takes`, `Sends`.

**Only non-scalar field: `HoldsAlive.into`.** A literal reader can read all of them from syntax plus name resolution,
given: positional and named arguments, the two `""` defaults, map and array literals, and the type argument of
`Holds<T>` (from the checked type). Names of constants are allowed by the spec there (`checkHoldsAlive`: "its value
computed from constants"); a reader that takes none narrows that.

### (b) Builds with no runner

| Composition root | Runner | Needs a constant value? |
|---|---|---|
| `src/project/packages/manifests.ts` `schemaProgram` (`readManifest`, `readLock`, `declared`) | none | yes: `constantReadingOf` (`compile.ts:~429`) then `dataOf` |
| `src/project/project.ts` `loadProject` data modules (`dataModules: [rootManifest, rootLock]`) | caller's | yes; a call is refused as `dataModule` even with a runner |
| `src/cli/commands/fmt.ts` | `undefined` | no, formats only |
| `src/cli/commands/packages/vendoring/sync.ts` `listExterns` | `undefined` | no ("Only the extern declarations are read") |
| `src/documentation/index.ts` `describeModules` | `undefined` / none | no constant value read found |
| editor sweeps (`src/editor/lsp/providers/*.sweep.ts`, `checkProgram`) | none | diagnostics only |
| `cli/commands/check.ts`, `build.ts`, `test.ts`, `lsp.ts` + `editor/lsp/served-projects.ts`, `documentation/checking.ts` | passed | yes |

`src/editor/language-service`: no read of a constant's value found. Formatter: none.
Every no-runner check still checks the std it loads, so std annotations (group a) are read with no runner.

### (c) User annotation values, `annotation<A, S, K>()`

- **Runtime read serializes the checker's form; the expression is not re-lowered.** `lowering/flow/operations.ts`
  (`case 'annotation'`) → `lowering/flow/annotation-values.ts` `annotationValue` → `annotationForm(readers, asked, type)`
  → `lowering/tables/constants.ts` `constantValue` → `context.constant(...)`.
- Only lambdas in it are lowered from syntax: `ConstantCode{kind:'lambda', owner:{kind:'annotation'}}` →
  nested entry over `checker.annotations.bodyOf` (`declared-types.ts` `bodyOfOwner`).
- `annotationForm` also substitutes the declaration's type arguments into the form (`withTypesMapped`).
- Because it is a constant, instances differing only in it fold (banner of `annotation-values.ts`,
  `tables/folding/`).
- Other readers of the same forms: entry headers (`lowering/tables/tables.ts` `declarationHeader`,
  `#functionAnnotations`, `type-table/layouts.ts:235`) via `annotationValues`; the program interface's JSON
  (`program-interface/described-annotations.ts` `walkedAnnotations`, `declaration-annotations.ts`,
  `description.ts`), which walks forms and lists the functions they name as starts.

### (d) Constant values the checker needs while checking

- Literal types from constants, constants in types, match exhaustiveness, array sizes, decided conditions: **not
  found**. `typeof`/body reads use the type only (`constantTypeNamed`, `namedValueType`; the header of
  `constants.ts`: "checking a body never computes a value").
- Flow IR constant forms come from `literalForm` (`rules/flow/build/expressions/index.ts`), not the walk.
- Field defaults: computed by the walk only when a constant or annotation omits a field
  (`index.ts` `#defaultValue`). Lowering lowers defaults as code (`functions/frames.ts`, owner `defaults`).
- Values computed during checking are used only by: annotation reads (a), `annotation` calls inside constants and
  annotations, other constants' values (`valueNamed`), and the constant's own diagnostics
  (`declarations.ts:326` `checker.constantOf(node)`).

### (e) Lowering's reads of a top-level constant's form

| Reader | Use | Shapes |
|---|---|---|
| `tables/constants.ts` `constantValue` | the Definition's constant | all |
| `flow/places/parts.ts:383`, `checked-reading.ts` `valued` | read a constant; none = `LoweredMistake` | all |
| `synthesized/boundary/starts/held-functions.ts`, `constant-places.ts` | starts for functions a constant holds; lambda identity and owner | function, containers, member, any |
| `starts/unread-starts.ts` | has a value or not | presence |
| `program-interface/constant-export.ts`, `constant-leaves.ts` | `--const` JSON; leaves passed to a side program as forms | all |
| `side-programs/side-calls.ts` | side-call arguments (`SideArgument.form`) | all |
| `compile.ts` `constantReadingOf` + `surface/declared/constants/constant-data.ts` `dataOf` | manifest/lock | primitive, struct, variant, array, map, member (unwrapped) |

## Could lowering lower the expression directly?

- **Constants: yes for producing the value** (P3): lower the initializer as a body (owner `constant` exists), run it in
  a side program, read back with `result-forms.ts`. The Definition stores values, not code, so a run is required; the
  walk can't be replaced by lowering alone. Lambdas read back keep identity only when captureless and owned by a
  constant/annotation (`functionForm`, "a lambda the call made" otherwise).
- **Annotation reads in code: technically** (lower the expression at each read), but entry headers, type layouts and
  the interface need the *value* at build time, and folding relies on it being a constant.

## Blockers to deleting the walk

1. **No-runner builds** (`package.ista`, lockfile, and std annotations in every such check) need values.
2. **Annotations are read during checking.** `namedOn` is called by lifetime facts, must-use, placements, JSON forms.
   A run lowers bodies, which asks the checker for the same facts: cycles. Entry-table recursion would turn them into
   5027/5961 (`rules/annotations/cycles.ts`) on the std's own annotations.
3. **Editor cost:** a run per non-literal value per snapshot (6.4 ms a reduction, 45 the first:
   `spike-type-from-a-run.md`); std annotations are on every program.
4. **Open type arguments:** a struct declaration's annotation may name type parameters (`@Holds<T>`,
   `annotations/index.ts` banner); a run needs closed instances. The walk keeps them symbolic and
   `annotationForm` substitutes per read. A run would be one per instantiation.
5. **Entries and layouts** take annotation values while lowering (`tables.ts`, `layouts.ts`): a run nested in lowering.
6. Ordering/failure behaviour: a run answers `reachesMistake` with no value where the walk still answers.

So: **the walk can't be deleted while literal data must be read with no run** (1, 2). It can shrink to a literal
reader; how small depends on what the spec lets literal data include.

## What a literal reader without conversions breaks

- Measured: every `package.ista` and `package-lock.ista` in the repo (24 manifests and 12 lockfiles, plus the std schema module,
  which isn't one) read through an instrumented copy of `fittedForm` in the scratchpad. **Only union wrapping
  (`Fit.into`) appears** (24 logged, all `conversion: none` + `into`): a `String`/`none` into an optional field, as the
  default `homepage: String? = none`, once per manifest. No `numeric`, `base`, `parts`, `tupled`, `anonymousStruct`, `async`, `context`,
  `any`.
- `into` isn't a conversion kind but the reader must do it, or every `Package` literal fails.
- Also needed: omitted field defaults (`description: ""`, `authors: []`, `programs: [:]`, `links: [:]`,
  `homepage: none`, `Program.hosts`, `Source.Git.dir`), struct and variant constructors, maps, arrays.
- Not used by manifests but allowed today in data modules: names of constants, spreads, numeric widening.
- Annotation values: `base` twice, `any` once (refused) (`annotation-values.md`).

## Lines

| File | Lines | Needed by | Under a literal reader without conversions |
|---|---|---|---|
| `index.ts` | 370 | a, b, c, constants | ~270: drops lambda, function names, call arm |
| `forms.ts` | 328 | constants, c; b needs `into` only | ~90: `Outcome`, `into`, `itemsOf`, `pairOf`; `convertedForm` and parts go |
| `constructors.ts` | 221 | a (struct literal, defaults), b, c | ~180: `functionCall` route goes |
| `calls.ts` | 85 | constants only (not a, b, c) | 0 |
| `named-functions.ts` | 78 | c (function named in an annotation), constants | 0 |
| `scope.ts` | 69 | all | ~40: `ConstantCalls` goes |
| `annotation-calls.ts` | 45 | constants and c (`annotation` inside a value) | 0 |
| **total** | **1,196** | | **~580** |

Estimates, not measured. Further cuts, each a spec change:

- Drop `annotation` reads, lambdas and function names from annotation values (ORM's 47 lambdas go with P1d and type
  arguments): they are what keep `annotation-calls.ts`, `named-functions.ts` and `async`/`context`.
- A syntax-only reader for group (a) alone (strings, presence, one map): ~100–150 lines, but it serves neither
  `package.ista` nor user annotations, so those still need another producer.

P3 as written (`plan.md`) keeps annotation conversions (`async`, `context`, functions, `annotation` reads), so under it
only `calls.ts` and the constants-only arms go.

## Duplication: walk vs lowering

| Walk | Lowering | What is doubled |
|---|---|---|
| `forms.ts` `convertedForm` | `functions/fits/index.ts` `convertedValue` | the same switch over `Fit['conversion']` |
| `forms.ts` `partsForm`/`recordForm`/`collectionForm` | `functions/fits/parts.ts` | part-by-part conversion (both over `conversionParts`) |
| `forms.ts` `heldForm` | `values/into-any.ts` | what an `any` holds |
| `forms.ts` `convertedFunction` | `functions/fits/layout-changes.ts`, `wrapping.ts`; `tables/constants.ts` `'converted'` | function conversion |
| `forms.ts` `fittedForm` (`into`) | union wrapping in `functions/fits/index.ts`, `values/variant-values.ts` | member choice |
| `constructors.ts` `boundForms`/`structForm`/`variantCall` | lowering's call binding and struct construction | argument binding, defaults, field order |
| `named-functions.ts` | `flow/operations.ts`, `dispatchedWitnesses` | function as value |

`annotationForm` is already shared (one home). `result-forms.ts` `formOf` is the inverse of
`tables/constants.ts` `persistedValue`, not a duplicate of the walk.
