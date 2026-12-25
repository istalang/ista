---
description: cross-area LOC and quality audit at a8302d188 (duplication between phases, shared test kits, unused exports); read before planning a reduction that crosses folders or touches a test kit
owner: audit-holevo
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [audit, cross-cutting, test-kit, duplication]
---

# Audit: cross-cutting

A second opinion, not an instruction: check each finding against the code and decide for yourselves.

**How.** Four scans over `src` and `test` (the last three also over `scripts`, `website`, `examples`), then reading the hits:
jscpd (45 tokens), functions identical once local names are blanked, functions sharing token
shingles, and functions of different areas sharing rare called names. Then `tsm unused` and `knip`.
I did not read every file: a duplicate with different names and a different shape would be missed.
I ran no tests and changed no code.

**Baseline.** There is little cross-area duplication. jscpd finds 853 duplicated lines (0.27%), nearly
all in tests. `knip` is clean. Of functions and constants, `tsm unused` lists only VS Code's
`activate` and `deactivate`, which the editor calls. Flow, the one candidate for a large merge, is
already one model: lowering writes from the checker's flow IR.

**LOC figures are estimates**: lines named, less what replaces them, imports included. The findings
total about 420 lines. No large deletion crosses areas; look for those inside the areas.

## Findings, by net LOC

### 1. "Each reachable node once" is written by hand beside `nodesReachedFrom` (~70)

**Principle:** DRY; no double standards.

**Where:** `foundation/structures/graphs/reachable.ts` is the shared unit. The same loop (a
`pending` stack, a `seen` set, pop, skip if seen, push the next ones) is written again in:

- `definition/analysis/borrows.ts` `reachedFrom`
- `compiler/checker/types/inference/system-reading.ts` `reachedFrom`
- `.../inference/settling/aggregate-agreement.ts` `pendingBelow`
- `.../resolution/choosing/ranking/numeric-preferences.ts` `constructionParts`
- `.../rules/lends/closure-writes.ts` `closuresOf`
- `.../rules/lifetimes/analysis/state/flow-state/index.ts` `siblingsOf`
- `.../rules/lifetimes/analysis/unseen/index.ts` `accessFrom`
- `.../rules/annotations/hints/index.ts` `emptyAliasUses`
- `.../declarations/expansion/type-matches.ts` `reachedAliases`

**Why it happened.** The first four are generators, so a caller can stop early. The shared unit only
returns a finished `Set`, so each wrote its own.

**One home:** a generator in `reachable.ts` yielding each node as it is reached; `nodesReachedFrom`
becomes `new Set(…)` of it. Filters such as `isVariable` go into `next` and the roots.

**Leave alone:** walks that carry a state per step (`held-reads.ts`, `variables.ts`), stop at a match
(`closing.ts` `#reachesItself`), stamp entries for speed (`memo/entries/notes.ts`), or walk values
that need no `seen` set.

**Risk:** low to medium. Keep the visiting order: `borrows.ts` documents it, and inference may depend
on it. `reachedAliases` holds its start only when a cycle reaches it.

### 2. The text of a `package.ista` is built in seven places (~70)

**Principle:** DRY.

**Where:** `project/packages/packages.test-kit.ts` exports `manifest(name, version, ...links)`. The
same eight-line text is built again in `cli/commands/packages/package-lifecycle.slow.test.ts`,
`package-manager.slow.test.ts`, `package-security.slow.test.ts`, `cli/commands/packages.test.ts`,
`cli/commands/programs.test.ts` and `editor/lsp/served-projects.test.ts`.

**Evidence.** `package-security`'s copy is the kit's token for token. `package-manager`'s differs only
in not importing `Source`, `package-lifecycle`'s in a fixed `github.com/owner/` prefix.
`served-projects.test.ts` imports other helpers from that very kit. `lockOf` and `vendored` are also
in both `package-lifecycle` and `package-manager`.

**One home:** the kit's `manifest`, taking programs as well as links; `lockOf` and `vendored` move to
`vendoring/git.test-kit.ts` or a kit beside it.

**Risk:** low. Check no test asserts the import line or a column in the manifest.

### 3. The types of a probe function's parameters, read seven ways (~50)

**Principle:** DRY; no double standards.

**Where:** `check.test-kit.ts` has `parameterTypesOf(checker, program, name)` and
`test/written-types.test-kit.ts` has `resolveWrittenTypes`. Written again in
`declarations/bodies/recursive-aliases.test.ts` (`parameterTypesOf`),
`types/identity/recursive-unfolding.test.ts` (`checkedParameters`), `types/variance/variance.test.ts`
(`probed`), `types/type/functions/function-types.test.ts` (`resolved`),
`function-qualifiers.test.ts` (`parameterType`) and `compiler/proposal-5-behaviour.test.ts`
(`parameterTypesOf`).

**Evidence.** Each makes `stdProgramOf({ 'main.ista': … })`, checks it, takes the first function and
maps `parametersOf` to `type`.

**One home:** `check.test-kit.ts`: one helper from a source text to `{ checker, types }`, over the
existing `parameterTypesOf`. `resolveWrittenTypes` builds on it.

**Risk:** low. `variance.test.ts` uses `checkedApart`; keep that where a fresh checker matters.

### 4. Temporary directories made by hand beside `tempProject` (~45)

**Principle:** no double standards. `docs/reuse/testing.md` already says a kit's cleanup goes through
`whenTestDone`.

**Where:** `tempProject(files)` writes files and removes them after the test. `mkdtempSync` with an
`rmSync` of its own stands in `documentation/index.test.ts`, `documentation/declarations.test.ts`,
`cli/directory-store.test.ts`, `cli/commands/packages.test.ts`, `cli/commands/programs.test.ts`,
`test/run-limits.slow.test.ts` (twice), `test/examples/orm-migrate.slow.test.ts`,
`scripts/rewrite/repository.test.ts`, and `website/programs/{programs,how-to}.slow.test.ts` and
`shop/shop.slow.test.ts`.

**One home:** `project/project.test-kit.ts`. Several of these need a directory for the whole file, so
it needs a file-long form over `whenFileDone`.

**Risk:** low. The `website` and `examples` tests may import `test/` (they do today); whether they may
import `src/project`'s kit is a layer question. `freePort` is also written twice, in
`programs.slow.test.ts` and `examples/orm/library/host/postgres/server.test-kit.ts`.

### 5. "Compile this or throw its errors", written five times (~40)

**Principle:** DRY.

**Where:** `compile.test-kit.ts` `encodedDespiteCycles`, `lowering/lowering-order.test.ts`
`checkedProgram`, `optimizer/shared-entries.test.ts` `lowered`,
`lowering/synthesized/boundary/difference-codec.test.ts` `entryOf`,
`lowering/tables/std/std-lowering.test.ts` `checkerOf`.

**Evidence.** Each checks the program, flattens `diagnose(program).values()`, and throws
"… doesn't compile: …"; four also take `mainOf(program, idOf('main'))`.

**One home:** `compile.test-kit.ts`: `checkedEntry(program, tolerated?)` giving `{ checker, entry }`.

**Risk:** low. Two of them refuse any diagnostic and three only errors: pick one rule, or pass it in.

### 6. Hover and completion probes rewritten in eight editor tests (~45)

**Principle:** DRY; cohesion by feature.

**Where:** `test/written-types.test-kit.ts` exports `hoverCodeAt` and `completionNamesAt`. The body of
`completionNamesAt` is written again, token for token, in `completion/index.test.ts`,
`completion/places/call-argument.test.ts`, `completion/places/imports/import.test.ts`,
`indented-values.test.ts` and `parameter-patterns.test.ts`. The hover probe is in `hover/index`,
`hover/contexts`, `indented-values`, `parameter-patterns`, `recursive-aliases` and
`signatures/declaration-code`. Completed fields and highlighted pieces are in two files each;
`refusalOf` is in both `navigation/rename.test.ts` and `rename-refusals.test.ts`.

**Why it happened.** The shared probes sit in a kit about written types, outside `src/editor`, where
an editor test would not look.

**One home:** `editor/language-service/language-service.test-kit.ts`, the two moved there;
`refusalOf` in `navigation/navigation.test-kit.ts`.

**Risk:** very low.

### 7. The four rules reporting per function share a skeleton (~40)

**Principle:** DRY.

**Where:** `checker/rules/copies/copies.ts`, `words/words.ts`, `lends/lends.ts`,
`testing/mock-fits.ts`.

**Evidence.** Each builds `typeRelations(checker, { isUnbounded: (type) => isUnboundedSize(checker,
type) })`, a `#reports` table named "… reports" that calls `#report(declaration, module)`, and a
`check` looping over `functionsOf({ items })`. `Copies` and `Words` also share the lookup of a nested
flow's checked function, line for line (`bodies.map((body) => body.functionOf(node)).find(…)`).

**One home:** `rules/flow/function-code.ts` for the nested lookup; one `functionReports(checker,
{ name, report })` for the table and loop; one `boundedRelations(checker)` beside `isUnboundedSize`.

**Risk:** low. Keep the table names: tests observe tables by name.

### 8. An edit in one module, checked incrementally and afresh, set up by hand (~30)

**Principle:** DRY.

**Where:** `narrowing/variant-facts.test.ts` and `patterns/pattern-edits.test.ts` hold the same
12-line test body. `afterLibEdit` is in `checker/revisions.slow.test.ts` and
`witnesses/root-goals.test.ts`. `checkedFirst` is in `witness-overlaps.test.ts` and
`lifetimes/edits.test.ts`.

**One home:** `checker/revisions.test-kit.ts`, which has `answeredBothWays` for edit sequences but
nothing for one replaced text.

**Risk:** low. The slow test asks `everyModule`, the others only their own: keep that a parameter.

### 9. Smaller double standards (~30 together)

Each is under 40 lines alone; they are listed because two answers exist to one question.

- **What a resolver gives.** `waitCaseOf` (`surface/calls/wait-calls.ts`) and `resolvedThrough`
  (`types/type/functions/futures.ts`) have the same body and return the same `{ value, mode }`.
  `WaitCase` and `AwaitedType` are then one shape. Keep `resolvedThrough`. (~12)
- **What writes a value.** `producersOf` (`rules/lends/closure-writes.ts`) is `writesOf`
  (`rules/lifetimes/analysis/state/flow-writes.ts`). It belongs in `surface/flow/uses.ts`. `madeOf`
  (`rules/flow/given-values.ts`) and lowering's `functionNamedBy` (`lowering/flow/key-of-starts.ts`)
  each read a value's only write through the same map. (~10)
- **A flow's block by number.** The same `blockAt`/`blockOf` is in `rules/flow/solve.ts`,
  `surface/flow/held-reads.ts` and `surface/flow/liveness.ts`. It belongs in `flow-graph.ts`. (~6)
- **Which argument fills a parameter.** `argumentRoot` (`rules/copies/flow-values.ts`),
  `argumentFilling` (`lifetimes/summaries/value-sources.ts`) and `rules/lends/call-lends.ts` each
  invert `parameterFilledBy` with the same `findIndex`. The inverse belongs beside it in
  `rules/flow/passed-places.ts`. (~4)

## Checked and left alone

- **Per-kind tables in several phases** (binder, checker, flow, formatter; type keys, children,
  texts). They share keys, not knowledge, and being exhaustive is what they are for.
- **`definition/analysis/forward.ts` and `checker/rules/flow/solve.ts`.** Both run forward to a
  fixpoint, over instructions and over blocks, and already share `visitUntilSettled`.
- **The liveness of `definition/analysis` and of `surface/flow`.** One works on register sets, the
  other per value with its borrows; the algorithms differ.
- **`structureKeys` in the checker and `ownKeyTypes` in lowering.** One makes identity keys, the
  other persisted names.
- **The random operator trees of the expression and type parser tests.** The grammars differ, and a
  shared printer would be larger than what it saves.

## Root causes

1. **Kits are named for the phase that wrote them, not for what a caller asks.** Editor probes live in
   a "written types" kit, and the manifest writer in a project kit that CLI tests don't open. Findings
   2, 3 and 6 follow from that. Moving a helper to where its callers look saves more than adding one.
2. **A shared unit that is slightly too narrow gets rewritten, not widened.** `nodesReachedFrom` can't
   stop early, `tempProject` can't last a file, `manifest` can't take programs, `answeredBothWays`
   can't take one replacement. Findings 1, 2, 4 and 8 are copies made around one missing option.
3. **Nothing mechanical catches a small duplicate.** `verify` runs cohesion, citations and knip, but no
   clone check. A scan for functions identical once local names are blanked is cheap; it found 44
   groups here.

## Seen elsewhere

- Inside `checker/constructs`: `variants.test.ts` and `patterns/walk/kinds/variant-calls.test.ts`
  share the generated variant, its arbitrary and its declaration (about 20 lines).
- Inside `runtime/host`: the `call` request builder is in `entries/host-contexts.test-kit.ts`,
  `programs/translation/translation.test-kit.ts` and `entries/activation.test.ts`.
- Inside `foundation`: `reachedFrom`, the test oracle, is identical in
  `graphs/strongly-connected.test.ts` and `memo/entries/entries.test.ts`.
- Inside `test/computed`: `schemaDecls` (20 lines) is identical in `mapped-types.test.ts` and
  `type-match.test.ts`.
- `messagesOf` over `diagnosedMain` is written in about eight checker tests, though
  `check.test-kit.ts` has `reportedMessages`.
- `editor/lsp/corpus-client.test-kit.ts` has a stray doc comment above `corpusNothingOpen`.
