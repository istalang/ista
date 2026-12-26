---
description: a throwaway spike of deleting the checker's value walk (rules/computation) — annotation values and constant initializers lowered and run as whole bodies, a 127-line literal reader for what must be read with no run; what worked unchanged, what the walk checks that a run doesn't, runs nested in lowering, a runner for manifests and its cost, test results and line counts; read before rewriting P3 or deciding what of rules/computation stays
status: active
applies_to: src/compiler/checker/rules/computation, src/compiler/checker/rules/annotations, src/compiler/checker/constructs/declarations/constants, src/compiler/lowering/synthesized/side-programs, src/project/packages/manifests.ts
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [compile-time, constants, annotations, spike, research]
---

# Spike: no value walk

Built on a copy of this branch at `dbeb428081`, in
`/private/tmp/claude-501/s/406181031551/scratchpad/spike-walk/` (`src` patched, `dist` by `npx tsdown`; `git log` there
is the spike, 14 files, +384 −16, instrumentation included). Probes and results are in its `t/`. Nothing in the
worktree changed. Companion to `value-walk-consumers.md` (who reads the walk's result).

The question: can `rules/computation/` (1,196 lines, non-test) go, with one rule in its place: *a constant's
initializer and an annotation's value are a body, lowered and run like any other; code that needs a value with no run
reads literal syntax*.

## What was built

The spike switches by the environment variable `SPIKE`, so one build runs every mode.

| Piece | What |
|---|---|
| A body request | `ConstantEvaluator.evaluateBody(owner, root, checkedClean)`: the whole body of a `constant` or `annotation` owner (both are `BodyOwner`s already), lowered as a function of no parameters (`FunctionLowering.lowerValue`, 8 lines beside `lowerAccessor`) into a side program, run, read back by `result-forms.ts`, unchanged |
| `ann` | An annotation's value by that request, in place of `computeConstant` |
| `const` | A top-level constant's initializer by that request, where a runner is given and the module isn't a data module |
| Fieldless | An annotation whose struct has no field is its type: `{ kind: 'struct', type, fields: [] }`, no run, no walk |
| `tiny` | `rules/annotations/literal-value.ts`, 127 lines with its banner: literals, a struct literal of them (an omitted field's declared default read the same way), arrays, maps, tuples, a union wrap; anything else is undefined and goes to a run |
| `bare` | A side program's entry headers and type layouts carry no annotations |
| Manifests | `schemaProgram` given a runner and no `dataModules` |

Fallbacks kept in the spike, each counted: no runner given, and an annotation naming a type parameter, go to the old walk.

## Headline

- **It works.** With every annotation value (but fieldless and open ones) and every constant with a runner computed
  by a run, the quick tier passes 14,149 of 14,180 tests; the baseline in the same copy passes 14,178 (the two it
  fails are the copy's: `own-install.test.ts`, `vscode-grammar.test.ts`).
- **The builds are byte for byte the same.** `ista build` of `examples/orm/shop` and of
  `examples/hosted-app/ista/showcase` (3.4 MB of JavaScript, 73 KB of interface JSON) with the walk and with runs:
  `cmp` finds no difference in the module or the interface.
- **Runs nested in lowering work, with nothing added.** A value is an entry of the checker, computed on first demand,
  so lowering asking for one starts a run inside itself, as a constant's call already does today.
- **The walk is also a rule book.** Four things it refuses are not refused by a run: a captured local, an open type
  parameter, a call in a data module, a lambda reaching the function it annotates. Each needs a small rule of its own.
- **Manifests have no runner by the spec, not by accident** (§13.2: "its constants call no function"). Given one, they
  read correctly and cost about 65 ms a command.

## Tests

Quick tier, `npx vitest run --project quick`, the copy's guard for an install of its own switched off.

| Mode | Passed | New failures |
|---|---|---|
| baseline (`SPIKE=""`) | 14,178 | none |
| `ann const` before the fieldless rule | 8,387 of 11,343 | 2,988: one cause, below |
| `ann const` | 14,149 | 28 |
| `ann const bare` | 14,149 | the same 28 |
| `ann tiny const bare` | 14,148 | the same 28, and one more |

**The 2,988.** The std's `@Holds<T>{}` on a generic extern struct names its declaration's type parameter. A run needs
closed types, so lowering crashed (`A parameter type can't reach lowering`) in nearly every program. The fieldless rule
ended all of them: `Holds<T>` has no field, and its readers take its type argument, never a value
(`externs.ts` `externHeldOf`).

**The 28.**

| Tests | Why | Kind |
|---|---|---|
| 12, `constant-calls.test.ts` | the test kit's fake evaluator has no `evaluateBody` | the kit's |
| 7 conformance files | 5026 no longer reported: `1 + 2`, `p.a`, an `if` now compute | intended |
| 2 conformance files | 5976 (a shared struct or a host's value from a call) is now 5973, said as the read-back says it | a message to settle |
| 1, `boundary-invalid-annotations` | 5909 for a call in an annotation gone; the value now computes, so 5907 (a JSON name clash) is found | intended |
| 1, `invalid-annotation-reads` | `@NameOf{annotation<TypeName, T>()}` on `struct Open<T>` was 5909; the run gave a value silently | a rule missing |
| 1, `invalid-annotation-code` | `@Tag{cb: fn(): n}` on a local function, `n` the enclosing parameter: a crash (`Value 2 was never checked`) where the walk gave 5909; and 5914 (a lambda calling `value<T>()`) not reported | a rule missing |
| 1, `invalid-warn` | `@Hook{fn(): f()}` on `fn f`: a new 5961 | a cycle a run makes |
| 3, `constant-call-reaches.test.ts` | a run where none was expected (a module with 4025 or 4005 elsewhere), 5027 reported twice | reach rules to redo |
| 1, `program-interface-constants.test.ts` | `any(Shows)` holding `Pair<Int - 0>`: the walk keeps the type as spelled, the run gives it normalized | identity of a held type |

The one more under `tiny`: `annotations/warn.test.ts`, a workspace with no runner whose `@Warn` names a constant of
another module. The reader follows no name, and there is nothing to run.

**The language service's tests** (731, run with a config of their own since the slow tier builds first): 731 pass with
the walk, 730 with runs; the one is the captured-local crash, the corpus holding that conformance file. Almost none of
them has a runner (4 runs in all), so an editor's recheck after an edit with runs is **not tested** here.

## What ran, counted

Every value computed across the quick tier under `ann tiny const bare`, one mark each.

| Annotation values | Count |
|---|---|
| fieldless, its type alone | 3,167 |
| read by the 127-line reader | 3,405 |
| run | 73 |
| no runner, and no literal data | 2 |
| names a type parameter (the old walk) | 6 |

| Constants | Literal data by the reader | Not |
|---|---|---|
| a runner given (run) | 1,028 | 1,309 |
| no evaluator, in tests making a checker without one | 197 | 170 |
| data modules (manifests, locks) | 106 | 313 |

- Under `ann lit const bare` (a syntactic test of "literal", the walk reading those): of the annotation values a
  checker with no runner computed, **417 were literal and none needed a run**.
- The 170 and the 313 are what a runner-less reader of 127 lines can't give: function values, variants with fields,
  names of constants.

## Unknown 1: runs nested in lowering

Entry headers (`tables.ts` `declarationHeader`, `#functionAnnotations`), type layouts (`layouts.ts`) and the interface
(`program-interface/`) take `checker.annotations.of(…)`, an entry. With a run behind it, the first to ask starts the
run, wherever it stands.

| Build | Body runs | Asked from checking | From the program's lowering | From inside another side program's lowering |
|---|---|---|---|---|
| `examples/orm/shop`, `ista build` | 60 | 18 | 16 | 26 |
| `hosted-app/ista/showcase`, `ista build` | 40 | 19 | 21 | 0 |
| `examples/orm/shop`, `ista check` | 59 | 37 | 0 | 22 |

- Both builds' output is identical to the walk's, module and interface.
- `bare` (no annotations in a side program's headers and layouts) changed no test and no count, so it isn't needed for
  correctness. It would spare a side program the values of everything it reaches.
- **One real consequence: a body's lambdas are lowered though never called.** A function value is part of the value, so
  its code is in the side program, and `CheckedClean` checks the item of each function it reaches *whole*, its
  annotations among it (`checked-clean.ts`: "a mistake in its annotations or its signature stops the call"). So
  `@Hook{fn(): f()}` on `f` reaches `f`, whose check asks for the annotation computing: 5961. The walk never lowered the
  lambda. Either the clean check leaves an item's annotations out, or this form is the cycle it reports.
- `Annotations.bodyOf` reads the value before the body ("make the value the first dependency"); with a run the value
  reads the body, so the order flips. The spike drops the line; an editor asking for the body first is not tested.

## Unknown 2: a runner for `package.ista` and lockfiles

**Why none today.**
- The spec: §13.2, "`package.ista` … imports only from `/std`. The toolchain reads it by compiling it and taking the
  constant's compile-time value, which it reads as data, so its constants call no function." `schemaProgram` lists the
  file in `dataModules`, and `calls.ts` refuses a call there (`dataModule`), runner or not.
- The layers: `project` may import `definition` but not `runtime`; a runner is made by the apps
  (`cli/compile-entry.ts` `loadedSideRunner`) and handed down. `loadProject` already takes one (`sideRunner`);
  `readManifest`, `readLock`, `declaredManifest`, `declaredLock` take none. `declaredManifest` runs on every project
  load, an editor's at every keystroke of the manifest (kept by text, 64 entries).
- Reading a vendored dependency's manifest runs nothing of the dependency.

**With one** (`t/manifest.mjs`, `examples/hosted-app/uikit`, three runs each, a quiet machine):

| | As data | By a run |
|---|---|---|
| loading the runner's modules (runtime, natives), once a process | 0 | 36 ms |
| first manifest | 128–139 ms | 154–161 ms |
| lockfile | 5.1–5.7 ms | 7.1–7.5 ms |
| a second manifest | 11.6–11.9 ms | 12.8–15.1 ms |

About 65 ms added to a command reading one manifest and its lock. Both decode to the same values. A side run refuses
the clock, random values, the log and a host, and spends fuel, so a dependency's manifest that ran code could at worst
spend its fuel (about a second).

`fmt`, `listExterns` (`sync.ts`) and `describeModules` make a checker with no runner and read no constant's value.

## What the walk checks that a run doesn't

Each is refused today inside the walk, so each needs a home once the walk goes.

| Rule | Today | With a run |
|---|---|---|
| A value is closed: no local of an enclosing function | 5909, the walk finds an identifier that is no constant | a crash in the flow writer; needs a check of the body's free variables |
| No type parameter of the declaration (5914, and 5909 for an `annotation` read at an open type) | the form's types (`placements.ts` `instanceDependent`), the walk's refusal | a wrong value or a crash; needs a check of the checked body's types before a run |
| A struct declaration's annotation *may* name its type parameters (`@Tag<T>{name: "x"}`) | kept symbolic, substituted at each read (`annotationForm`, `withTypesMapped`) | one run per closed instantiation: the request at the owner's closed type arguments, which the spike doesn't make (6 values in the tests) |
| A data module calls nothing (§13.2) | `calls.kind === 'data'` | a check over the module's resolved calls, or the rule dropped |
| No value of an `any` type in an annotation (5919) | on the form | on the form, as now; the spike keeps it |
| A shared struct or a future from a call (5976) | refused before the run | refused at the read-back, as 5973 |
| A panic, spent fuel, a refused capability | at the call | at the whole value; the trace still names the function (`at /pkg/b3.boom (…)`, `at computed value (…)`) |

## How small it gets

`rules/computation/` today: `index.ts` 370, `forms.ts` 328, `constructors.ts` 221, `calls.ts` 85,
`named-functions.ts` 78, `scope.ts` 69, `annotation-calls.ts` 45; 1,196, and 248 lines of tests.

| End state | `rules/computation/` | In its place |
|---|---|---|
| Every value by a run where it isn't literal data; manifests given a runner | 0 | the reader, 127 (measured); the body request, about 40 in `side-programs/`; the rules above, 60 to 100 (estimated) |
| The same, manifests staying run-free | 0 | the reader with variants that have fields and names of constants, about 200 (127 measured, the rest estimated from `constructors.ts`) |

- Net, non-test: about 950 lines fewer in the first, about 880 in the second. P3 as planned removes `calls.ts`, 85.
- Gone with it: the five pairs of conversions the walk mirrors from lowering (`forms.ts` against `functions/fits/`,
  `values/into-any.ts`, `tables/constants.ts`).
- Stay: `ConstantForm` (377) as what a value read back is, `result-forms.ts` (255), `tables/constants.ts` (133),
  `annotation-answers.ts` (200).
- An annotation's value may then hold anything a constant's may: a call, an operator, a template, an `annotation`
  read with `??` (`t/a2.ista`, `t/b2.ista` run). That is rule 7 of the design reversed, at no cost in code.
- Tests making a checker with no runner and computing non-literal constants (170 computations in the quick tier) need
  a runner in their kits.

## Cost

| | Walk | Runs |
|---|---|---|
| `ista check`, `examples/orm/shop` | 5.33–5.36 s | 5.40 s (59 body runs) |
| `ista check`, `hosted-app/ista/showcase` | 6.54–6.59 s | 6.67–6.71 s (36 runs, 76 ms inside them) |
| the same with the reader | | 6.78–6.80 s (24 runs) |

About 2 ms a run for a small value. The reader saves nothing measurable on these; it is what a checker with no runner
reads by.

## Probes (`t/`)

| File | Shows |
|---|---|
| `a1.ista` | annotations by a run: a default, a lambda, a variant, an array, `@JsonName` read by the codec: `"user 3 5 2 {\"name\":\"x\",\"user_id\":1}"`, as the walk |
| `a2.ista` | `const sum = 1 + 2 * base`, an `if`, `made.weight`, `[1, 2, 3].map(…)`, an annotation with a template and a call: `"41 big 41 3 60 2 calc big 81"`; 5026 and 5909 with the walk |
| `b1.ista` | `@Tag<T>{}` with a defaulted field on `struct Box<T>`: the crash, then the fallback |
| `b2.ista` | an annotation reading another's through `annotation` and `??`: `"first"` |
| `b3.ista` | 5961 and 5027 cycles as today; a panic in an annotation's call; 5973; 5919 |
| `w.ista` | `@Hook{fn(): f()}` on `f`: 5961 |
| `n1.ista` | where runs are asked from |
| `manifest.mjs` | a manifest and a lock as data and by a run, timed |

## Not determined

- An editor's recheck after an edit, with a runner: the language service's tests give almost none.
- A run per instantiation for an annotation naming its declaration's type parameters.
- Whether the clean check can leave an item's annotations out without letting a mistake through.
- The reader's 200 lines for manifests: 127 are measured, the rest is an estimate.
- The slow tier and the nightly tests were not run.

## Second pass: the edges cut (the plan review's points 3 and 4)

Two more switches in the same copy (`SPIKE` words `cols` and `clean`; commit `spike: cols, clean, editor probes`),
65 lines added over 7 files. The mode run is `ann tiny const cols clean`.

### Who reads a Definition's `annotations` (the worktree, at `1792eb9396`)

The columns: `functions[].annotations` (`definition/tables/functions.ts`, `common`), `types[].fields[].annotations` and
`types[].variants[].fields[].annotations` (`definition/tables/types.ts`, `field`).

| Where | What it does with them |
|---|---|
| `lowering/tables/tables.ts` `entryHeader`, `nestedHeader`, `declarationHeader`; `tables/type-table/layouts.ts` `fieldsOf`; `tables/constants.ts` `annotationValues` | **writes** them, the checker's forms through `constantValue` |
| `definition/validation/references.ts` (`words`, three paths) | validation: no annotation holds a handle |
| `definition/run/run-tables.ts` `runFieldOf` | drops a field's; `runFunctionOf` copies none. The built module holds none (`built-module.test.ts` asserts it) |
| `lowering/tables/keys/lowered-fingerprints.ts` `placed` | blanks them, so a fingerprint doesn't see them |
| `optimizer/shared-entries.ts` | carries them (its banner) |
| tests asserting them | `rules/annotations/constants.test.ts`, `rules/computation/lambdas.test.ts`, `rules/computation/variants.test.ts` |
| fixtures spelling them | `definition/definition.test-kit.ts`, `validation/parts/parts.test.ts`, `validation/references.test.ts` |
| `docs/arch/definition.md` | lines 205, 285 ("for tools"), 351, 371 |

Not readers, each checked: the interface JSON (`program-interface/description.ts`, `declaration-annotations.ts`,
`described-annotations.ts` ask `checker.annotations`); an `annotation` read in code (`flow/annotation-values.ts`, the
checker's `annotationForm`); the tests table (`compile.ts`, `suiteTitleOf`); waypoints (`flow/waits/waypoints.ts`,
`waypointOf`). `codegen`, `runtime`, `hosting`, `live`, `cli`, `project`, `stdlib`, `examples`, `website`, `scripts`:
no mention. The package exports no Definition (`package.json` `exports`). So the review's reading holds: validation and
tests only.

**In the spike** the columns are emptied by the switch (`bare()` true everywhere under `cols`), so lowering never asks
for an annotation to write a header or a layout. The schema fields themselves, the three validation paths, the fixtures
and the format's version are not touched: mechanical, not done.

**What emptying them changes in a build.**

| | With the columns | Without |
|---|---|---|
| `examples/orm/shop`, JavaScript | 1,998,331 bytes | 1,989,043 (9,288 fewer) |
| `hosted-app/ista/showcase`, JavaScript | 3,431,282 | 3,430,616 (666 fewer) |
| interface JSON, both | | the same but `body.program`, the module's hash |

The annotations' own types and the lambdas they hold leave a program that never reads them (in the shop: `target<…>`,
`columnNameOf`, `tableName<_>` instances), so type and function numbers shift: `test/golden/emitted.test.ts` ("callers")
differs by one type number, 39 to 36. The first pass's "byte for byte the same" holds for runs alone, not with the
columns gone.

### The clean check without an item's annotations

`checkFunction` split in two (`declarations.ts`): an entry of its own, "function checks apart", holding everything but
what reads the annotations; and the item's whole check, which is that entry, then the annotations, `checkHoldsAlive`
and the suite check. `checkedCleanOf` asks the first for a top-level function, so a run needing `f`'s body no longer
asks for `f`'s annotations. Other kinds of item are checked whole as before.

**Both cuts are needed together.** Either alone changes no test and neither program: with the columns kept, lowering
`f` writes its header and asks for its annotations; with the whole check kept, the clean check asks for them.

| Program (`ista check`, then `ista run`) | walk | runs | `+ cols` | `+ clean` | `+ cols clean` |
|---|---|---|---|---|---|
| `w1`: `@Hook{fn(): f()}` on `fn f`, `main` giving `f()` | 3 | 5961 | 5961 | 5961 | **3** |
| `w2`: `struct User { @Hook{fn(): made().age} age: Int }`, read by `annotation` and called | 3 | 5961 | 3 | 5961 | **3** |
| `w6`: the same lambda on the struct and on its field, and a misplaced one on a trait | 5903 alone, 3 | 5961 | | | 5903 alone, 3 |
| `w3`: `@Loop{text: (annotation<Loop, C>() ?? …).text}` on `C` | 5909 | 5961 | 5961 | 5961 | **5961** |
| `w4`: `@Hook{n: g()}` on `C`, `g` reading `annotation<Hook, C>()` | 5909 | 5961 | 5961 | 5961 | **5961** |
| `b3`: the first pass's cycles, a panic, 5973, 5919 | | as before | | | as before |
| `c1`: `@Tag{n: c}` on `fn f`, `const c = f()` | 5961 and 5027 | | | | checks, `c` is 4 |
| `c1`: `@Label{text: 3}` on `fn g`, `const d = g()` | 5001 once | | | | 5001 once, `d` computed |
| `w5`: an annotation on a local function of `f` whose lambda calls `f` | 5559 and 5961 | | | | 5559 and 5961 |

- `w5` is a cycle of bodies (the annotation stands in `f`'s body), the same with the walk: not one these cuts end.
- `c1`'s first case was a cycle only the header made: `f`'s annotation reads `c`, and nothing computing `c` reads it.
- On the base, `ista run t/w5.ista` crashes (`A context is an anonymous struct once instantiated`); not this spike's.

**Does leaving them out let a mistake through?** None found. What lowering or a run needs of an annotation it asks for
itself, through the annotations' entries, whose errors the clean check already counts (`reached.any()`): a field's JSON
annotations for a derived codec, an `annotation` read, a suite's title. What changes is that a mistake in an annotation
nothing reads no longer stops the run: `@BlocksRelease` misplaced on `fn f` (5958) is reported once as before, and
`const x = f()` is now computed where it wasn't (`constant-call-reaches.test.ts`, "runs nothing": 2 runs for 0).

### The quick tier again

`ann tiny const cols clean`: 14,140 of 14,180 pass (first pass, `ann tiny const bare`: 14,148). Against that run:

| Change | Tests | Why |
|---|---|---|
| fixed | `05-annotations/invalid-warn.ista` | `@Hook{fn(): f()}` on `f` is no cycle |
| new, 3 | `annotations/constants.test.ts`, `computation/lambdas.test.ts`, `computation/variants.test.ts` | they read the columns |
| new, 1 | `test/golden/emitted.test.ts` "callers" | a type number, above |
| new, 2 | `constant-call-reaches.test.ts`, "an error of the item's whole check … runs nothing" | a misplaced annotation on the callee no longer stops the run; the error is still the only one |
| new, 2 | `constant-call-reaches.test.ts`, "the cycle where an annotation on the callee reads it" | the cycle the header made is gone (`c1`) |
| the copy's | `scripts/own-install.test.ts`, one more | fails with `SPIKE=""` too |

Nothing else moved: no crash, no conformance file but the one fixed.

### An open workspace with a runner (`t/editor.mjs`)

A `Workspace` over `projectProgramLoader(root, runner)`, as `ista lsp` makes it, each fresh process; `t/ed`, `t/ed2`.

- **Body first against value first.** For every annotation of `t/ed/main.ista` (a template and a call, a defaulted
  field, a lambda calling a function that makes the struct), `annotations.bodyOf` then `annotations.of`, and the reverse
  in a second workspace: the same body result, the same form, the same diagnostics. The same again on a checker taking
  over from the last after an edit. `t/ed2` (a self-read, a self-read through a function, a panic): 5961, 5961 and 5909
  at the same places in both orders. `bodyOf` no longer asks for the value first (the first pass removed it under
  `ann`); nothing needed it back.
- **An edit to a function the value calls.** `fn word() -> String: "one"` to `"two"`, the annotation
  `@Label{text: \`calc ${word()}\`, …}`: the form goes from `calc one` to `calc two` on the recheck, in both orders.
- **Recheck time,** `examples/orm/shop` (66 modules, the library linked), every module's diagnostics asked after each of
  8 edits, two processes each, a quiet machine:

| | walk | runs (`ann tiny const cols clean`) |
|---|---|---|
| first check | 4.53 to 4.63 s | 4.59 to 4.73 s |
| after `@DefaultValue{fn(): 0}` ↔ `fn(): 1` in `schema.ista` | 448 to 561 ms, median 473 | 419 to 513 ms, median 442 |
| after an edit in the body of the library's `target`, which the `@References` lambdas call | 603 to 747 ms, median 628 | 544 to 658 ms, median 570 |

No slower with runs. How many runs a recheck makes was not counted.

### Still not determined

- The columns' deletion proper (schema, validation paths, fixtures, format version, `definition.md`).
- The clean check for an item that is no top-level function (a function nested in another is checked with its owner,
  whole).
- Whether "a mistake in an annotation nothing reads doesn't stop a run" is wanted, or the run should still wait for it.
- The slow tier and the nightly tests.
