---
description: LOC and quality audit of the scanner, parser, syntax, binder, program, alias rewrites and formatter, tests included, at a8302d188; read before planning a reduction in any of them
owner: audit-ruzi
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [audit, scanner, parser, syntax, binder, formatter]
---

# Audit: frontend

A second witness, not an instruction: validate each finding and decide yourselves.

**Method.** Read nearly all production code of the area and its test kits; test files only sampled. jscpd (35 tokens) finds 0.95% duplicated lines, almost all in tests, so copy-paste is not the problem here: the savings are in mechanisms. LOC figures are counted by region from the code, **not prototyped**; ± 20%. Nothing was edited, and no test suite was run.

| # | Finding | Net LOC | Risk | Kind |
|---|---|---|---|---|
| 1 | Regex or division decided by the scanner alone | −770 (−520 production) | low–medium | SPEC, small |
| 2 | An indented value is the literal it writes; `new` is a flag | −280 | medium–high | same behaviour on valid code |
| 3 | Formatter tests: vacuous round trips, one-case files | −190 | low | tests |
| 4 | Small repeats, listed | −140 | low | same behaviour |
| 5 | A trait's `x: T` is a second spelling the spec denies | −100 | low | SPEC (spec already says so) |
| 6 | Parser tests: one assertion written 41 times | −80 | low | tests |
| 7 | Binder: rows that only visit children | −60 | medium | same behaviour |

Total about −1,600.

## 1. Regex or division: one lexical rule (SPEC)

**Principle:** Step back (reformulate, don't handle the cases); Contain complexity.

**Today** the scanner leaves some slashes undecided and the grammar settles them by parsing the module during the scan, with rewind, probing, template caching and up to three more readings for recovery. `slashGoal` (`scanner/regex.ts`) already decides lexically except in three cases, which cost all of this:

- `parser/slash-goals.ts` (144), `scanner/goal-tokens.ts` (98), `syntax/tokens/slash-goals.ts` (20): whole files.
- `scanner/scan.ts`: `#slashChoice`, `#templates`, the cache in `#templateAt`, `#resolveGoals` (~90). `scanner/regex.ts`: `probe`, and the backward pass over a line that exists for repeated probes (~55).
- `parser/cursor/index.ts`: `#goals`, `provisionalSlash`, `readRegex`, `goalMark` (~32). `grammar/index.ts` `createParser`: `recoveredEnds`, shared `nesting` (~16).
- `canFollowRegex`, passed through `postfix.ts` and `expression.ts` (~45); `onMalformedItem` in layout and `parseModule` (~14); `regexStarts` in `segment-texts.ts` (~20), needed only because equal text may tokenize differently.

**One home:** `slashGoal`, returning `operator` or `regex`: a slash is a regex when the token before it ends no operand (`endsOperand`), or when it stands first on its line glued to what follows. Otherwise it divides.

**Evidence.** I compared this rule with today's scan over every `.ista` file of src, test, examples, skills and docs, and every `ista` fence in Markdown: 3,239 texts, 102 slashes, 32 of them regexes, **0 differences**. TypeScript test strings were not in that set, and some do differ (below).

**What changes in the language:**

| Written | Today | After |
|---|---|---|
| `value<Int> / 2` | divides | regex; write `(value<Int>) / 2`, which the formatter already prints |
| `xs[12⏎/3]`, `` `${12⏎/3}` `` | divides | regex; write `/ 3` |
| `{ a⏎ / b/ }` as a statement | regex `" b"` | division |
| `0..10 by /x/.pattern.length()` | regex | division; parenthesize the step |

Spec: §2.1 "Continuation", §3.1 "Regex literals", §8.1 "Parsing". No capability goes.

**Tests:** about half of `regex.test.ts`, the slash cases of `postfix.test.ts`, two tests of `workspace.test.ts` and three or four of `reuse.sweep.test.ts` test only this machinery (~250).

**Also closes:** tracker P61 (latency of ambiguous slashes). Q153 gets its one rule to ask. `tree.regexes` stays, for `literalDiagnostics`.

## 2. An indented value is the literal it writes

**Principle:** No double standards (two shapes for one concept, with a converter between them); Normalize at construction.

**Where.** `P:` over entries parses to `IndentedValue`; `P{…}` to `StructLiteral`. `checker/constructs/desugaring/indented-values.ts` (93) then only converts one into the other: `StructLiteral`, `NewStructLiteral`, `MapLiteral` or `ArrayLiteral`.

**The reason for the node is gone.** `indented-values/index.ts` says "the type it is built as decides that, so it is one node for every block". `forms.ts` says the form is "read off its entries alone, never the type it is built as". The second is what the code does, so the parser knows the literal when it closes the block. One of the two comments is stale.

**Who handles both shapes now:** `forms.ts` (101), `written-parts.ts` (`entryIn` repeats `fieldIn`, `mapPartIn` and `itemExpression`), `built-types.ts`, the binder's `bindLiteral`, `struct-values.ts` (`entriesOf`, `typeDoc`, `isStructValue`), `literal-field.ts` in completion, `rename.ts`, and the format test kit. `isMapItem` and `isArrayItem` exist twice under the same names, in `forms.ts` and `literals/collections.ts`, with different rules.

**One home:** the parser builds the literal, marked as written indented. `QuotedEntry` becomes `MapEntry`; an `IndentedItem` becomes its element. In the same change `NewStructLiteral` becomes `StructLiteral` with `isNew`: `IndentedValue` already says `new` with a flag, so the two spell it two ways.

**Settle first:**
- Entries that don't fit the form (already errors) are still checked so tools can read them; 12 corpus values have some. They need a place on the literal, or that is lost on broken code.
- `isBlockMissing` silences checks on an empty block; that must survive.
- The formatter and completion need the dash's position, which `IndentedItem`'s span gives today.
- `packages/schema/manifest-edits.ts` reads these nodes.

If those cost more than expected, the `isNew` merge alone is still worth making (~−35).

## 3. Formatter tests

**Principle:** Tests are code (DRY); a check that can't fail proves nothing.

- **Vacuous round trips, 18 places.** `expect(formatText(text)).toBe(text)` followed by `roundTripOf(text)` and `expect(actual).toEqual(expected)`. When the first holds, the formatted text *is* the input, so the second compares a tree with itself. Four each in `format.test.ts` and `indented-values.test.ts`, one in each of ten others.
- **Vacuous second format, 6 places.** `expect(formatText(formatted)).toBe(formatted)` after the round trip, which already compares `formattedAgain`: `bodies-in-brackets` (4), `braceless-bodies`, `hugged-collections`.
- **One-case files.** `is-not`, `context-constants`, `associated-types`, `unmarked-async-heads`, `parameter-patterns`, `field-spreads`, `getters` and `parameter-words` (196 lines) mostly say "prints as written" in a file each.

**One home:** a table of texts in one `as-written.test.ts`, asserting `toBe(text)` once. Keep the few cases that assert a change of text.

## 4. Small repeats

Each is DRY unless said; all verified in the code.

| Where | What | Home | LOC |
|---|---|---|---|
| ten `join(sep, nodes.map(print))` in the formatter | `types.ts` has a private `joined` that does it | `joined` in `layout/lists.ts` | −28 |
| `binder/link/index.ts` | `link()` lists 20 members forwarding to `Linker` (shallow wrapper) | `Linker implements Bindings`; check first that no caller takes a method unbound | −25 |
| `formatter/statements.ts` | `For`, `FieldLoop`, `While` repeat the same frame | one `loop(printer, node, head)` | −18 |
| `binder/link/top-level/exported.ts` | `importedName`, `exportedName` and `written` wrap `nameFrom` | one function, the reader optional | −18 |
| `parser/grammar/parts/heads.ts` | `parseMarkName` is `parseQualifiedName` plus `namedTypeFrom` | those two, given the expected label | −13 |
| `parser/grammar/layout/index.ts` | `parseListItem` and `parseAnnotatedItems` have identical bodies | `parseAnnotatedItems` | −12 |
| `literals/indented-values.ts` | `parseBlockValue` writes the node twice, for `named` or not (goes with 2) | one object | −10 |
| `binder/constructs/statements.ts` | `declaredNames`: a table of 11 rows, 9 of them empty | two conditions | −10 |
| `commaList`, `fieldList`, `bracedBlock` | the same empty-brackets layout three times | one helper in `lists.ts` | −6 |

## 5. A trait's `x: T` (SPEC)

**Principle:** No double standards; one representation per meaning.

§8.5 says a trait "has no fields", and §8.2 "A trait has no fields. A getter requirement, `fn get value(self: Self) -> Int`…". The parser still takes `x: T`, the checker reads it as that getter (`checker/types/traits/trait-record.ts`: "A getter requirement has two spellings"), and the formatter rewrites it to the getter.

**What it costs:** the `FieldDeclaration` node and a case for it in the binder, checker (three places), denotations, completion, semantic tokens, outline and formatter, plus ~45 lines of the format test kit (`getterRequirementOf`, `isWrittenAsField`) that treat both as one.

**One home:** the getter requirement. The parser reports `x: T` in a trait and says to write `fn get x(self: Self) -> T`. All 46 uses are in 34 conformance files; none is in std or the examples. `ista fmt` rewrites them, but run it before the spelling goes. Reword any of those tests that is about the spelling itself.

## 6. Parser tests: one assertion, 41 times

**Principle:** DRY. `(text, tree) => { expect(dumpClean('type', text)).toBe(tree); }` ends 41 `it.each` tables in nine files. A `readsAs(category)` in `parse.test-kit.ts` makes each one line. The kit's banner keeps assertions in the tests, and Biome may ask for a visible `expect`, so this needs that rule relaxed. Skip it if you value the rule more.

## 7. Binder: rows that only visit children

**Principle:** DRY (`fieldChildrenOf` already knows a node's children). About 30 rows of `expressionHandlers` and `typeHandlers` only bind each child in the same scope (`Unary`, `Index`, `Range`, `Tuple`, `OptionalType`, `UnionType`…).

**One home:** a default row walking `fieldChildrenOf`, the tables keeping the kinds that do something. **The cost:** a new kind no longer fails to compile until someone decides how it binds. Keep that by listing the default kinds by type. Lowest value for its risk here.

## Looked at and left alone

- **Word lists beside parselet tables** (`words/grammar-words.ts`): two lists, but the types check them both ways, and completion can't import the grammar.
- **The two precedence test kits** (475 lines): independent oracles for two grammars.
- **`Parser`'s forwarding methods:** they break the import cycle between categories.
- **`withCompactWidths` and `suffixWaitsAfter`:** Prettier offers neither a second width nor a query for a pending line suffix.
- **`brackets.ts` recovery, incremental reuse, re-export linking:** intricate, each in one place, nothing repeated.
- **Unused exports:** `tsm unused` lists ten, all types used in their own file; dropping `export` saves no lines.

## Root causes

1. **Rare inputs were given full precision.** The slash machinery serves spellings no corpus file, std module or example uses. The lexical rule was in place for the common case; each odd input then added a mechanism instead of a small spec restriction. A form nobody writes can be refused, with a plain way to write it.
2. **Spelling was made a node kind.** `IndentedValue`, `NewStructLiteral`, `QuotedEntry` and a trait's `FieldDeclaration` differ from a sibling only in how they are written. The formatter needs that, but as a flag it costs one reader; as a kind it costs every phase and tool a case.
3. **Decisions outlive their reasons.** The indented value's node kept a justification its own `forms.ts` contradicts, and the trait field stayed in the parser after the spec dropped it. When a spec decision changes, search for the shapes that existed for the old one.
4. **Formatter tests grew a file per proposal**, copying the round-trip lines without asking what they add to `toBe(text)`.

## Seen elsewhere

- `checker/constructs/desugaring/indented-values.ts`, its `SugarKind` and table row go with finding 2.
- `editor/language-service/completion/places/literal-field.ts` branches on `IndentedValue` six times for the same reason.
- `checker/types/written/keys/declared-fields.ts` and `lookup/denotations/index.ts` each hold a `FieldDeclaration` case that goes with finding 5.
