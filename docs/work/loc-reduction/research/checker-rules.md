---
description: LOC and maintainability audit of src/compiler/checker/rules (production and tests), findings ranked by net lines deleted — read before reducing copies, words, lends, lifetimes, durable-keys or flow
owner: reviewer
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [loc-audit, checker, rules, lifetimes, copies]
---

# checker/rules: what would delete the most

A second witness, not an instruction: validate each finding and decide for yourself.

**Method.** Base is main at `a8302d1880`. Findings marked *trialled* were applied in a scratch copy
outside the repo; their net LOC is measured (`git diff --shortstat`, after `tsc` and Biome's
formatter), tests and comments included. No repo code was edited. Findings marked *estimate* were
read, not built.

**Test state of the trials.** Findings 2-4: quick tier of `src/compiler`, `test/conformance` and
`test/golden` all pass (8,863 tests). With finding 1 added, one conformance file changes, as
described there, and the slow tier of `src/compiler`, `src/editor/lsp`, `test/examples` and two sweeps
passes but for `orm-migrate.slow.test.ts` (3 tests). That file fails without these changes too, as
does `examples/orm/library/sql/values.test.ts`. Not run: full `lint`, `knip`, `cohesion`,
`citations`, `verify`. Biome still reported one error in the trial (`#causedMarks` no longer uses
`this`), so it becomes a module function.

| # | Finding | Net LOC | Basis |
|---|---|---|---|
| 1 | SPEC: a future holds every transient its program may load | -278 | trialled |
| 2 | Copies' language-level tests belong in conformance | about -300 | estimate |
| 3 | One shell for the rules over functions; unused type relations go | -205 | trialled |
| 4 | One home for flow lookups written several times | -153 | trialled |
| 5 | Summary items are deduplicated twice | -92 | trialled |

Trialled without a spec change: **-450**. With finding 1: **-728**.

## Findings

### 1. SPEC: a future holds every transient its program may load (-278)

- **Principle:** Step back; lifetimes stay conservative and simple.
- **Where:** `lifetimes/type-facts/transients.ts`, `lifetimes/call-graph/edges.ts` (`handedOn`,
  `CallsMade.unseen`), three entry tables in `lifetimes.ts`, `transientsReached` in
  `analysis/calls/given.ts`.
- **Evidence:** a closed call reach, what each module hands to unseen code, and a set of functions run
  unseen per module exist only to decide *which* transients a future holds. No `.ista` file in
  `src/stdlib`, `examples` or `website` writes `transient let`.
- **One home:** `transientReach(checker, reachesDisposable)`, giving the transients of the modules
  loaded beside the caller's. Keep `loadedBeside`: it is what makes a module check alike alone and in
  a larger project.
- **Cost:** programs accepted today are rejected. `invalid-futures-and-transients.ista` changes
  (`storedWhereAnotherFunctionsTransientReaches` is accepted now), and so does the last sentence of
  the transient bullet in spec section 16. The workarounds the spec already names still apply: a
  `WeakRef`, or keeping the future elsewhere.
- **Risk:** medium. It is a language decision. History shows several fixes that made this precise, so
  ask why before undoing it.

### 2. Copies' language-level tests belong in conformance (about -300, estimate)

- **Principle:** no double standards; AGENTS.md: a test whose only input is `.ista` text and whose
  only assertion is diagnostics sits in `test/conformance/`.
- **Where:** `copies/*.test.ts`, 1,626 lines in eight files, plus `copies.test-kit.ts` (40).
- **Evidence:** most cases are `expect(demandsOf(source)).toEqual({ codes, spanTexts })`, which a
  `#~^ 5230` marker states in one line. `07-variables-and-references/02-*/invalid-visible-copies.ista`
  already marks 5230 to 5233 that way, and repeats cases held here (kept twice, clone of a handle,
  clone at last use). Stress lines S3, S5, S6, S9, S10 and S16 are also written both over the std
  and over stand-ins.
- **Estimate:** about 90 assertions, each losing three to four lines of TypeScript wrapping. Not built.
- **Stays in TypeScript:** hints 5234 and 5235, which markers leave out, and related locations.
- **Risk:** low for behaviour, but the work is manual. `demandsOf` drops every other diagnostic, while
  a conformance file must mark each error and warning, so some cases will need extra markers.

### 3. One shell for the rules over functions; unused relations go (-205, 59 of them tests)

- **Principle:** DRY; dead code; no option that no caller varies.
- **Where:** `Copies`, `Words`, `Lends`, `MockFits`; `lifetimes/type-facts/relations.ts`.
- **Evidence, shell:** the four classes repeat the same `#reports` table, `check(module, items)` loop
  and report loop. `copies.ts:39-70` and `words.ts:72-104` match token for token once names are
  normalized. Both also spell the same search for a closure's checked function.
- **Evidence, relations:** production asks `typeRelations` only for `holdsUnbounded` and `mayAlias`.
  `contains`, `mayShare` and `reaches` are called by `relations.test.ts` alone. All five production
  callers pass the same `isUnbounded`.
- **One home:** `functionRule(checker, name, found)` and `nestedFunctionsOf(checker, declaration)` in
  `rules/flow/`; `holdsUnbounded(checker, type)` and `mayAlias(first, second)` as plain functions.
- **Risk:** low. The trial drops the per-type memo behind `holdsUnbounded`; time a large module, and
  keep the memo if it shows.

### 4. One home for flow lookups written several times (-153)

- **Principle:** DRY. `docs/reuse/types-and-fitting.md` already says "never a walk of your own".
- **Which body holds a node:** `durable-keys/checked-bodies.ts` (67 lines) is a second `bodyHolding`
  beside `contexts/passes/holding-body.ts`. The file goes; its caller reads `functionsOf(nested)[0]`.
- **What writes a value:** `producersOf` (`lends/closure-writes.ts`), `writesOf`
  (`analysis/state/flow-writes.ts`), `writerOf` in `madeOf` and the map in `valuesGivenBy`
  (`flow/given-values.ts`). Home: `writesOf` in `surface/flow/uses.ts`.
- **Walks back through copies:** `closuresOf` is `walkedBack` over copies. `cloneSitesOf` finds again
  what `copy.clonedBy(value)` returns.
- **The argument filling a parameter:** inverted by hand in `flow-values.ts`, `keeps.ts`,
  `value-sources.ts`, `call-lends.ts` and `analysis/calls/lends.ts`. Home: `argumentFilling` in
  `flow/passed-places.ts`.
- **What a flow keeps:** `keptIn` and `keptBy` in `blame.ts` scan every operation, where
  `keepsByPosition` already holds the answer.
- **Risk:** low. Caller-key goldens pass. `functionsOf(...)[0]` reads the first pass of a field loop,
  where the deleted copy read the unjoined body, so check a lambda inside a field loop.

### 5. Summary items are deduplicated twice (-92)

- **Principle:** normalize at construction, in one place.
- **Where:** `analysis/body.ts`, `callers/summarize.ts`, `calls/callbacks/invocations.ts`,
  `summaries/given-value.ts`, `summaries/declaration-summaries.ts`.
- **Evidence:** `summaryOf` puts every list in one form, each item once by its key, and
  `invocationsField` joins invocations per input. Yet `BodyAnalysis` keeps eleven maps under the same
  keys, `resultsOf`, `itemsGiven` and `effectsOf` build maps under them again, and `noteInvocation`
  joins by hand. How a value relates to each tracked input is written four times.
- **One home:** plain lists in `BodyAnalysis.noted`, spread into `summaryOf`, and `inputRelations`.
- **Keep:** the `requirements` and `separations` maps. They merge entries differing in `valueType`,
  which the canonical form does not.
- **Risk:** low. Lists may repeat until summed up.

## Tried or considered, not recommended

- **Dropping lazy separation** (`analysis/unseen/separation.ts`): always requiring the separations
  fails 11 conformance tests, valid programs among them. It earns its place.
- **One grain instead of two:** the largest possible reduction in `lifetimes/`, but I did not test it,
  so it is no finding. No document I found records why one grain can't serve both.
- **Pair and row versions in `reach-state/`:** `relations.ts` records that a pair as a row of one costs
  an analysis a third more.
- **`flow/build/`, `kinds/`, `boundary/`, `annotations/`, `computation/`, `disposal/`, `reach/`:**
  nothing over 40 lines found. Three of these were read only in part, because output was cut:
  `computation/index.ts` and `forms.ts`, and the start of `boundary/json-forms.ts`.

## Root causes

1. **Each proposal 25B rule arrived as its own feature.** Words, lends, copies and mocks came as
   separate folders, each with its own shell, its own `typeRelations` and its own way to read a call's
   arguments. Nothing between `flow/` and the rules owned "a rule over a module's functions".
2. **The shared flow vocabulary is incomplete.** `usesOf` returns positions and `parameterFilledBy`
   goes one way only, so each reader writes the missing step. Two missing functions account for most
   of finding 4.
3. **Vocabulary was built ahead of its users.** The proposal names four relations, so four were built
   and tested; two are used, one of them derived (`holdsUnbounded`).
4. **The canonical form isn't trusted.** Producers of summaries dedupe defensively though the
   constructor owns that invariant.
5. **Precision was added where a workaround exists.** Transients are the clearest case.

## Seen elsewhere

- `src/compiler/lowering/flow/key-of-starts.ts:59` reads a value's only write by hand, as `madeOf` does.
- `examples/orm/library/sql/values.test.ts` ("reads back equal as a nested row") fails on this base
  commit, before any change here.
