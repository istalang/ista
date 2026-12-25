---
description: LOC audit of src/compiler/checker/constructs — read before planning a reduction in the checker's construct modules or in how a checked body keeps its records
owner: tech-lead
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [audit, loc, checker, constructs, records]
---

# checker-constructs: what would delete the most code

A second witness, not an instruction: check each finding yourself before acting on it.

**Method.** All production code of the area was read with its comments and imports stripped (19.0k code lines, 6.7k comment, 3.4k import lines in 31.0k), then the originals of what is cited here. Tests were listed and sampled, not all read. `tsm unused` and jscpd ran over the area. Spans marked *measured* were counted; every net figure is an estimate, since nothing was prototyped.

**Overall.** The area has almost no copied text: jscpd found 10 clones, none over 12 lines, and `tsm unused` found no unused function. What is left is one rule written twice in different words. About **600 lines** go from the area and its wiring, plus about 330 outside it if finding 2 is applied to all of `src`. A larger cut needs a design change, not cleanup.

| # | Finding | Principle | Net LOC | Risk |
|---|---|---|---|---|
| 1 | A body's records are kept two ways | no-double-standards, deep modules | ~260 | low–medium |
| 2 | The exhaustive `default` takes five lines where two do | no-double-standards | 48 here, ~378 in `src` | low |
| 3 | What a callee or member names is decided in four places; call requests are spelled out | DRY | ~65 | medium |
| 4 | An opaque struct literal has its own item checker | DRY | ~45 | medium |
| 5 | Array and map literals are checked twice, by scope | no-double-standards | ~40, up to ~85 | low, then high |
| 6 | Small double standards (table below) | several | ~140 | low |

## 1. A body's records are kept two ways (~260)

**Where.** `wiring/body/body-records.ts` against `CheckedPatterns` (`patterns/matching.ts`), `StructLiterals` (`expressions/structs/literal-sources.ts`), `Iterations` (`loops/iteration.ts`), `FieldReads` (`expressions/access/member-access.ts`), `CollectionForms` (`expressions/collections/collections.ts`) and the tables of `VariableScope` (`statements/variables.ts`).

**Evidence.**

- Nine records are one line each in `bodyRecords`: `givenFields: passes.table<FieldGiver, FieldMember>((field, by) => by.field(field))`.
- The same kind of record in a unit costs a class forwarding `set` and `get`, an interface in `contexts/body/unit-records.ts`, a slot in `BodyUnits`, a line in `unitsRecorded`, and a five-line `at` in `body-facts.ts`. `CheckedPatterns` is three tables and six forwarding methods. Measured: the five classes are 35 + 33 + 31 + 15 + 15 lines.
- Records written again once a scope settles also go two ways. `BodyChecker.#keep` calls itself "the one way a record holding what a scope settles later is written, so no table or unit holds the scope's handler". `Iterations` and `VariableScope` each take that handler (`#recorded`) as a constructor argument.
- That second way forces a third layer. Because those two units hold a handler, each also builds a `recorded` object repeating its reads (`IterationsRecorded`, `VariableRecords`), and `unitsRecorded` (measured: 29 lines) copies 16 units to swap the two in. `VariableScope` then forwards six of its own methods to `this.recorded`.
- `BodyChecker.recordFieldRead` already passes `this.fieldReads` to `#keep` as a bare table.

**One home.** `bodyRecords`. Constructs record through the context as `recordField` and `recordLookedUpOn` do now. A fact read straight from a table is `at: recordAt('patterns')`, one helper for the 11 entries of that form. `StructLiterals.made` becomes a function over the table's entries; `CollectionForms`' default form moves to its fact.

**Units that stay**, because they hold behaviour: `calls`, `implicit`, `decisions`, `valueCalls`, `chains`, `functions`, `labels`, `sugars`, `narrowedReads`, and `VariableScope` for what changed, what lives in a cell and how parameters pass.

**Count.** Classes and their comments −135, unit interfaces −32, `VariableRecords` with `recorded` and its forwarders −65, `unitsRecorded` −34, fact entries −38, imports −12; new table lines, helper and context methods about +60.

**Risk.** Mechanical and typed. `docs/arch/architecture.md` ("What one body's rules gather lives in per-concern units", "A feature adds a unit") states today's rule, so this is a decision to amend: a unit is for behaviour, a table for a record. Check that a body a later revision takes over still holds nothing of its checker.

## 2. The exhaustive `default` takes five lines where two do (48 here, ~378 in `src`)

**Where.** 16 switches in the area, 126 in `src` (measured).

**Evidence.** The area writes

```ts
default: {
  const unhandled: never = shape;
  return unhandled;
}
```

`src/foundation/language/failure-messages.ts` and `src/runtime/host/entries/programs.ts` write the same check as `return failure satisfies never;`.

**One home.** `default: return x satisfies never;`, stated once as a one-way rule in `docs/reuse/structures-and-invariants.md`. Two lines for five, by one ast-grep rewrite.

**Risk.** Low: both forms fail to typecheck on a missing case and return the value at run time.

## 3. What a callee or member names is decided in four places (~65)

**Where.** `checkMemberAccess` and `readsNothing` (`expressions/access/member-access.ts`), `namedFunctions` (`expressions/access/function-values/naming.ts`), `calleeRead` (`expressions/calls/callee-reads.ts`), `callNamed` (`expressions/calls/calls.ts`).

**Evidence.**

- Each asks some of the same questions in its own order: a missing name, a namespace, the entity the member names, the owner type, else a value's member.
- `calleeRead` tests all four, returns only `{ kind: 'named', callee, entity }`, and `callNamed` asks them again, ending in `owner ?? unreachable('A member call named reads a type or a namespace.')`. That guard exists because the first answer was dropped.
- `checkMemberAccess` reads the owner and the entity, then calls `namedFunctions`, which reads both again.
- `VariantCall` (`expressions/structs/variants.ts`) repeats `WrittenCall` (`resolution/calls/resolve/index.ts`) field for field.
- `calls.ts` has a private `resolve(context, call, name, candidates)` building a `CallRequest` from a `WrittenCall`. `callMethod`, `callStruct` and `checkVariantCall` spell out the same seven fields.

**One home.** `memberMeaning(context, access)`, returning `nothing`, `entity` (with its owner), `static` (with its owner) or `value`; the four sites dispatch on it. `resolve`, exported and taking optional `receiver` and `hint`, for the requests.

**Count.** About −35 for the meaning, −30 for the requests and `VariantCall`.

**Risk.** Medium for the meaning: `accessOwner` records the type written for tools, so it must still run before the entity is used. The requests are safe alone and can go first.

## 4. An opaque struct literal has its own item checker (~45)

**Where.** `checkOpaqueComprehended`, `checkNamedOf`, `checkNamedItem`, `NamedGiven`, `unknownNamed` (`expressions/structs/struct-comprehensions.ts`) against `checkItem` and `reportMisfit` (`expressions/structs/literal-fields/items.ts`).

**Evidence.** For a target whose fields aren't all known, `checkNamedItem` finds the field, reports `unknownField` or `repeatedField`, records the field and checks the value. `checkItem` does the same against a `LiteralShape`. `openShapeOf` (`structs.ts`) and `spreadField` (`spread-items.ts`) already build shape fields from `typeRules.fieldType`, which is all `checkNamedItem` reads.

**One home.** `checkLiteralFields`, given a shape whose fields are those the literal's items name. Only the comprehension over keys not known, and the check that both together give exactly the target's keys, stay apart.

**Risk.** Medium. Items would be matched through an `Inference` rather than `expect`. The shared path also reports a positional item, which this one drops silently. That is no hole today: the parser refuses a positional item or a spread beside a comprehension (2006, 2032; confirmed with `ista check`), so the effect is a second report on code already refused.

## 5. Array and map literals are checked twice, by scope (~40, up to ~85)

**Where.** `expressions/collections/literals.ts` against `joining-literals.ts`.

**Evidence.**

- `checkArray` and `checkMap` branch on `context.scopes.isOpen` into two implementations. Struct literals have one: `checkLiteralFields` calls `scopes.join`, which opens a scope of its own where none is current.
- `checkJoiningMap` and `entriesOf` walk a map's entries alike, down to `{ type: pairs.key, span: entry.span, site: undefined }`.
- Both then end the same way: `agreeOn(…, 'key') ?? expectedKey ?? neverType`, the same for `'value'`, a loop of `settleMapSpread`, and `wellKnownOf(context.checker, wellKnown.map, [key, value])`.

**One home.** Step one (~40, low risk): one entry walk and one `agreedMap`, used by both. Step two (~85 in all, high risk): always join, as struct literals do, keeping the declared-type and empty-literal cases in front.

**Risk.** Step two changes how items settle where a type is expected, so expect diagnostics to move. Take step one, and try step two only against the conformance and order sweeps.

## 6. Small double standards (~140)

Each is under 40 lines and kept because it is a second way to do one thing.

| Where | Second way | One home | Net |
|---|---|---|---|
| `declarations/layout/index.ts`: `fieldNamed`, `fieldNamesOf`, `openSpreadOf` | each walks anonymous, recursive and nominal-with-spread again | one lazy list of `{ name, member() }`; `fieldsOf` keeps its cached path | ~30 |
| `variants.test.ts`, `variant-calls.test.ts` | `GeneratedVariant`, `variants` and `declaration`, identical | a `*.test-kit.ts` | ~25 |
| `expressions/control/select.test.ts` | a language-level test asserting only codes, which `docs/reuse/testing.md` sends to conformance | `test/conformance/15-concurrency/04-select/` | ~25 |
| `declarations/conditions/index.ts`, `functions/functions.ts`, `functions/contexts/contexts.ts`, `constants/context-constants.ts` | the same `reportMember`: `moduleOf`, then a diagnostic of `name.span` and `name.text` | one `reportsNamed(checker, diagnostic)` | ~20 |
| `openSpread` (`layout/spreads.ts`), `restType` (`patterns/walk/kinds/struct-fields.ts`) | the mapped type of a type's keys less some names, both with the same six `mappedType` fields | one function beside `withoutKeys` (`types/traits/fields/struct-keys.ts`) | ~15 |
| `reachedAliases` (`declarations/expansion/type-matches.ts`) | a hand-written worklist | `nodesReachedFrom`, as `docs/reuse/structures-and-invariants.md` asks; seed it with the alias's own uses, so the alias counts only when reached | ~12 |
| `checkNamedLiteral` (`expressions/structs/structs.ts`) | returns `namedLiteralType(…)` unchanged | rename the inner one | ~8 |
| `membersOf` (`used-code/unread-choices.ts`) | a private copy | `membersOf` (`types/type/index.ts`) | ~4 |

## Considered and left out

- **Variant facts beside types** (SPEC, a question). `narrowing/variants.ts` and `exhaustiveness/variant-evidence.ts` (173 lines) meet, join and subtract sets of variant names next to a type algebra that already does so for types. They exist because "a variant is no type (§5.3)". If a value narrowed to some variants were a type, most of this would go, and tracker Q145 with it, but a new type kind costs lines everywhere types are read. Not estimated, not counted.
- **`stoppedOperation` early returns**: repeated, but each is the control flow of its site.
- **The three expansion rules** (`declarations/expansion/`): already share `edges.ts`; what differs is the graph.
- **`extends` and `implements` clause readers**: the shared part is already in `operands.ts`.

## Root causes

1. **A unit per construct became the rule for data as well as behaviour.** The architecture says a feature adds a unit, so a construct with one table and no logic still gets a class, an interface and a slot. The pass tables later made such a unit empty, but the rule was not revisited. This is finding 1, the largest.
2. **A leak was fixed at its consumers.** Two units received the scope's handler, which a checked body must not hold. Read-only copies were added to hide it, instead of writing those records through `#keep`, which was made for this.
3. **The known case and the open case are separate implementations.** Collection literals by scope (5) and struct literals by whether the fields are known (4) each have a path per case, though a shape or a scope that may be open covers both. `checkLiteralFields` shows the unified form works.
4. **A decision is made, then its answer dropped.** `calleeRead` classifies a callee and returns less than it learned, so later steps ask again and guard with `unreachable` (3).

## Seen elsewhere

- `src/`: 110 more `const unhandled: never` switches outside the area (finding 2).
- `src/compiler/checker/rules/flow/build/expressions/index.ts`, `lookup/denotations/index.ts`, `types/written/patterns/named-selection.ts`: `kind === 'variant' || kind === 'variants'` spelled out, as in seven places here; `VariantNaming` (`binder/entities/types.ts`) has no guard function.
- `src/compiler/checker/wiring/body/facts/body-facts.ts`: holds the 11 forwarding `at` entries counted in finding 1.
