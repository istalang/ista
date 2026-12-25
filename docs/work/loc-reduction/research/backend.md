---
description: LOC and quality audit of lowering, the optimizer, definition/ and codegen/ (production and tests) at a8302d188, with a validation gap it found; read before planning a reduction in any of them
owner: audit-pevi
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [audit, loc, lowering, definition, codegen, optimizer]
---

# Audit: backend

A second opinion, not an instruction: check each finding against the code and decide for yourselves.

**Coverage.** I read all production code of the four folders (32k lines), most of it with imports
and long comments stripped. Of the tests (8.4k lines) I read about a third, chosen from clone hits
and test titles. I ran jscpd (45 tokens), `tsm unused`, `rg` and small probe scripts. I ran no test
suite and changed no code.

**Baseline.** jscpd finds 17 clones, 119 lines (0.29%), none over 13 lines. `tsm unused` lists only
types. There is no dead subsystem. What is left is one rule written twice in different words.

**LOC figures are estimates**: lines named, less what replaces them. No edit was prototyped. They
total about 700 lines, 540 in production and 160 in tests. Paths are under `src/`.

| # | Finding | Principle | Net LOC | Risk |
|---|---|---|---|---|
| 1 | Validation lists every reference by hand, and misses some | DRY | −170 to −220 | medium |
| 2 | One lowering rule emitted by several hand-written copies (table) | DRY, no double standards | −80 | low |
| 3 | Folding spells one slot operand four times | DRY | −70 | low |
| 4 | An instruction's writes are stated in two tables | single source of truth | −50 | low |
| 5 | Two guarded readers of the checker | no double standards | −45 | medium |
| 6 | Codegen's constructions repeat one frame | DRY | −45 | low |
| 7 | "Switch, write each case, join" written by hand | DRY | −40 | low |
| 8 | Three ways to call a prelude function by name | no double standards | −35 | low |
| 9 | Tests: seven copies of "check, diagnose, lower" | DRY | −60 | low |
| 10 | Tests: one key-stability property in two files | DRY | −60 | low |
| 11 | Tests: folding across optional and union layouts | DRY | −40 | low |

## Findings

### 1. Validation lists every reference by hand, and misses some (−170 to −220)

**Where.** `definition/validation/references.ts` (314 lines) against `definition/references.ts`.

**Evidence.** `references.ts` finds every reference by walking the schema, "never by knowing its
shapes". Validation has a second way: `holdingsOf`, `typeHoldings`, `functionHoldings`,
`itemHoldings`, `fieldHoldings`, `instanceAt` and others name each field that holds a reference. The
tracker already notes the duplication (Q81, Q237).

**It is also a correctness gap.** Fields added later were never listed. I gave `validationIssues`
three Definitions with an index outside its table. It returned `[]` for each, and `referencesIn`
found each one:

- a type row's `defaults.runs` naming function 9
- a dictionary's `captures` naming type 9
- a function's `sharing[].captures` naming type 9

The validation banner promises that "every index lands in its table", so a corrupted Definition with
one of these is accepted at load.

**One home.** `referencesIn` per table entry, with the `instance` hooks of `Renumbering` for the
shared-entry and closure rules. `typesIn` (`tables/type-facts.ts`) then has no caller. The
`entries`, `constants` and `dictionaries` of `operandsOf` are read only by validation, so they can
go the same way.

**Risk.**

- Messages get coarser: "type 0 (S)" instead of "type 0 (S) field x". `references.test.ts` asserts the
  longer form.
- Q81's objection is that the schema walk recurses, while validation walks values on its own stack. In
  my probe the walk and the encoder both passed at depth 2,000 and both failed at 3,000. I did not
  test bytes made to nest deeper. The low figure keeps the separate value walk; the high one drops it.

**If only one thing is done here, fix the gap.**

### 2. One lowering rule emitted by several hand-written copies (−80)

Paths are under `compiler/lowering/`.

| Rule | Copies | One home | Net |
|---|---|---|---|
| Make a closure | `closureMade` (`flow/operations.ts`) repeats `closureOf` | `closureOf` (`functions/fits/index.ts`) | −12 |
| Borrow the value behind a cell or reference | `loadBehind` (`flow/places/parts.ts`), `loaded` (`synthesized/trait-objects.ts`), inline in `copied` | one function taking the root | −14 |
| Read a struct's field by name | `structFieldRead` and the literal branch of `keyedRead` (`parts.ts`), `storedField` (`values/required-fields.ts`) | `structFieldRead` over a `CodeContext` | −22 |
| Take an entry's parameter or throw | `const [value] = code.parameters; if (value === undefined)` in `convertingEntry`, `anyConversionEntry`, `anyFieldEntry`, `Encoder.write`; the capture form in `wrappingEntry` | `SynthesizedCode.parameter(index)`, which `passedOn` already does inline | −14 |
| An instance's frame | `instanceFrame` and `builtFrame` (`functions/frames.ts`) differ in `mode` and `result` | one function | −14 |
| Run a flow analysis to a fixpoint | `declaringWrites` (`flow/variables.ts`) uses a last-in stack, which `settling.ts` rejects by name | `visitUntilSettled` | −5 |

### 3. Folding spells one slot operand four times (−70)

**Where.** `compiler/lowering/tables/folding/operands.ts`.

**Evidence.** `constant`, `variant`, `structField` and `intoUnion` each write the same pair:

- blanked: `isSlot(i.X) ? i : { ...i, X: undefined }`
- shared: `ownOr(…, () => sharedOr(each, sharing, { item: { kind: X, X: … }, differing: (X) => ({ X }) }))`

The item's kind equals the operand's name in all four. `ownOr`, `sharedOr`, `SharedOperand` and
`plainOf` exist to serve this repetition.

**One home.** A factory, `slotted('constant')`, with an option for the kinds that also share a
built type. `closure`, `call`, `switch`, `newCell` and places keep rows of their own.

**Risk.** Low. `intoUnion` drops its type when every placement is `itself`; keep that rule.

### 4. An instruction's writes are stated in two tables (−50)

**Where.** `operandTable` (`definition/instructions/instruction.ts`) and `effects`
(`instructions/effects.ts`), one row per kind in each.

**Evidence.** `written` in the first is exactly `owned`, `borrowed` and `taken.owned` of the second.
Both tables state it 33 times. I compared the two over 57,940 lowered instructions of 38 kinds and
found no difference. Also, all 20 `pure: true` rows repeat `mayPanic: false`, which purity implies.

**One home.** One row per kind, with `written` and a pure row's `mayPanic` derived.

**Risk.** Low. `operandsOf` takes no code entry, and a `load` owns or borrows by its register, so the
union must be read without one. The merged module comes close to the 400-line limit.

### 5. Two guarded readers of the checker (−45)

**Where.** `compiler/lowering/checked-reading.ts` (117 lines).

**Evidence.** `cleanCodeOnly` and `usedCodeOnly` build the same object. Both override `bodyOf`,
`constantOf`, `constantNamed` and `keys.declaration`, throw the same `LoweredMistake`, and wrap
constants in `valued`. They differ in what they ask before a read.

**One home.** One `guardedReading(checker, guard)`, with a guard per caller.

**Question, not a defect.** Only `cleanCodeOnly` guards `writtenConstantOf`. This may be deliberate,
since listing a build's starts reads constants before they are used. If so, the file should say so.

### 6. Codegen's constructions repeat one frame (−45)

**Where.** `codegen/instructions/index.ts`.

**Evidence.** 11 emitters are `assigned(scope, i.dst, <expression>, movedOut(scope, i, at))`, most over
seven lines, and `intoUnion` writes it three times. Only the expression differs.

**One home.** `building((scope, i) => expression)`, giving the emitter.

### 7. "Switch, write each case, join" written by hand (−40)

**Where.** `compiler/lowering/`: `eachVariant` and `onEachMember` (`values/variant-values.ts`),
`rebuiltVariant` (`functions/fits/parts.ts`), `switchOverMembers` (`synthesized/trait-objects.ts`),
`Encoder.#enum`. Beside them, `outOfAny` and `literalIn` (`values/members/index.ts`) are one
skeleton: test each candidate but the last, move into `result`, jump to `end`.

**One home.** One function over a case count beside `onEachMember`, and one for the test chain.

### 8. Three ways to call a prelude function by name (−35)

**Where.** `callPrelude` (`flow/waits/prelude.ts`), `preludeConversion` (`functions/fits/parts.ts`),
and inline in `writeHostCall` (`synthesized/boundary/host-externs.ts`).

**Evidence.** Each looks up `languageFunctions('prelude', name)`, throws `The prelude declares no …`,
makes a `rootInstance` and emits the call. Two are told the result type; the first reads it from the
declaration.

**One home.** `callPrelude`, moved to `calls/`, with a line in `docs/reuse/lowering-and-ir.md`.

### 9. Tests: seven copies of "check, diagnose, lower" (−60)

**Where.** `encodedDespiteCycles` (`compile.test-kit.ts`), `lowering-order.test.ts`,
`std-lowering.test.ts`, `shared-entries.test.ts`, `keep-keys.test.ts`,
`plain-owns-nothing.test.ts`, `difference-codec.test.ts`.

**Evidence.** Four of the test files write their own error for a program that doesn't compile;
`keep-keys` and `plain-owns-nothing` never diagnose at all. Tracker Q244 names one of the seven.

**One home.** A `loweredMain(files, options)` in `compile.test-kit.ts`.

### 10. Tests: one key-stability property in two files (−60)

**Where.** `compiler/lowering/tables/instances/entry-keys.test.ts` ("keep every key when code is
inserted above…") and `key-stability.test.ts` ("hold, entries and types, when code is inserted above
an item").

**Evidence.** Same generator, same assertion, different sample items. Moving the overload, the static
and the extra lambda into the second lets the first go. The second's banner claims a static, which
its items lack.

### 11. Tests: folding across optional and union layouts (−40)

**Where.** `folding/optional-layouts.test.ts` and `union-layouts.test.ts`.

**Evidence.** The same two tests over different declarations: one entry shared per generic, then what
`main` gives. One `it.each` table covers both.

## Measured, and not recommended

**The std lowering cache** (`tables/std/`, `tables/requests.ts` and their test, about 835 lines) only
saves time. On 10 small programs, lowering took 9.4 ms with it and 24 ms without. The optimizer's own
cache (`shared-entries.ts`) took 11.7 ms against 23.4 ms. Every constant that calls a function lowers a
side program, so both also help a single build. I would keep them, but the std cache is the largest
single block here that could go if about 15 ms per program were acceptable.

## Root causes

- **A generic mechanism arrives and the older hand-written one stays.** The schema walk replaced
  knowledge of shapes everywhere but validation. The result is not only extra lines: the hand list fell
  behind the schema unnoticed (finding 1). A change adding a shared mechanism should delete what it
  replaces.
- **A table per question, not per thing.** Exhaustive tables keyed by instruction kind are easy to add,
  so each new question got its own: operands, effects, parts, folding, emitters. The compiler checks
  that each table is complete, never that two agree (finding 4).
- **Lowering has no shared layer for small emissions.** `CodeWriter` emits single instructions, and each
  feature composes the next level itself: a closure, a borrow, a switch with a join, a prelude call
  (findings 2, 7, 8). `SynthesizedCode` is that layer for synthesized code alone.
- **Derived JSON codecs are written in TypeScript** (`encoder.ts` 178 lines, `decoder.ts` 310), though
  the project prefers Ista. Field loops (§11.2) could express the struct part, but nothing loops over an
  enum's variants, so they can't move today. Worth weighing if such a loop is ever proposed. I give no
  figure.

## Seen elsewhere

- The four-line exhaustive `default` (`const unhandled: never`) stands 41 times here and 122 times in
  `src`. `checker-constructs.md` counts it; it is not in my total.
- `definition/analysis/borrows.ts` `reachedFrom` repeats `nodesReachedFrom`; see `cross-cutting.md`.
- Two exported interfaces are named `ExternSignature`, with different shapes
  (`definition/keys/extern-key.ts`, `definition/tables/extern-signature.ts`).
