---
description: how big a type-level read of annotations is (the keys of a struct whose field carries an annotation), what the spec and checker say today, the alternatives that work now, compile-time `if` in comprehensions and mapped types in two steps, a declared type-level function property, and `Schema.of` over a tuple of types; read before designing annotation-driven key sets, key filters or code run while a type resolves
status: active
applies_to: docs/spec (§4.6, §5.2, §5.5, §8.1, §8.5, §10.5, §11.2, §21), src/compiler/checker (types, rules/annotations, rules/computation, rules/kinds), examples/orm
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [orm, research, annotations, types, key-sets, mapped-types, constants]
---

# Type-level annotation reads: findings

Scratch files are in `/private/tmp/claude-501/s/406181031551/scratchpad/annot/`; every result below comes from `node dist/cli/main.js check|run` on them. No source was changed.

## Headline

- **Two alternatives work today with no language change.**
  - An associated type naming the generated keys: `Omit<R, R.Generated>`.
  - A defaulted key-set parameter derived from field types: `struct TableOf<R: {}, G: keyof(R) = GenKeys<R>>`.
- **Annotations are invisible to types by spec and by code.** The exceptions are one fitting rule (§5.2, nominal to anonymous struct) and the `lifetimes` annotations the compiler reads (§5.5 "Read by the toolchain").
- **Smallest sound language change:** one new computed type that reads an annotation (or the annotated keys) of a struct, declared in the prelude. No parser change, no lowering, no persisted format.
- **I found a compiler crash and a doc contradiction on the way** (section 7).

## 1. Spec

**Annotations, §5.5** (`docs/spec/05-declarations/05-annotations.md`)
- Declaration: "An annotation attaches a compile-time value to a declaration. It is a struct value written with `@` before it". "Annotations are ordinary structs."
- Places: "Any other struct may annotate fields, functions, struct and enum declarations and constants". "A field of an anonymous struct type (§5.2) takes none, since no declaration carries it".
- One value per field: "a field's and a function's, which every instance carries, name none of them: `@Tag<T>` on a field of `Box<T>` is a compile error."
- Reading: "The prelude's `annotation<A, S, K>()` gives the annotation of type `A` on the field `K` of the struct type `S` … or `none`". "The value is decided at compile time, per field loop pass and per instantiation". The match is by type identity: "the annotation whose type, the declaration's type parameters given `S`'s arguments, is `A`".
- "An anonymous struct type carries none, every query of it giving `none`." "There is no other reflection".
- Cycles: an annotation reading its own item's annotations is error 5961.
- Prelude signatures, §19.1: `fn annotation<A: {}, S: {}, K in keyof(S)>() -> A?` and `fn annotation<A: {}, S>() -> A?`.

**Annotations and type identity**
- No sentence says annotations are part of a type's identity. A nominal struct is identified by its declaration.
- §8.5: "A struct type's shape is its fields visible where the conversion is written … annotations (§5.5) play no part."
- §5.2, mapped types: "The mapped fields … take no defaults or annotations from `S`."
- The one place annotations affect typing, §5.2: a nominal struct fits an anonymous struct only when "none of its fields is annotated (§5.5)". Verified in `e1.ista`: `Expected { email: String, id: Int }, found User` with an annotated field; the unannotated struct fits.
- Not found: a general rule titled "annotations are invisible to types". It follows from the three quotes above.

**`keyof`, key sets, `Omit`/`Pick`**
- §5.2 key types: "`keyof(S)` is the union of `S`'s field names as String literal types … Over a type parameter with a shape condition it is opaque".
- §8.1 key sets: "A type parameter within a struct's keys, `K: keyof(S)` … It keys whatever a union of keys does: a mapped struct type, `{ [F in K]: S[F] }`, `S[K]` … and a difference, `keyof(S) - K`; each stays opaque until `K` is known".
- §19.1: `Pick<S, K>` and `Omit<S, K>`, "TypeScript's". Prelude source, `src/stdlib/prelude/prelude.ista:992,996`:
  - `type Pick<S: {}, K: keyof(S)> = { [F in K]: S[F] }`
  - `type Omit<S: {}, K: String> = { [F in keyof(S) - K]: S[F] }`

**Type `match`, §4.6**
- "The whole body of an alias or an associated type may be a type `match`". "A member no case matches gives `Never` … so a type `match` filters a union with no `case _: Never`".
- "In a generic body it reduces only when the first case that could match matches whatever its type parameters become … otherwise it stays unreduced … until an instantiation reduces it."

**Type conditions, §8.5, and the task's status**
- The task is done, not in flight. `docs/work/type-conditions/plan.md`, `cleanup.md` and `debt.md` all say `status: done` (last updated 2026-12-05). Commits: `39b0b7a91b docs(type-conditions): plan done`, `a85c3308f2 docs: proposal 22 done`. Spec §8.5 is `status: active`. The folder was never archived to `docs/work/done/`.
- It gives no key filter. §8.5 table: "a mapped-type key, a type field loop's key | no condition beyond its `in`".
- Proposal 22 (`docs/proposals/done/22-type-conditions.md:212,810`) leaves it out: "Key filters: a condition on a mapped or loop key skipping the keys it refuses, as TypeScript's `as` clause does."

**Future work, §21** — both wanted features are listed as left out:
- "Filtering by field type, renaming or making fields optional per field in a mapped struct type, and carrying field annotations into one (§5.2); filtering by name is a key set's".
- "Key filters, a condition on a mapped type's or a field loop's key skipping the keys it refuses … (§5.2, §11.2)".
- Also "Field loops over enums or tuples (§11.2)" and "Struct comprehensions in compile-time constants (§5.1)".

## 2. Implementation

**Type representation** — `src/compiler/checker/types/type/computed/computed-types.ts`
- `ComputedType = AssociatedOfType | FieldOfType | KeysType | MappedType | MatchType`.
- `KeysType { kind: 'keys', of }`. `Omit`'s key is a `difference` whose `of` is a `KeysType` (`opaqueKeysOf`).
- `MappedType { origin, named, parameter, keys, value }` is "opaque … Once the keys are String literals it is the anonymous struct of those fields".

**How an operator stays unresolved over a generic `R`**
- One reduction point: `computed/computed-reduction.ts` `reducedComputed` hands each kind to `TypeRules` (`types/type/type-rules.ts`: `associatedType`, `fieldType`, `keysOf`, `mappedType`, `matchType`).
- The rules are implemented once in `checker/wiring/program/program-type-rules.ts`. `computedReductions` returns the computed type itself while its input is `unsolved`:
  `keysOf: (of) => (unsolved([of]) ? { kind: 'keys', of } : keysOf(checker, unfolded(of)))`.
- Over a shape-bound parameter, `types/traits/fields/field-types.ts` `shapeSource` gives the named literals plus the opaque `{kind:'keys', of}` less them.
- Substitution rebuilds through the same constructors (`types/parts/type-parts.ts` `mapChildren`, `substitution.ts`), so an instantiation reduces it. Lowering never sees one: `lowering/tables/type-table/index.ts:167-171` maps all five kinds to `unreachableInLowering`.

**Where each piece lives**
- Written resolution: `types/written/resolve-type.ts`, `types/written/keys/key-types.ts` (`keysWritten`, `fieldWritten`, `structWritten`, mapped keys), `types/written/matches/`.
- Match reduction: `resolution/type-matches/type-matches.ts`, `case-matching.ts`.
- Mapped reduction: `types/traits/fields/mapped-fields.ts`. Key sets: `types/traits/fields/struct-keys.ts`.
- Printing: `types/text/type-text.ts`, with spelling kept by `types/type/alias-uses.ts` (`{kind:'keyof', of}`).
- Identity keys: `types/identity/type-keys/{structure,spelled,keys}.ts`.
- Fitting: `types/fitting/fit/{index,paired-parts}.ts`. Bounds of an open type: `types/conditions/reading/open-bounds.ts`, `types/traits/conditions/known.ts`.

**`annotation<…>()`**
- Resolved as an ordinary call of a well-known function (`foundation/language/well-known/index.ts:124`). `surface/declared/annotations/annotation-answers.ts` `annotationQueryOf` reads its type arguments.
- The value is decided by `annotationForm` → `fieldAnswer` → `checker.annotations.ofField(field)`, matched with `sameNormalForm`.
- Two readers share it: the constant walk (`rules/computation/annotation-calls.ts`, refused while a type argument is open) and lowering (`lowering/flow/annotation-values.ts`, per instance and per loop pass).

**Can the checker see a field's annotations when reducing a type?** Yes, in three existing ways:
- **Syntactic presence, no checking.** `constructs/declarations/layout/index.ts:315`: `fields.some((field) => (field.declared?.node.annotations?.length ?? 0) > 0)`. This is the fitting rule above.
- **Struct head only, no value.** `rules/annotations/named.ts` `annotationTypeHead`: "An annotation's struct head can be known before its value." Used by `Annotations.carries`, whose doc says "so checking a body never computes an annotation". It gives the entity, not the type arguments.
- **Full value.** `ofField` checks the annotation as a body of its own and computes its form (`rules/annotations/value.ts`). `CheckedAnnotation.type` comes from that body's check (`checked.result`), so the exact type, with arguments, needs the body check but not the computed value.
- `FieldMember.declared` keeps the declaring node; `ofField` returns `[]` for structural projections. `a1.ista` confirms: `annotation<Column, Omit<User,"id">, "email">()` and the `Pick` form both give `null`.
- Layering allows it: `types/` sits below `rules/`, and `TypeRules` is the seam, implemented in wiring where `checker.annotations` is in reach.

## 3. What a new type operator must touch

- **Scanner/parser:** none if it is prelude-declared. Precedent: `Fn` is a prelude `extern struct` the checker resolves to a built type (`fnType`). A new `keyof`-like word would add `syntax/tokens/words/{keywords,type-words}.ts`, `syntax/types/index.ts`, `parser/grammar/types.ts`, `binder/constructs/types.ts`, `formatter/types.ts`, the VS Code grammar and `test/vscode-grammar.test.ts`.
- **Type union:** one interface in `computed-types.ts`, plus `ComputedType`, `isComputed`, a case in `computed-reduction.ts`, one rule in `type-rules.ts`, its implementation in `program-type-rules.ts`, and a reader in `rules/annotations/`.
- **Per-kind tables:** 21 non-test files hold a table or switch over the computed kinds. In `checker/types/`: `type/index.ts`, `type/type-children.ts`, `parts/type-parts.ts`, `identity/type-keys/{structure,spelled}.ts`, `text/type-text.ts`, `conditions/reading/open-bounds.ts`, `traits/conditions/known.ts`, `fitting/fit/{index,paired-parts}.ts`, `properties/value-walk.ts`, `traits/derived/{disposable,sendability}.ts`, `traits/fields/{field-types,struct-keys}.ts`. Elsewhere: `rules/lifetimes/type-facts/relations.ts`, `rules/boundary/json-forms.ts`, `constructs/declarations/noted-checks/narrowed-traits.ts`, `lowering/tables/type-table/index.ts`, `lowering/tables/keys/extern-keys.ts`. `constructs/declarations/expansion/type-matches.ts:237` and `noted-checks/reduction-requirements.ts:370` also switch on them.
- **Substitution:** generic through `mapChildren` once `type-children.ts` lists the children.
- **Editor:** hover goes through `typeText`. `editor/language-service/hover/written-and-named.ts` and `navigation/rename.ts` mention `keyof` only for the syntax node. A prelude-declared name needs nothing beyond its spelling in `alias-uses.ts`.
- **Formatter:** none if prelude-declared.
- **Lowering:** two `unreachableInLowering` rows. Persisted formats and keys: none, because an opaque type never reaches lowering.
- **Docs and tests:**
  - spec §5.5, §5.2, §8.1, §19.1, §21 and the cheat sheet;
  - `docs/reuse/types-and-fitting.md`;
  - the skill (`skills/ista/references/types.md`, then `npm run skill-std`);
  - website `reference/{annotations,field-keys,mapped-types}.md`;
  - conformance under `test/conformance/05-declarations/05-annotations/` and `08-generics-and-traits/01-generics/`;
  - possibly `tsm.json`.

**Size references from git log**
- Most similar: `a781de836e feat(checker): key-set type parameters, prelude Pick and Omit` (2026-12-21), 23 files, +192/−51. Only 5 checker files; it reused `keys` and `difference` and added no kind.
- Its follow-ups over the next three days (`ed4b5c9447`, `946900e970`, `7ea253bdc8`, `ac79fc77c3`, `e2d2f06d89`) bring key-set work to about +580/−160 in `src` and `test`.
- `6163647041 feat(checker): read a struct's annotations in code with annotation<A, S, K>()`: 23 files, +432/−26. The whole field-annotations task was 22 commits, +2635/−1042 in `src` and `test`.

## 4. Alternatives

| # | Alternative | Works today? | Evidence | What is missing |
|---|---|---|---|---|
| A | Type `match` over a field's annotations | No | Types have no annotation read | The new computed type |
| B | Marker in the field's type, keys filtered by a type `match` through a mapped type indexed by its keys | Yes | `b2.ista`, `h5.ista`, `m2.ista` | The marker changes the field's type (`id: Gen<Int>`) |
| C | Associated type on the row struct plus a trait | Yes | `c5.ista` runs `[1,1]`; `c6.ista` refuses `id` with 5013 | The struct says its generated keys twice if it also keeps `@Generated` |
| D | Filter form of `keyof` | No | Not in the grammar | The same computed type as A, spelled as keys |
| E | Key filter on a mapped type | No | `h2.ista`: `error 2001: Expected ']', found 'if'` | §21 future work |
| F | `if` in a struct comprehension, array comprehension or field loop | No | error 2037 in all forms (`c1`–`c3.ista`) | See below |

**B in detail**
```ista
type IfGen<T, K: String> = match T:
  case Gen<_>: K
type GenKeys<R: {}> = { [K in keyof(R)]: IfGen<R[K], K> }[keyof(R)]
struct TableOf<R: {}, G: keyof(R) = GenKeys<R>> { name: String }
fn add<R: {}, G: keyof(R)>(self: TableOf<R, G>, row: Omit<R, G>) -> Int: 1
```
- `TableOf<User>{"users"}.add(struct{id: …})` gives `error 5013: struct has no field 'id'`.
- The default is what makes it work. With a type-level annotation read, the ORM would only change `G`'s default.
- Two direct spellings fail:
  - `Omit<R, GenKeys<R>>` in a generic alias: `error 5134: Isn't within String, so GenKeys<R> doesn't meet String` (`b1.ista`).
  - `{ [F in keyof(R) - GenKeys<R>]: R[F] }`: `error 5419: Only a pattern on a union gives type arguments…` (`b3.ista`, `h4.ista`). The right side of `-` reads as a pattern. This looks like a limitation, not a design choice.

**C in detail**
```ista
trait Row:
  type Generated: String
struct User:
  type Generated = "id"
  …
fn insert<R: Row & {}>(self: TableOf<R>, row: Omit<R, R.Generated>) -> Int
```

**F: compile-time `if` in comprehensions (the human's preferred direction)**
- Spec today:
  - §10.5 array form over fields: "It takes no `if` clause."
  - §10.5 struct comprehension: "there is no `if` clause and no spread, since the literal gives every field itself".
  - The parser reads the `if`, reports it and drops it (`parser/grammar/parts/field-headers.ts` `refuseCondition`, diagnostic 2037: "A field loop visits every field, so its header takes no 'if': test inside its body or value instead (§11.2).").
- Tried in the header, all 2037:
  - `annotation<Generated, User, K>() == none` (`c1.ista`);
  - `K != "id"` (`c2.ista`);
  - a `for` statement and the `for k, v in ...u` form (`c3.ista`).
- Tried in the body, using §11.1 "conditions decided by types":
  - `if K != "id":` is decided per pass; the `id` pass's branch is not checked (`d2.ista`, exit 0).
  - A condition on a type `match`'s literal result, `if flag<User[K]>() == "yes":` with `fn flag<T>() -> IsText<T>`, is decided per pass too (`d4.ista`, exit 0).
  - `if annotation<Generated, User, K>() == none:` is not decided. The branch is still checked for `id`: `error 5001: Expected String, found Int` (`d1.ista`). The call's type is `A?` whatever the field.
- How a struct comprehension is typed today (§10.5 and `constructs/expressions/structs/struct-comprehensions.ts`):
  - It is "the one expected … or the one it names".
  - With neither, it is inferred only when the subject's fields are known. Over a generic `S` (`c4.ista`): `error 5167: A struct comprehension over S, whose fields aren't all known, builds only a type expected of it…`.
  - So over a generic `S` it is never inferred. `checkOpaqueComprehended` checks each pass against `rules.fieldType(expected, pass.key)` and requires the given keys to be exactly the expected type's (`givesKeysOf`).
- A comprehension in type position does not exist. `h1.ista`: `error 2001: Expected ':', found 'for'`. Not found in §21 either. The type-position counterpart is the mapped struct type, and its filter is §21's "Key filters".
- A signature cannot name a filtered comprehension's type today. It can name `Omit<R, G>` or a mapped type over a key set.
- Building the filtered value already works without any `if`: loop over the keys of the filtered type. `h3.ista` runs `[{"email":"e","name":"n"},{"name":"n"}]`:
  `fn strip2<R: {}, G: keyof(R)>(r: R) -> Omit<R, G>: struct{for K in keyof(Omit<R, G>): [K]: r[K]}`

**Size of (a), `if` on the value forms**
- Statement loop and array comprehension: small, about 6–8 files and 150–250 lines. That covers the parser and syntax node, binder flow, one branch in `field-passes.ts`, lowering `flow/field-loops/{index,comprehensions}.ts`, the formatter, spec §10.5/§11.2 and tests. A run-time `Bool` is enough there.
- Struct comprehension: its keys decide its type, so the `if` must be decided at compile time per pass, and `givesKeysOf` must prove the kept keys equal the expected type's. That depends on (b). Without (b) it only works where the fields are known.

**Size of (b), a filtered mapped type — step 1, no code run**
- Add a filter to `MappedType`, reduced in `mapped-fields.ts` once keys are literals. A new state is needed: literal keys with a filter still undecided (`R` open) must stay opaque.
- The smallest form makes the filter a type-level condition (§8.5 machinery, which already has substitution, keys, printing and `Answer`s that say "not yet"), over `F`, `R[F]` or a type-level annotation read. No expression is checked inside a type.
- Estimate on top of the annotation-read type: about 15–20 more files, 400–600 lines in `src`. It needs a mapped-entry grammar change, which the prelude-declared operator avoids.
- If the filter must be spelled as an expression (`annotation<…>() == none`), step 1 already needs an expression inside a type node, a body checked for it, and the §11.1 decided-condition rule run per key at reduction. That is most of step 2's plumbing without the evaluator. For the expression spelling to be decided by types, `annotation`'s result would also have to become the precise `A` or `None` per field.

**Step 2: any expression compile time computes**
- How constants compute today:
  - One walk, `rules/computation/index.ts` `computeConstant`, over the checked body. It handles literals, constructors, lambdas, named functions, other constants and `annotation` calls.
  - A function call goes to the `ConstantEvaluator` seam (`surface/declared/constants/constant-evaluator.ts`), implemented in `lowering/synthesized/side-programs/constant-evaluator.ts`: the closed instance is lowered into a side program of one call, run, and read back as a form.
  - It runs while checking, lazily and once per constant: "Lowered while the program is checked: lowering asks the checker for each body as it reaches it" (§5.1: "the build runs the call while it checks the program").
- The walk computes no operators. `const b = not true`, `const c = 1 + 2` and `const d = "a" == "b"` are all error 5026 (`k3.ista`); `"_x".startsWith("_")` is computed. So `if not K.startsWith("_")` is not a constant today unless wrapped in a function (`k1.ista`: `isPublic("_x")` and `has<Generated, User, "id">()` work).
- Nothing evaluates code while resolving a type. No file under `checker/types/`, `checker/resolution/` or `program-type-rules.ts` reads a constant's value or the evaluator (grep empty). The code states the opposite as a rule, `constants.ts` banner: "A constant's type and its value are entries apart … so checking a body never computes a value". `typeof(c)` reads the declared type only.
- Not found: const generics, or arithmetic on literal types.
- `docs/work/done/computed` and `computed-contexts` (main checkout only) are unrelated: FormBuilder's reactive `computed` module and the hosted-app kit.
- Cycles today:
  - Entry tables with cyclic stand-ins (`foundation/structures/memo/entries/`).
  - Constants: 5027, `'g' is defined through itself` (`k2.ista`, a constant reached through its own call).
  - Annotations: 5961 (`rules/annotations/cycles.ts`).
  - Type rules: "a question reached again while it is answered takes a stand-in".
- Caching:
  - Runs are a checker entry table keyed by the side program's bytes hash ("Memoized by request"), taken over between editor snapshots.
  - Constant type and value are separate entries.
  - Type-rule answers are keyed by spelled type keys.
- Staying unresolved over a generic `R`: the same opaque `MappedType`. It would be reduced per instantiation by computing the filter with `CheckedBody.concrete`, the view field defaults already use, once per key.
- Cost measured: 60 constant calls added about 0.08 s to `check` (`t0.ista` 0.77 s, `t60.ista` 0.85 s).
- What step 2 adds over step 1:
  - An expression node inside a type: syntax, binder scope, formatter, editor features inside it, and a new body owner.
  - Type normalization calling the evaluator, so lowering and body checks run from inside `TypeRules`. This inverts the invariant quoted above.
  - A new cycle diagnostic for a filter whose reach names the type being built.
  - Type identity for an unreduced filter by its site, not its structure.
  - Failures (panic, fuel, refused capability) reported per instantiation.
  - Programs with no runner (`package.ista`, data modules) cannot resolve such types.
  - Operators added to the walk.
  - Reading annotation values (not just presence) from a type forces `ofField`'s full check during layout.
- Estimate: 40–60 files, 1,500–2,500 lines in `src`, a multi-phase task like field-annotations (+2635/−1042). Step 1 as a type-level condition is 400–600 lines.
- Main risks: re-entrancy and incremental dependency tracking, and types whose meaning depends on a run.

## 5. `Schema.of<[Customer, Product]>()`

Not expressible over a tuple or a pack today.

- **Pack** (`f1.ista`): `[for T in Ts: tableOf<T>()]` gives `error 4013: Expected a camelCase value or field name, found 'T'`, `error 5011: 'Ts' is not a value`, `error 5019: 'T' is not a type`. §8.1: "Inside its function a pack is opaque … nothing names them."
- **`keyof` over a tuple parameter** (`f2.ista`): crashes the compiler (section 7).
- **Tuple recursion by type `match`** (`f4.ista`): `case (infer _H, ...infer R)` gives `error 2001: Expected a type, found '...'`. §4.6: `...infer` "stands only as `Fn`'s parameters or a function type's rest".
- Proposal 12 (`docs/proposals/12-variadic-tuples.md`, active draft; `docs/work/variadic-tuples/*` are `status: draft`) would add field loops and `keyof` over tuples.

Working today with a struct of types (`f3.ista`, prints `[{"name":"Customer"},{"name":"Product"}]`):
```ista
fn schemaOf<S: {}>() -> Array<Table>:
  [for K in keyof(S): tableOf<S[K]>()]
live async fn main() -> Array<Table>: schemaOf<{ customers: Customer, products: Product }>()
```
A pack with a rest of values also checks (`f5.ista`: `fn of<...Ts>(...tables: Ts)`), but its elements can't be looped.

## 6. Estimate for the smallest sound design

**Design:** a prelude-declared computed type for annotated keys, say `AnnotatedKeys<A, S>`, used as `struct TableOf<R: {}, G: keyof(R) = AnnotatedKeys<Generated, R>>`.
- It is opaque and within `keyof(S)` while `S` is open.
- Once `S` is known it is the union of the names of fields carrying an annotation of type `A`.
- A general `AnnotationOf<A, S, K>` giving `A` or `None` is the same size. It is more reusable: it makes `annotation<…>() != none` decidable by types and feeds a type `match`. But filtering then needs the indexed-mapped idiom from B.

**Size:** about 30–35 files.
- `src`: 350–500 lines. One kind, one rule, one annotation reader, about 21 one-row table edits, one written-name resolution, the prelude and the well-known table.
- Conformance tests: 100–150 lines.
- Docs: spec, reuse index, skill and website pages.
- Expect follow-up fixes of similar size, as key sets had.

**Risks**
- **Matching rule.** The value-level read matches the full type by identity. Head-only matching (`annotationTypeHead`) avoids body checks but disagrees for a generic `A` (`Tag<Int>` vs `Tag<String>`). Full matching needs each annotation's body checked during type reduction.
- **Cycles.** A field whose type or annotation value names `AnnotatedKeys<_, Self>` re-enters the struct's own annotations. The stand-in machinery exists (5961), but this is a new path. `keyof(U)` inside `U` itself is fine today (`m1.ista`).
- **Misplaced annotations.** `Annotations.of` drops an annotation with a placement problem. The type-level read must drop the same ones or the two reads disagree.
- **Shape-bound `S`.** Named shape entries say nothing about annotations, so the operator is wholly opaque there. A generic body cannot name any annotated key.
- **Spec position.** The spec moves from "annotations play no part" to one sanctioned type-level read. The annotated-struct fitting rule already makes annotations type-relevant.

**Not determined**
- Whether the full-type match is reachable from `TypeRules` without new cycles in practice; I read the code and did not prototype.
- Whether incremental checking logs reads made through `annotationTypeHead` (it reads `item.annotations` syntax directly).
- The exact cause of 5419 in a mapped key's difference.
- No part of `npm test` or `verify` was run.

## 7. Bugs, duplication and double standards found

- **Compiler crash.** `g2.ista`:
  ```ista
  fn id<X>() -> Int: 1
  fn f<T>() -> Array<Int>:
    [for K in keyof(T): id<T[K]>()]
  ```
  gives `TypeError: Cannot read properties of undefined (reading 'worded')` at `body-checker/index.js:267`, reached through `reportWritten` → `keysWritten`. Cause, from reading the source: `BodyChecker.resolveType` passes `this` to `resolvedWritten` (`wiring/body/body-checker/index.ts:372`), which destructures `report` (`wiring/body/written-types.ts:29`) and hands it unbound into `resolveInPass`. So any diagnostic reported while resolving a written type inside a key-loop pass crashes.
- **Doc contradiction.** The prelude comments on `Pick` and `Omit` (`prelude.ista:990-995`) say "Fields keep their defaults and annotations." Spec §5.2 says the mapped fields "take no defaults or annotations from `S`", and `a1.ista` shows `annotation<Column, Omit<User,"id">, "email">()` is `null`. Commit `a21d54b0d9 docs(stdlib): Pick and Omit each say what they give` touched these comments.
- **Three ways to read a field's annotations:** raw syntax presence (`layout/index.ts:315`), struct head (`annotationTypeHead`, `carries`), full value (`ofField`). A type-level read would be a fourth unless it reuses one. The syntax-presence check also counts annotations that `Annotations.of` would drop as misplaced.
- **Operators vs calls at compile time.** `"_x".startsWith("_")` is a constant but `not true`, `1 + 2` and `"a" == "b"` are not (5026), although operators are functions (§10.2 `op_` names).
- **`keyof(R) - Alias<R>`** in a mapped key is read as a pattern with type arguments (5419), while `keyof(S) - K` for a parameter works.
- **Task folder not archived.** `docs/work/type-conditions/` is done but still beside live tasks. `docs/work/done/` does not exist in this worktree though the branch log says `archive to docs/work/done/loc-reduction`; it exists in the main checkout.

## 8. Addition: a declared "type-level" function property instead of dynamic cycle detection

The rule sized here: a function marked type-level may be called from a type's condition; its signature and everything it reaches mention no condition-built type; it calls only other marked functions; unmarked code calls marked functions freely.

### Is there a comparable declared-and-checked property today?

Yes, marks (§9.1), but they point the other way, and nothing sits below "simple".

| Property | Declared | Checked at the declaration | Propagated through calls |
|---|---|---|---|
| mark: unmarked / `live` / `ista` / `M fn` | on the head, "written, never implied" (§9.1) | the data rule: `rules/kinds/data-kinds.ts` walks the checked body ("code handles only data its mark allows"), `signature-kinds.ts` the signature | the mark is a type, `Fn<Args, Result, Mark, Send>`'s `Mark` within `Persistence`, so "a callee's mark is within its caller's" is ordinary fitting and inference (`resolution/applying/call-marks.ts`); implicit calls count (operators, `iterate`, `dispose`) |
| `async` | head word | sugar for a result of `Future<R, K>` (§6.4) | through the mark |
| `sendable` / `inert` | on a function *type* only, never on a declaration | derived from a closure's captures (§6.4: "every capture's type is sendable") | `Send` parameter of `Fn`, by inclusion |
| pure | not found as a word; "Purity by binding, not by marking" (orm-foundations design §2): a constant's call runs with clock, random and log bound to refusing natives | | |
| std-only claims (`@HoldsAlive`, `@Takes`, `@Sends`) | annotations | placement only (`rules/annotations/placements.ts`), trusted, not checked against the body | read by lifetimes |

- Unmarked is already the bottom of the mark lattice: "unmarked code [calls] nothing marked", and live or ista code calls unmarked freely. The proposed property has the same shape one level lower (marked-type-level ⊂ simple ⊂ live/ista), so it is the mark rule's pattern, but it cannot be a mark: `Never` has no subset.
- So it needs a carrier of its own. Two candidates:
  - **An annotation**, like `@Warn`/`@BlocksRelease`: no parser, formatter or function-type change. `Annotations.carries` already reads a known annotation by struct head without computing values, which is what a check run from type resolution needs.
  - **A head word**: parser, syntax, formatter, VS Code grammar, completion words; several times the size for no extra soundness.
- **Host module.** A new unit under `checker/rules/` beside `rules/kinds/` (same input: a checked body's `resolved` calls and recorded types; same walk shape as `data-kinds.ts`), composed by `program-checker.ts`; placement row in `rules/annotations/placements.ts`; the well-known name in `foundation/language/well-known/index.ts`. The "mentions no condition-built type" half is a walk with `partsOfKind`/`holdsPart` (`types/type/type-children.ts`) over the signature and every type the body records.

### What the rule must cover to be sound (from how marks do it)

- **Explicit calls**: the resolved callee is marked. Straightforward.
- **Implicit calls**: operator functions (`op_add` etc.), `iterate` and the cursor of a `for`, `toString` in templates, `dispose` on release, field defaults run by a constructor, conversions. The data rule already enumerates these sites.
- **Witnesses of a generic callee**: "A generic callee calls its conditions' witnesses for its caller" (§9.1). A marked generic function called at `T = X` runs `X`'s witnesses, which must be marked too, judged per instantiation, or marked functions take no trait conditions.
- **Function values**: a marked function calling a parameter of function type, or a lambda passed to `some`/`map`/`filter`, has an unknown callee. Marks solve this by living in the function type (`M fn some<T, M: Persistence>(self: Array<T>, test: Fn<(T,), Bool, M>)`). The type-level property is not in `Fn`, so either marked code calls no function value (no `xs.some { … }`), or `Fn` gets a fifth parameter, which touches every function type in the checker. The first is the small design.
- **`any` dispatch**: callee unknown; refuse in marked code.
- **Reads of constants**: a top-level `const` may itself be computed by an unmarked call; reading its value from marked code is safe for cycles only if constants' *types* never need a condition-built type resolved by a marked function reading that constant. Simplest: marked code reads no constant computed by a call.
- **Annotation reads**: `annotation<A, S, K>()` values are call-free today (§5.5: "An annotation calls no function"), so reading them is cycle-free as far as functions go; the remaining cycle is an annotation on a field whose own type is condition-built from that struct's annotations, which the "no condition-built type in anything reached" half must also cover for the struct `S` given as a type argument. That is per instantiation, not per declaration: the function is generic over `S`. This is the one place the rule does not make cycles impossible by construction at the declaration; it needs either a per-use check or the existing stand-in (5961).

### How much of the std would a condition need, and is it native or `.ista`?

- **`==`, `!=`**: built in, no function ("Equality is built in … no declaration changes what they decide", §10.2). Already implemented over compile-time forms: `formSemantics` (`surface/declared/constants/constant-form.ts`), used for map-key dedup.
- **`and`, `or`, `not`** on `Bool`: built in, not overloadable (§10.2: "they short-circuit").
- **`is`, `??`, `?.`, `if`/`match` expressions**: built in.
- **Annotation reads**: the compiler's own answer (`annotationForm`), no code.
- **String methods** (`src/stdlib/strings/strings.ista`): 16 `extern fn`, 26 `.ista`. `startsWith`, `endsWith`, `includes`, `contains` are `.ista` over natives (`_between`, `utf16Length`, `==`); `length`, `toLowerCase`, `op_index` are extern natives.
- **Arithmetic and comparisons on `Int`/`Float`**: extern natives in `src/stdlib/math/math.ista` (`extern fn op_add(left: Int, right: Int)`).
- **Array helpers**: `contains`/`includes` are `.ista`; `some`, `map`, `filter` take function values (see above).

So a plausible condition (`not K.startsWith("_")`, `K in ["id", "createdAt"]`, `annotation<Column, S, K>()?.name != none`) needs a few dozen std functions marked, about half of them natives. Marking the std's string and math functions is mechanical but wide (every marked `.ista` function's callees must be marked, transitively), and natives must be trusted by their annotation as `@HoldsAlive` is.

### Could marked functions be evaluated by a cheaper path than a side program per call?

- **No interpreter and no constant folder exists.** `lowering/tables/folding/` is instance sharing ("each class of instances whose code differs only in what a dictionary holds … becomes one shared entry"), not constant folding. `codegen/emit.ts` is "the only backend"; nothing runs Definition IR except generated JavaScript. Grep for an IR interpreter found none.
- **What exists that is cheaper:**
  - The constant walk (`rules/computation/`), a tree walk over checked expressions producing `ConstantForm`s. Today it computes literals, constructors, constants, lambdas, `annotation` calls and method calls through the evaluator, and refuses `not`, `+`, `==` (error 5026, `k3.ista`). Teaching it the built-ins a condition needs (`==` through `formSemantics`, `and`/`or`/`not`, `if`, `is`, `??`, `?.`) is one module and needs no IR and no run. With those, conditions built only from built-ins and annotation reads never start a side program. That is exactly step 1's reach, by a different route.
  - A side program takes several starts: `SideProgram { definition, keys }` and `lowerSideProgram`'s `calls: [...]` are lists, so one program can answer a condition for every key of one struct in one compile and one run, instead of one per key.
- **What a side program costs** (`docs/work/orm/research/constants-profile.md`, measured at `029b459876`): "A constant calling `fn f(n: Int) -> Int: n + 1` costs under 1 ms", but "what is paid for is the functions it reaches": `tableOf<T>()` is 96 ms and 170 functions; "Of the 11.3 s constants take, running them is 5%; the rest is compiling." My own measure agrees for trivial calls: 60 `isPublic("k…")` constants added 0.08 s.
- So for marked functions that reach a handful of string natives, a side program per struct (batched over keys) is about a millisecond and no new evaluator is justified. A tree-walking interpreter over checked bodies of marked `.ista` functions would be a second execution engine beside codegen (natives would need a second binding too), which the "one representation, one way" principles argue against; not recommended.

### Size and risks of step 2 under this rule

- **Removed** relative to dynamic detection: the new cycle diagnostic for a condition reaching the type being built, most of the re-entrancy risk (marked code's types are all resolvable before any condition runs), and "types whose meaning depends on arbitrary reachable code" becomes "on marked code only".
- **Added**: the annotation and its rule (new `rules/` unit, about 250–400 lines with implicit calls and witnesses; `rules/kinds/` is 695 lines for the comparable rule), marking the std (strings, math, array basics: a few dozen declarations, plus trust for natives), spec §9 or §5.5 text for the property, conformance tests for each refusal.
- **Unchanged**: the expression node inside a type (syntax, binder, formatter, editor, body owner), reduction per instantiation and key, failures reported per instantiation, the evaluator being called from type normalization, programs without a runner.
- **Estimate**: step 2 stays about 40–55 files; `src` about 1,400–2,200 lines. The rule trades roughly 300–500 lines of cycle handling and its risk for roughly 400–600 lines of rule and std marking, so the size is about the same and the risk is lower and moved to compile-time-checkable places.
- **Risks that remain**
  - Function values: without a property in `Fn`, marked code cannot use `some`/`map`/`filter` with lambdas; users will hit this first.
  - Witness calls of generic marked functions are judged per instantiation, so a marked generic function can be refused at a use, not at its declaration.
  - The per-`S` annotation cycle above is not excluded by a declaration-level rule.
  - Colouring: a helper someone wants in a condition must be marked along with all it calls; the std's reach decides how usable this is.
  - Not determined: how many std functions the transitive closure of `startsWith`/`includes`/`toLowerCase` actually reaches; whether the lowering `checkedClean` protocol is still needed for marked code (probably yes, for mistakes).
