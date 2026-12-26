---
description: what annotation values use of the checker's constant walk (rules/computation): expression kinds, conversions, callers, counted over every .ista file; read before trimming the walk or changing what an annotation value may hold
status: active
applies_to: src/compiler/checker/rules/computation, src/compiler/checker/rules/annotations
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [research, annotations, constants]
---

# What annotation values use of the constant walk (raw, at 5868d8dbd2)

**The walk,** `src/compiler/checker/rules/computation/`, 1,196 non-test lines: `index.ts` 370, `forms.ts` 328,
`constructors.ts` 221, `calls.ts` 85, `named-functions.ts` 78, `scope.ts` 69, `annotation-calls.ts` 45.

- **Expression kinds** (`index.ts`): sugars by their core; the six literals; `Parenthesized`, `Upcast`; `Unary` (signed
  numbers only); `Identifier`, `MemberAccess`; `TypeApplication`; `Call`; `StructLiteral`; `Tuple`; `ArrayLiteral`;
  `MapLiteral`; `Lambda`; the rest refused.
- **Conversions** (`forms.ts` `convertedForm`): `numeric`, `none`, `base`, `tupled`, `untupled`, `anonymousStruct`,
  `parts`, `async`, `context`, `any`, `split` (refused); union wrapping (`into`) apart, in `fittedForm`.
- **Callers,** two: `constructs/declarations/constants/constants.ts` (initializers; `data` for data modules, which runs
  no call, else `run`) and `rules/annotations/value.ts` (annotation values, calls refused, an `any` in the result
  rejected). Field defaults are computed inside the walk, where a constant or an annotation omits a field. No importer
  found for context constants, literals in bodies or the program interface.

**Annotation uses,** counted with the repo's parser over 2,081 `.ista` files (450 with annotations, 765 uses; invalid
tests included, Markdown not): bare 121, braced 643, braced and empty 6.

| Value kind | Count |
|---|---|
| string literal | 553 |
| lambda | 47 (the ORM's `@References`, `@DefaultValue`) |
| map literal | 17 (prelude, testing) |
| array literal | 6 |
| struct literal | 2 at the top, both invalid tests; 12 nested |
| name of a constant | 2 |
| variant constructor | 2 |
| int literal | 1, an invalid test |
| call | 8, all invalid tests |
| float, bool, tuple, name of a function | none |

**Conversions an annotation value took,** logged by a copy of the checker over 418 of the 450 files (the rest mostly
`*.test.ista` of `examples/` and `website/`): `base` twice (a literal-typed constant into `String`); `any` once, then
refused (5919); `numeric`, `into`, `parts`, `tupled`, `untupled`, `anonymousStruct`, `async`, `context`, `split` not
found. Conversions inside lambda bodies and inside omitted fields' defaults weren't logged.

**What it means for the walk** (the lead's reading, corrected by the plan's review): what stays is decided by what the
spec lets an annotation's value hold, not by these counts. That is literal data, a variant's constructor (the `Call`
arm's `variantCall`), a generic function or struct named as a value (`TypeApplication`), an `annotation` read (§5.5,
`annotation-calls.ts`, with 5961 for its cycle), and any conversion those can take. What only a constant's initializer
reached is the function-call route, `calls.ts`, alone: an annotation may hold a function converted to `async` (the
review's second pass ran one), and `context` shares its arm (`convertedFunction` in `forms.ts`).

**Superseded:** the walk is deleted whole, an annotation's value a constant expression as any other (`spike-no-value-walk.md`, `design.md` rule 1); the counts above stand.
