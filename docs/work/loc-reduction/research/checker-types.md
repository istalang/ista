---
description: LOC and maintainability audit of src/compiler/checker/types (production and tests), findings ranked by net lines deleted — read before planning a cut in the type model, algebra, fitting, inference, conditions or value kinds
owner: loc-audit
status: active
applies_to: src/compiler/checker/types
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [audit, loc, checker, types]
---

# checker/types: what would delete the most

Read at `a8302d1880`. A second witness, not an instruction: validate each finding and decide yourself.

**Size.** 27,724 production lines (16,069 of code, 7,378 of comments, the rest imports and blanks) and 7,394 of tests.

**Overall.** The area is already well factored. A token-clone search over `checker/` (exact runs of 45 tokens, renamed runs of 62) finds one real production clone inside `types/`: `awaitedOf` and `resolvedThrough` (`type/functions/futures.ts`), about 15 lines. The other hits are in tests, or alike only by shape. No dead export was found: `tsm unused` lists only types and functions used inside their own file. What is left is parallel mechanisms, about **420 lines** without changing behaviour, and about **80** more behind a spec decision.

**How lines were counted.** By hand from the files, doc comments included. No edit was prototyped, so read each as ±25%. Paths are under `src/compiler/checker/types/` unless they start with `resolution/` (`src/compiler/checker/resolution/`).

| # | Finding | Net LOC | Risk |
|---|---|---|---|
| 1 | Value kinds: a second, composed route to what one walk answers | −115 | speed: measure first |
| 2 | Two exact unifiers (SPEC) | −80 | changes union edge cases |
| 3 | Inference: hand-written map building and undo | −80 | low |
| 4 | Inference: one set of operations re-declared as three interfaces | −60 | low |
| 5 | Variance: two shapes, and `composed` written three times | −50 | low |
| 6 | Walks over a type's parts written one by one | −40 | low, one check |
| 7 | `Joining`: a view of `Fitting` that adds nothing | −35 | none found |
| 8 | Small ones | −40 | low |

## Findings

### 1. Value kinds compose where sendability just walks — −115
- **Principle:** no double standards; single source of truth (three caches of one answer).
- **Where:** `properties/value-kinds.ts` (250 lines), `properties/kind-entries.ts` (60).
- **Evidence:** "what do the values of this type hold" is answered for sendability by one fold and one table (`sendabilityOfValues`, `programSendability`). For kinds it is answered twice:
  - `walkedKindsOf`: `typesHeld(handledView(checker), type).map(ownValueKindsOf)`, the union of it. Three lines, used for recursive and computed types.
  - `declaredKindsOf` + `DeclaredKinds.dependent` + `composedKindsOf` + `instantiatedKindsOf` + `passesArgumentsThrough`, routed by `heldKindsOf`, over two more tables (`declared kinds`, `composed kinds`). By its own docs it gives the same union, so that "a type's kinds compose without walking its layout again".
- **One home:** `walkedKindsOf` behind one table keyed by type, with the `holdsNoKind` shortcut kept. `partsDecidedBy` stays: `rules/kinds/data-kinds.ts` calls it.
- **Risk:** the composed route is a speed optimization. Tracker B71 counts kind code as 8% of std-tests' checking time, and composing a type's kinds the first time as 1.9%. Run `profile:check` before and after; if the walk costs more than about 1%, drop this finding.

### 2. SPEC — two exact unifiers — −80
- **Principle:** no double standards (one problem, two mechanisms).
- **Where:** `inference/system/relating/equal.ts` (`equalTypes`, 305 lines); `resolution/meets/relations.ts` (`exactly`, 133 lines).
- **Evidence:** both ask "is this type exactly that pattern, binding its variables", in the same order: error type, no variables left, a variable binds, not yet reducible gives `pendingAnswer`, recursive through `UnfoldingPairs.relate`, union, then parts. Both unions start the same way: `partitionMembers`, then `remainingMembers(fixed, given).length > 0` gives no, then the rest goes to the open members.
- **They differ on:**

  | Case | `equalTypes` | `exactly` |
  |---|---|---|
  | Nothing left for the open member | yes | no |
  | Several open members | the only possible pairing, else not yet | the first match, in order |
  | `any` trait bounds | as a set (`equalTraitBounds`) | in order (`pairedTraits`) |
  | Two sides with no variable | `standsAsIs` | `sameNormalForm` |

- **One home:** one unifier taking `{ variableOf, bind, meetError, same }`, called by both. The second and third rows look accidental: first-match depends on the order members are written in, which `equal.ts` says it avoids on purpose (B126). The first row looks intended (`infer T | None` must bind something) and would stay a parameter.
- **Risk:** real. Decide the rows in the spec first, then move the code.

### 3. Inference builds maps and undoes them by hand — −80
- **Principle:** DRY.
- **Map building, −50.** The same loop, "for each key, read a type, keep it if defined", is written about ten times:
  - `inference/system/reading.ts`: `tentativeSubstitution`, `knownSubstitution`, `settledAmong`, `defaultsIn`
  - `inference/system-reading.ts`: `fixedIn`
  - `inference/variables.ts`: `givenIn`, `byVariable`
  - `inference/system/fixing.ts`: `guidedThrough`, `fixingToward`
  - `inference/infer.ts`: `guided`

  The first two differ only in the reading: `reading.givenOf(v) ?? tentativeOf(v, reading)` against `knownAs(v, reading)`.
  **One home:** `foundBy(keys, read): Map` in `foundation/structures/collections/`, listed in `docs/reuse/structures-and-invariants.md`.
- **Undo, −30.** "Set, and log how to put the old value back" is `BoundStore.#put`, and is written again in `MatchNotes.refused` and `MatchNotes.severalMembersGiven`. `VariableTable.adopt` and `add` loop where `copyInto` (`bounds/index.ts`) already copies.
  **One home:** `#put` and `copyInto` as functions beside the undo log, taking the log.
- **Risk:** low. Keep each caller's iteration order.

### 4. One set of operations, declared three times — −60
- **Principle:** no double standards (converters between internal shapes); shallow wrappers.
- **Where:** `inference/system/rules.ts` (`SystemOperations`), `relating/relate.ts` (`Relating`), `relating/equal.ts` (`Equating`), `bounding/bounds/bound-rules.ts` (`BoundRules`).
- **Evidence:** `Relating` has 12 members. Eight (`fitting`, `unfolding`, `isUnknown`, `constrain`, `trial`, `meetError`, `noteNever`, `equal`) are `SystemOperations`' own, `equal` wrapped in `atomic`; three only forward to `ops.binding()`. `Equating`'s five are the same story. `conversionRulesOf` and `equalityOf` copy them across field by field, and the docs of `trial`, `meetError` and `isUnknown` are written out again each time. In `BoundRules`, `fits`, `same` and `takesAnonymousStruct` follow from `fitting` alone.
- **One home:** `SystemOperations`, in a module beneath `relating/`, taken by `relatedAsIs` and `equalTypes` directly, with `advise` added to it. Keep `BoundRules` as the store's seam, since its tests fake it.
- **Risk:** low. `collectEqualities` uses the non-atomic `equal` on purpose; keep the two apart by name.

### 5. Variance has two shapes, and its composition three copies — −50
- **Principle:** one representation per meaning; DRY.
- **Where:** `type/form-variance.ts`, `type/variance-lattice.ts`, `variance/usage-walk.ts`, `resolution/meets/inclusion.ts`.
- **Evidence:** `Variance` is `'covariant' | 'contravariant' | 'invariant'`. `FormVariance` is the same three as objects, `{ kind: 'same' }` for `'invariant'`, plus `futureValue`. `argumentVariance` exists only to convert one to the other, and callers write `.map(argumentVariance)` to cross over. Because of the two shapes, one function is written three times:
  - `composed` in `variance-lattice.ts`
  - `usageAt` in `usage-walk.ts`, which imports `composed` too
  - a private `composed` in `inclusion.ts`

  All three: covariant gives `at`, contravariant gives `flipped(at)`, anything else `'invariant'`.
- **One home:** `type FormVariance = Variance | 'futureValue'`. `argumentVariance`, the four constants, `usageAt` and the second `composed` go; the lattice's `composed` accepts `'futureValue'` as invariant.
- **Risk:** low; types catch every reader. A missing variance must still read as `'invariant'`.

### 6. Walks over a type's parts, one by one — −40
- **Principle:** DRY.
- **Evidence:**
  - "Every part of kind K, memoized": `anyTypesIn`, `computedTypesIn`, `meetsIn` (`parts/type-parts.ts`), `matchUsesIn` (`written/matches/type-match.ts`), and `nominalsIn` (`type/type-children.ts`, not memoized). Each has its own `WeakMap`.
  - "Does any part satisfy P, memoized, leaves skipped": `holdsRecursion` (`type/type-children.ts`) and `holdsDifference` (`algebra/layout.ts`), the same body with another kind.
  - `mentionsAnyOf` exists twice under one name: exported from `type-parts.ts` over the memoized `openKeysIn`, and private in `type-children.ts` as a raw walk.
- **One home:** `partsOfKind(picks, { inside })` and `holdsPart(is)` in `type/type-children.ts`, each owning its memo. Move `openKeysIn` down beside them, as it needs only `typeChildren` and `boundParameters`; the private `mentionsAnyOf` then goes.
- **Risk:** low. Check one thing: `openKeysIn` drops keys a part binds itself and the raw walk doesn't, so a graph node re-binding an outer key would read differently.

### 7. `Joining` is `Fitting` again — −35
- **Principle:** shallow wrapper.
- **Where:** `fitting/join.ts`, `fitting/join.test.ts`, `inference/system/bounding/binding.ts`, `constructs/agreement/`.
- **Evidence:** `Joining` is `Pick<CheckerContext, 'fitOf' | 'fitValue' | 'typeRules' | 'fitting'>`. `joiningOf(fitting)` builds all four from `fitting`, `typeRules: fitting` included. The checker's own `fitOf` and `fitValue` are the same two calls on `this.fitting`, uncached (`wiring/program/program-checker.ts`). `join.test.ts` rebuilds the object by hand, and `BindingTarget` carries `fitting` and `joining` side by side.
- **One home:** `joinOf` and `holdsEach` take a `Fitting`; callers holding a checker pass `checker.fitting`.
- **Risk:** none found. Confirm that `checker.typeRules` and `checker.fitting` answer alike; `joiningOf` already assumes it.

### 8. Small ones — −40 together
- **`sameTypeOf(types)`, −15 (DRY).** "All defined, all the first's normal form" is written in `sharedExactly` (`traits/conditions/common-conditions.ts`), `sameMember` (`inference/settling/fillings.ts`), `guaranteedBy`'s `shared`, `partJoin`, and `settledType` (`resolution/meets/inclusion.ts`). In `common-conditions.ts`, `allFields` is `allDefined` at another type.
- **`addToGroup`, −8 (double standard).** `foundation/structures/collections/groups.ts` has it. `bySubject` (`condition-bounds.ts`) and `exactTypesOnce` (`normal-condition.ts`) spell it out with array spreads.
- **`fit.test.ts`, −17.** The properties "makes a plain function async before any wrap" and "fits a function returning never" share an 18-line body and differ in `found`'s result. One helper, two calls.

## Looked at and left alone
- **`ExactAlternative` beside `Conjunction`.** Looks like two shapes for `exactly`; it isn't. `exactly A | B and (X or Y)` is asked member by member (§8.5), which a flat list of alternatives can't say.
- **The test twins** (`naive.test-kit.ts`, `closing.test-kit.ts`, `recursive-bisimulation.test-kit.ts`, about 900 lines). They repeat the algebra on purpose, as independent oracles.
- **Handler tables with 10 or more identical entries** (`disposability`, `headPairings`, `ownSendabilities`, `partsByKind`, `noDeclaredBounds`). `handlerOrElse` would cut about 60 lines, but the tables are exhaustive so that a new kind fails to compile (AGENTS.md). A policy question, not a defect.

## Root causes
1. **Each consumer re-declares its dependencies as a new interface.** `Relating`, `Equating`, `BoundRules`, `Joining`, `BindingTarget` and `SystemReading` are each a slice of one system, renamed and documented again, then filled in field by field. The slices keep modules apart, but where only one implementation exists the seam buys nothing. Take the owner's type, or a `Pick` of it, unless a test or a second implementation needs the seam. Behind findings 4 and 7.
2. **"A type against a pattern with variables" has no single owner.** Inference has `relate.ts` and `equal.ts`; `resolution/meets` has `inclusion.ts` and `relations.ts`, with its own bounds by variance, joins and settling. Both sit on the same helpers (`paired-parts.ts`, `union-partition.ts`, `UnfoldingPairs`), so the sharing stopped one level too low. Finding 2 is the first step; whether `within` with variables could run on the constraint system is worth a spike, and I put no number on it.
3. **A speed-up stays beside what it replaced.** Behind finding 1. Kinds keep both the walk and the composition, as both are needed for some types. An optimization that can't retire the plain version should show its measured gain where it is written.
4. **Generic walks and map helpers have no obvious home,** so each feature writes its own: the reuse index lists the finished collectors (`anyTypesIn`), not a way to make one, and has nothing for "build a map from what is found". Behind findings 3 and 6.
5. **Comments are 27% of production lines** (7,378; 2,324 in file banners). Much of it is real rationale, but interface members re-declared under cause 1 repeat their docs too. Cutting those interfaces is the honest way to shrink it, not trimming prose.

## Seen elsewhere
- `resolution/meets/inclusion.ts`: a private `composed` (finding 5), and `holdsAt`, the same three-way dispatch by variance as `fitsPosition` (`fitting/fit/parts.ts`) under other predicates.
- `resolution/choosing/candidates.ts:227`: walks a type three times, with `anyTypesIn`, `computedTypesIn` and `meetsIn`; one walk with a wider pick would do (finding 6).
- `docs/reuse/types-and-fitting.md:97`: names `DeclaredKinds`' fields `marks` and `dependent`; the code has `kinds` and `dependent`.
