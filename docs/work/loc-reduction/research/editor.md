---
description: LOC and maintainability audit of src/editor (production and tests), findings ranked by net lines deleted — read before planning a cleanup of the language service, completion, or the LSP tests
owner: toolchain
status: active
applies_to: src/editor
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [loc-audit, editor, completion, tests]
---

# Audit: `src/editor` at a8302d1880

199 files, 23,935 lines. jscpd (45 tokens, 5 lines) finds 109 duplicated lines, so little is left to
delete as copied text. What is left is structural: facts the parser or checker already has, and
tests that state one behaviour at two or three levels.

**A second opinion, not an instruction: validate each finding before acting on it.** "Measured"
means I made the change in a throwaway clone and counted the diff. "Estimated" means counted by
reading. No repository code was edited.

Total: about **-1,190** (770 measured, about 420 estimated). Findings 1 and 2 overlap a little.

| # | Finding | Net LOC | Basis | Risk |
|---|---|---|---|---|
| 1 | Scenario catalogue stores what its snippets say | **-618** | measured, tests pass | low |
| 2 | One completion behaviour tested up to three times | ~-240 | estimated | low |
| 3 | Literal fields read by a second place reader | **-85** | measured, 2 edge cases open | medium |
| 4 | Test probes redefined per file | ~-75 | estimated | low |
| 5 | Completion re-derives a function value's type | **-67** | measured, tests pass | low |
| 6 | Kind lists and partial tables kept by hand; two live bugs | ~-45 | estimated | low |
| 7 | LSP test opening sequence written out per test | ~-45 | estimated | low |
| 8 | Argument-to-parameter binding, second copy | ~-15 | estimated | medium |

## Findings

### 1. The scenario catalogue stores what its snippets say: -618, measured
- **Principle:** single source of truth; double standard.
- **Where:** `lsp/providers/completion-scenarios-*.test.ts` (13 files, 262 scenarios) and
  `completion-scenarios.test-kit.ts`.
- **Evidence:**
  - `place` (262 lines) drives a second test per scenario, `<ID> place`. It pins the internal
    `placeAt` result, while the scenario's own list pins what a user sees.
  - `id` and `title` are only ever joined (`` `${scenario.id} ${scenario.title}` ``), except for
    that place test and its error text.
  - `where: 'top'` (70 lines) says what the snippet's margin says. `completion/triggers.test.ts`
    already derives it (`atTop = !line.startsWith(' ')`).
- **One home:** `title: 'LI-01 Field names after {'`, with the margin read from the snippet.
- **Result:** 272 insertions, 890 deletions over 14 files. All 14 files pass: 267 tests, 2 expected
  failures, and half as many tests to run.
- **Risk:** loses the diagnostic split "misread place" against "provider gap", which the kit's banner
  says is deliberate. `place.test.ts` and `triggers.test.ts` still pin places directly. Keeping
  `place` and taking only the other two gives about -330.

### 2. One completion behaviour tested up to three times: about -240
- **Principle:** DRY (tests are code).
- **Within the catalogue:** 31 scenarios (271 lines) ask exactly a request another scenario asks:
  same snippets, trigger and position. `p.‸` typed is ME-01, TR-01, TR-11 and OR-02; `  ‸` invoked is
  ST-01, SC-01, SC-12, SC-14, SC-15, TR-06, OR-03, OR-04, OR-05 and OR-07. Merge their `expect`s:
  about -130 after finding 1.
- **Across layers:** about 14 tests of `completion/index.test.ts` (397 lines) restate scenarios:

  | `index.test.ts` | Scenario |
  |---|---|
  | fields and methods after `.`; inside an optional | ME-01, ME-05b |
  | `->`; `?.` on a non-optional | ME-06, ME-05 |
  | fields not given yet; nested; not closed | LI-01/02/05/22, LI-17, LI-01 and RB-04 |
  | no known fields; details at type arguments | LI-24, LI-19 |
  | shared struct, braces after a variant | LI-15, LI-13 |
  | a field's value; a name declared below; typed `>` | LI-07 and ET-01, SC-03, ME-18 |

  About -110. Move any case the scenario lacks into its `src`.
- **One home:** the catalogue for what a list holds; `index.test.ts` for what it can't state
  (several modules, exact documentation text, insert objects).
- **Risk:** low, but compare each pair's assertions before deleting. I compared them by reading only.

### 3. Literal fields are read by a second place reader: -85, measured, not finished
- **Principle:** double standard; step back (a special case a reformulation deletes).
- **Where:** `completion/places/literal-field.ts`: `literalFieldPlaceAt`, `itemAt`,
  `indentedEntryPlaceAt`, `literalWithItemBefore`; the `literalField` branch of
  `grammar/expression.ts`.
- **Evidence:** ten kinds of place come from the placeholder parse. This one is rebuilt from tokens,
  columns and line starts in the unfinished tree. The placeholder parse already gives the answer:
  `Pair{first: 1, ‸}` parses as `StructLiteral > FieldInitializer > Identifier`, an indented entry as
  `IndentedValue > FieldInitializer`, and an unclosed `Pair{‸` as `PositionalInitializer`.
- **One home:** two rows in the `roles` table of `placeholder/index.ts`, with fields asked of
  `placeholderChecker` as patterns do.
- **Result:** 39 insertions, 124 deletions. Two cases still differ:
  1. `Pair{‸first: a}`: the placeholder joins `first`, so `first` counts as not given
     (`completion.test.ts`).
  2. `@Mirror{annotation‸<Table, Other>()}` no longer offers `annotation`
     (`invalid-annotation-reads.ista`, slice 1 of the corpus sweep).

  Expect about -75 once both are handled. 451 of 452 completion tests passed; only slice 1 of the 8
  corpus slices was run.
- **Risk:** medium. A typed `{` or `,` now parses before it is answered, so run `edit.bench.ts`.
- **Not measured:** a member's place parses as `MemberAccess` in all five samples I tried, so
  `memberPlaceAt` may follow. It needs a case for a `.` where no member can stand.

### 4. Test probes redefined per file: about -75
- **Principle:** DRY.
- **Evidence:** `programAt` then `completionsAt(…).items.map(({ name }) => name)` is a local function
  in `index`, `import`, `call-argument`, `annotation`, `parameter-patterns` and `indented-values`
  tests, and inline in `member`, `getters` and others. `programAt` then `hoverAt` is local in
  `hover/index`, `contexts`, `recursive-aliases`, `parameter-patterns`, `indented-values` and
  `declaration-code`. `checkedModule` with `throw new Error('the program holds no main module')` is
  copied in `place`, `triggers` and `pattern` tests.
- **One home:** `language-service.test-kit.ts`: `completedAt`, `completionNamesAt`, `hoveredAt`,
  `cursorIn`. The second and a hover variant already exist, one folder too far away
  (`test/written-types.test-kit.ts`), and three editor tests import them from there.
- **Risk:** low.

### 5. Completion re-derives a function value's type: -67, measured
- **Principle:** DRY; a tool asks the checker (one-way rule in `docs/reuse/types-and-fitting.md`).
- **Where:** `completion/presentation/accepted-text.ts`: `ValueParameter`, `ValueFunction`,
  `givenAsValue`, `functionGivenAsValue`, `variantGivenAsValue`, `constructorOf`.
- **Evidence:** it builds slots, filters bound parameters and assembles `functionType({ send, mark,
  parameters, result })` by hand. `closureTypeOf` (`resolution/choosing/function-values.ts`) does
  that from the function's signature and binding. A variant's constructor is a function too
  (`fieldsFunctionOf`), so its separate path goes away.
- **Result:** 36 insertions, 102 deletions. Typecheck, the presentation tests, scenarios ET and EX,
  every language-service test and corpus slice 1 pass.
- **Risk:** low. Finding 3 of `docs/audit/dry-review-2026-11-13.md` reported this; it is still open.

### 6. Kind lists and partial tables kept by hand: about -45, and two live bugs
- **Principle:** single source of truth; double standard.
- **Where, kind lists:** `declaringKinds` twice (`completion/placeholder/index.ts`,
  `reading/declaring-node.ts`), and the roles in `semantic-tokens/name-types.ts`.
- **They have drifted. Both confirmed by running:**
  - `shape ‸` offers `or, and, in, not, is, as`, where `struct ‸` and `trait ‸` offer nothing:
    `ShapeDeclaration` is missing from the placeholder's list.
  - `type Data = Int` in a struct highlights `Data` as a variable, and `X.Data` highlights `X` as a
    namespace: `name-types.ts` has no associated type or `MemberType` role.
- **Where, partial tables:** `hover/index.ts` (`showsAs`), `outline/folding.ts`, `name-types.ts` and
  `placeholder/index.ts` (`roles`) each spell `{ [Kind in …]?: … }` with a cast. `SomeHandlers` and
  `handlerOrElse` exist for this and the editor uses neither. `outline/symbols.ts` does the same
  with a full table, which is `Handlers`. In completion, 17 rows of `textStarts` and `expecters` only
  name the default.
- **One home:** `compiler/syntax/declarations/` says which name a node declares; `kind-table.ts`
  holds the tables.
- **Risk:** low. Already a rule in `docs/reuse/` (finding 11 of the November review). Fix the two
  bugs even if the rest waits.

### 7. LSP test opening sequence written out per test: about -45
- **Principle:** DRY.
- **Evidence:** `tempProject({ 'main.ista': '' })`, then a URI, `connectedClient`, `nextDiagnostics`
  and `client.open` opens every test of `edits/quick-fixes.test.ts` (5 times) and
  `format-whole.test.ts` (twice), and much of `diagnostics.test.ts`. The URI is written both as
  `fileUriOf(…)` and as `pathToFileURL(…).href`.
- **One home:** `openedMain(text, files?)` in `server.test-kit.ts`, giving client, URI and the first
  diagnostics.
- **Risk:** low.

### 8. Argument binding, second copy: about -15, double standard
- **Where:** `signatures/call-at.ts` `writtenParameter` beside `bindWrittenSoFar`
  (`resolution/choosing/binding/binding.ts`). Tracked as Q132.
- **Risk:** medium. `bindWrittenSoFar` answers with a failure where today's copy still marks a
  parameter, so calls with one wrong argument need a decision.

### Small double standards, worth fixing in passing
- `holderIn(chain, node)` (`places/grammar/chain.ts`) is `parentOf(tree, node)`, and four sites
  write the index arithmetic by hand.
- "Where a declaration starts past its annotations" has three answers: `unannotatedStart`
  (`declaration-code.ts`), `writeConfined` (`parameter-words.ts`), `ownStartOf` (`item-starts.ts`).
- A name's denotations by kind (`denotationsOf` or `keyDenotationsOf`) are picked in `hover/index.ts`,
  `navigation/declarations.ts` and `hover.sweep.ts`.
- Quick fixes write `{ start: at, end: at }` and `lastIndexOf('\n')` beside `insertion` and
  `lineStartAt`; `navigation.test-kit.ts` `edited` applies edits by hand beside `applyEdits`.

## Root causes

1. **The parser doesn't say what it would accept at the cursor.** Completion works it out afterwards
   from an error-recovered tree and tokens: `grammar/position.ts` (363 lines), `item-starts.ts` (92)
   and the role table in `placeholder/index.ts`. Every new construct then needs an editor edit, which
   is how `shape` was missed. If the parser recorded the word table it consulted at the placeholder,
   most of that code would have no job. This is the largest possible reduction here, a few hundred
   lines, but I did not prototype it and it is not in the total.
2. **Two trees answer one request.** Members and literal fields read the program's tree, everything
   else the placeholder's, so nodes are matched up by position and two providers need their own
   recovery rules. Finding 3 is the first step to one tree.
3. **Syntax doesn't own "which name does this node declare".** Each feature lists the kinds, and
   nothing fails to compile when one is missed.
4. **Test layers have no stated split.** Service tests, scenarios and sweeps each grew to cover the
   whole of completion. State which layer owns what in `docs/reuse/testing.md`, or finding 2 returns.
5. **Reported debt stays open.** Findings 5, 6 and 8 were in the November review or the tracker.

**Needs a decision, not counted.** `navigation/rename.ts` predicts unsafe renames from field-name sets
over the syntax (`anonymousStructWriters` and its helpers, about 120 lines). `rename.sweep.ts` checks
the real property: diagnostics and denotations are unchanged. Refusing by that outcome could replace
the prediction, but it would accept renames refused today and refuse only after the new name is typed.

## Seen elsewhere

- `test/written-types.test-kit.ts`: holds editor probes (`hoverCodeAt`, `completionNamesAt`); see
  finding 4.
- `src/formatter/comments/comment-placement.ts`: `itemLists` is another hand-kept kind list, and
  `folding-ranges.sweep.ts` keeps its own.
- `src/documentation/`: imports six editor modules (hover text, documentation, signatures,
  highlighting, outline), so "how a declaration reads" may belong beneath both.
