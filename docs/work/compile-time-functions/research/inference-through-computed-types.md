---
description: where today's type-argument inference, generic-body checking, expected-type flow and fitting go through computed types (keyof, key sets, S[K], mapped types, Pick/Omit, type match, associated types), by code path and by experiment, what std, examples and the site rely on, and what a type computed by a compile-time function would have to declare to keep each; read before deciding which type operators a function-computed type may replace
status: active
applies_to: src/compiler/checker/types/inference, src/compiler/checker/types/type/computed, src/compiler/checker/types/traits/conditions, src/compiler/checker/types/conditions/reading, examples/orm/library, examples/FormBuilder
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [research, orm, inference, computed-types, generics]
---

# Inference through computed types

Measured at `017343408b` with `node dist/cli/main.js check`. Each experiment names its scratch file
(`/private/tmp/claude-501/s/406181031551/scratchpad/infer/<name>.ista`, not kept), the code that
matters, and the result. Paths below are under `src/compiler/checker/` unless they start elsewhere.

## Findings in short

1. **Inference never solves the input of a computed type from its output.** Every computed kind
   (`keyof`, `S[K]`, mapped, `Pick`/`Omit`, type `match`, `S.Name`) that holds a variable still
   being found answers "not yet" and bounds nothing. A function run forwards loses nothing here.
2. **What inference does with them is forward only:** it waits until other arguments settle the
   inputs, reduces, then fits the argument (and bounds one more level of variables). A black box
   reduces the same way once its inputs are known.
3. **The power that would be lost is in generic bodies and in identity:** the checker knows an
   opaque mapped type key by key (its fields, their types, its shape), knows `S[K]` by the shape's
   entry, a type `match` by the union of its cases, an associated type by its trait's condition,
   and reduces partly known ones (`Pick<R, "id">` is `{ id: R["id"] }` before `R` is known).
4. **Uses:** of 69 generic signatures using these operators in std, examples and the site, none
   needs input from output, 10 need nothing of the computed type in the body, 35 need only that it
   equals itself, 12 need a declared bound, 12 need the key-by-key structure of a mapped type (all
   in FormBuilder and the site's reference pages; none in the ORM).
5. **A library can already declare a backward direction** with a default: `fn f<P: {}, S: {} =
   Required<P>>(p: P) -> S` computes `S` forwards from the argument's type (experiment h1).

## 1. How type-argument inference works

### Entry points

| Step | Where |
| --- | --- |
| A candidate's arguments matched, typed ones first, then packs, then placeholders, then slots awaiting a member union | `resolution/choosing/binding/applicability.ts` `judgedArguments`, `judgedArgument`, `matchArgumentType` |
| One inference per call or literal, in the parameters' names | `types/inference/infer.ts` `Inference` (`match`, `matchArgument`, `matchExactly`, `matchReceiver`, `expect`) |
| The system of variables | `types/inference/system/index.ts` `ConstraintSystem` |
| A given type related to a declared one holding variables | `types/inference/system/relating/relate.ts` `relatedAsIs`, `relatedByParts`; equality `relating/equal.ts` `equalTypes`; meets and differences `relating/through-parts.ts` |
| Bounds per variable, with rollback | `types/inference/system/bounding/bounds/index.ts` `BoundStore` |
| Bounds from the parameters' conditions | `types/inference/settling/condition-bounds.ts` (`callConditionsOf`, `matchedAgainst`) |
| Settling, rules 1 to 6 | `types/inference/settling/settle.ts`, order in `settle-order.ts`, fallback `bound-fallback.ts`, finish `types/inference/complete.ts` |
| One system per outermost expression; placeholders and computed results | `wiring/body/scopes/constraint-scope/index.ts`, `placeholders.ts`, `wiring/body/scopes/settle-now.ts` |
| Arguments that only waited, judged once instantiated | `resolution/choosing/ranking/tie-breaking.ts` `unsettledMisfit` |

### What a constraint is

A variable has lower bounds (types it is given), upper bounds (types it gives, as a function type's
parameter), and equalities (invariant positions, `&`, packs, a receiver). A bound comes from an
argument, from a condition (`within U` is an upper bound, `exactly` an equality, a shape entry
naming another parameter bounds that one by the field's type), or from the expected type, which
only advises. Two variables related hand each other their bounds. Settling takes the first of: an
equality, the expected type's choice inside the result, the join of the lower bounds, an upper
bound, the default.

### How a variable is solved from an argument

`relatedAsIs(expected, found)` in order: a side that is a variable is bounded (`boundVariables`); a
meet or a difference over a variable relates through its parts (`T & Int`, `T - None` bound `T` as
`T` alone would, `through-parts.ts`); a union holding variables gives its members what the other
members don't take; any other type is related **part by part by variance** (`fitsByParts`): a
nominal type's arguments, an anonymous struct's fields, a tuple's items, a function type's
parameters, result, mark and sendability. That structural descent is the only "backward" reasoning
inference has.

### What a computed type does during it

- `types/type/computed/computed-types.ts`: the five computed kinds, `associated`, `field`, `keys`,
  `mapped`, `match`, plus a `difference` over keys. `isComputed`, `isOpaque`, `formDecidedBy`.
- `wiring/program/program-type-rules.ts` `computedReductions`, `unsolved`: a computed type whose
  inputs await an instantiation and hold a call's variable is **not reduced**; it is built opaque.
- `types/parts/knowing.ts` `reducesOnceKnown`: computed, or a meet or difference over a type not
  known.
- `relate.ts` `relatedByParts`: `waitsOnFinding(expected) || waitsOnFinding(found)` gives
  `pendingAnswer`. Nothing is bound. `equal.ts` does the same (`waits`).
- `relate.ts` `givesNothing`: a type written as an associated type (`Field<T>.Data`) is never
  looked through, even where it would unfold.
- The pending answer counts as fitting for now (`notes.ts` `held`, `Inference.waits`); the argument
  is marked `waiting` and judged once the call is instantiated (`unsettledMisfit`).
- Over the enclosing body's own (rigid) parameters a computed type "is what it is now":
  `sameNormalForm` only, or the bound of an open type given (`openTypeBoundOf`, Rule 3).
- A call whose **result** is computed has what decides it fixed as the call joins its scope
  (`constraint-scope/index.ts` banner), since nothing downstream can tell those variables through
  the computed type.
- A placeholder (struct literal, lambda) expected at a computed type is checked once what decides
  the type's form is settled: for a mapped type its keys only (`formDecidedBy`), for the others the
  whole type.

## 2. Experiments

### 2a. Solving the input from the output

a1.ista, a2.ista, a3.ista. `struct User { id: Int, name: String, age: Int }`.

| Signature | Call | Result |
| --- | --- | --- |
| `fn f1<S: {}>(x: Omit<S, "id">)` | `f1(struct{name: "a", age: 3})` | 5100 Can't infer 'S' |
| `fn f2<S: {}>(x: { [K in keyof(S)]: S[K]? })` | struct literal of all fields | 5100 |
| `fn f4<S: {}>(x: { [K in keyof(S)]: S[K] })` (identity map) | `f4(u)` | 5100 |
| `fn f5<S: {}>(x: { [K in keyof(S)]: Array<S[K]> })` | `f5(struct{id: [1]})` | 5100 |
| `fn h5<T, S: {}>(x: { id: T, [K in keyof(S)]: S[K] })` | literal | 5100 for `S`; `T` not found either |
| `fn g1<T>(x: Unwrap<T>)`, `Unwrap` a `match` with `case Box<infer V>: V; case _: T` | `g1(1)` | 5100 |
| `fn g3<S: {}>(k: keyof(S))` | `g3("id")` | 5100 |
| `fn g5<S: { id: Int }>(v: S["id"])` | `g5(1)` | 5100 |
| `fn k7<T>(d: Field<T>.Data)` | `k7(1)` | 5100 |
| `fn h4<K: keyof(User)>(x: Pick<User, K>)` (struct known, keys not) | `h4(struct{id: 1, name: "n"})` | 5100 Can't infer 'K' |
| `fn vals<R: {}, K: keyof(R)>(r: R, patch: Pick<R, K>)` | `vals(u, struct{name: "z"})` | 5100 Can't infer 'K' |
| `fn k8<T>() -> Unwrap<T>`, `fn k9<S: {}>() -> Omit<S, "id">` | expected type given | 5100: the expected type doesn't go through either |
| `fn q4<S: {}, P: Partial<S>>(p: P)` (as a condition) | literal | 5100 Can't infer 'S' |

No form is solved backwards, not even the identity map or a struct known with only its keys open.

What is solved from an argument is structural (a3.ista, g1.ista), all checked:

| Signature | Call | Gives |
| --- | --- | --- |
| `fn h1<S: {}>(x: Tagged<S>)`, `struct Tagged<S: {}> { tag: String, ...S }` | `h1(Tagged{tag: "t", a: 1, b: "s"})` | `S = { a: Int, b: String }` (the literal's own constructor inference, then a nominal argument) |
| `fn h2<T>(x: { [K in "a" \| "b"]: T })` (keys known, so it is an anonymous struct already) | `h2(struct{a: 1, b: 2})` | `T = Int` |
| `fn h3<A, B>(p: Pair<A, B>)`, `type Pair<A, B> = { first: A, second: B }` | literal | `A = Int` |
| `fn h6<V, S: { value: V }>(s: S)`, `fn q2<V, S: { value: Array<V> }>`, `fn q1<V, T: Array<V>>(x: T)` | | `V` from the settled subject, through the condition |
| `fn h7<T>(x: T - None)`, `fn h8<T>(x: T?)` | `1` | `T = Int` |
| `fn h9<...A, R>(f: fn(...A) -> R)`, `fn q5<...A, R>(f: fn(...A) -> R, ...args: A)`, `fn q6<...A>(...args: A)` | `add`, `(1, "s")` | packs from a function's parameters or the rest's arguments; `q5(add, 1, "s")` is 5086 |
| `fn h10<...A, R, M in Persistence>(f: Fn<A, R, M>)` | `h10(add)` | 5100 for `M`: an unmarked function's mark is `Never`, which gives a member parameter nothing |

Staged, forward (a4.ista, f1.ista, f2.ista, f3.ista, d1.ista): a variable settled by another
argument reduces the computed parameter, which is then fitted, and bounds one more variable.

| Signature | Call | Result |
| --- | --- | --- |
| `fn k1<T>(tag: T, x: Unwrap<T>)` | `k1(Box{v: 1}, "no")` | 5001 Expected Unwrap<Box<Int>>, found String |
| `fn k3<S: {}>(s: S, rest: Omit<S, "id">)` | `k3(u, struct{name: "x"})` | 5014 Omit<User, "id"> needs a value for 'age' |
| `fn k4<T>(f: Field<T>, d: Field<T>.Data)` | `k4(Field{value: 1}, none)` | checks |
| `fn s1<S: {}, T>(s: S, x: { [K in keyof(S)]: T }) -> T`, and with the parameters swapped | | `T = Int`, either order, literal or typed argument |
| `fn s4<T, U>(y: Wrap<T, U>, t: T) -> U`, `Wrap` a `match` giving `Array<U>` for `Int` | `s4(xs, 1)`, `xs: Array<Bool>` | `U = Bool` |
| `fn s7<A, B, C>(a: A, b: W<A, B>, c: W<B, C>) -> C` (two stages) | | 5100 Can't infer 'B', in either argument order |
| `fn k5<T>(x: T) -> Unwrap<T>`, `fn k6<S: {}>(s: S) -> { [K in keyof(S)]: Array<S[K]> }` | | result reduced: `{ age: Array<Int>, id: Array<Int>, name: Array<String> }` |
| `fn call<F>(f: F, args: ArgsOf<F>) -> ResultOf<F>` (`case fn(...infer A) -> infer R`) | `call(add, (1, "x"))` | 5001 Expected ArgsOf<…>, found (Int, String) |
| `text(scopeOf(Leaf{n: 1}))`, `scopeOf<N>(n: N) -> Partial<N>` | | the computed result is settled before `text` takes it |

So staging goes one level deep. Why exactly one, and where the second match of a waiting argument
bounds the next variable, was not pinned down (section 5).

### 2b. Solving K from a literal

b1.ista.

| Signature | Call | Result |
| --- | --- | --- |
| `fn get<S: {}, K in keyof(S)>(s: S, key: K) -> S[K]` | `get(u, "name")` | `String`; `get(u, "nope")` is 5002 No 'get' takes (User, String) |
| same with `key` first | `get2("id", u)` | `Int` (the slot waits for the union, `awaited-unions.ts`) |
| `fn pick<R: {}, K: keyof(R)>(r: R, ...keys: Array<K>) -> Pick<R, K>` | `pick(u, "id", "name")` | `Pick<User, "id" \| "name">` |
| `fn pickArr<…>(r: R, keys: Array<K>)` | `pickArr(u, ["id", "age"])` | `Pick<User, "id" \| "age">` |
| `fn omit<…>(r: R, ...keys: Array<K>) -> Omit<R, K>` | `omit(u, "id")` | `Omit<User, "id">` |
| `fn col<S: {}, K in keyof(S)>(key: K) -> S[K]` | `col("age")` | 5131 'K' stands for one member of keyof(S), keys this call doesn't know yet; `col<User, "age">("age")` is `Int` |
| `fn sel<R: {}, K: keyof(R)>(...keys: Array<K>) -> Pick<R, K>` | `const g: { id: Int } = sel("id")` | 5100 Can't infer 'R' |
| `fn none0<R: {}, K: keyof(R)>(r: R) -> Omit<R, K>` | `none0(u)` | 5134 K doesn't meet keyof(User): `K` has no bound but its own |

`K` is never solved through `keyof`: it stands bare (`key: K`, `Array<K>`), takes the literals it
is given (rule 3, kept as literals because its bound is a set of literals, `open-bounds.ts`
`literalSetOf`; the items settle after it, `settle-order.ts` `givesLiteralsTo`), and `keyof(S)` is
only reduced forwards once `S` is settled, to check the keys.

### 2c. A generic body against an unreduced computed type

c1.ista, c2.ista, d1.ista (second half). `shape Row { id: Int, [_]: Stringable }`, `shape Strs {
[_]: Stringable }`, `shape Rowish { id: Int, name: String }`.

| Body | Result |
| --- | --- |
| `fn c3<R: Row>(x: Omit<R, "name">) -> Int: x.id` | checks: the field a shape names is read |
| `fn c2<R: Row, G: keyof(R)>(x: Omit<R, G>) -> Int: x.id` | 5013 Omit<R, G> has no field 'id' (`G` may hold it) |
| `fn c4<R: Row>(x: Omit<R, "id">) -> Int: x.id` | 5013 |
| `fn c10<R: Row>(x: Pick<R, "id">) -> Int: x.id`, `-> { id: Int }: x` | check: keys known, so it is `{ id: R["id"] }`, whose field is within `Int` |
| `fn c12<R: Row>(x: { [K in keyof(R)]: R[K]? }) -> Int?: x.id`; `Array<R[K]>` then `x.id.length()` | check |
| `for key, value in ...x` over `Omit<R, G>`, `R: Strs`, `takesStr(value)`, `const s: String = key` | checks: each field meets the `[_]` entry |
| the same under `R: Row` | 5101 R["id" - G \| keyof(R) - ("id" \| G)] doesn't satisfy Stringable (`id: Int` and `[_]: Stringable` have nothing in common the checker reads) |
| `takesShape(x)` for `fn takesShape<S: {}>`, `x: Omit<R, G>` | checks: it is a struct |
| `takesStrs(x)`, `S: Strs`, for `Omit<R, G>` and `Pick<R, G>` under `R: Strs` | checks: the shape is known field by field |
| the same for `{ [K in keyof(R)]: R[K]? }` | 5134 other fields aren't known to be Stringable |
| `takesRow(x)` for `Omit<R, G>` under `R: Row` | 5134 has no field 'id' |
| `-> R: x` for `x: Omit<R, G>`, for `x: { [K in keyof(R)]: R[K] }`, and the reverse | 5001: a mapped type is never `R` |
| `takesEmpty(x)` for `fn takesEmpty(x: {})` | 5001 Expected {  } |
| `const struct{id, ...rest} = r; rest` as an `Omit<R, "id">` | checks: a rest is that mapped type |
| `fn c18<R: Row, K in keyof(R)>(r: R, k: K) -> R[K]: r[k]` | checks |
| `takesStr(r[k])` under `R: Strs` / under `R: Row` | checks / 5101 R[K] doesn't satisfy Stringable |
| `struct{ for k, v in ...r: [k]: [v] }` as `{ [K in keyof(R)]: Array<R[K]> }`; `[k]: v` as `Partial<R>` | check: built key by key |
| `struct{...r}` as `Partial<R>` | 5001 Expected Partial<R>, found R |
| `-> Pick<R, "id">: struct{id: r.id}` | checks |
| `-> Pick<R, "id">: struct{id: 1}` under `id: Int` / under `id: exactly Int` | 5840 Expected R["id"], found Int / checks |
| `fn m2<T>(x: Small<T>) -> Int: x`, both cases giving `Int` | checks: within the union of the cases |
| `fn m3<T>(x: Unwrap<T>) -> Int: x`, a case giving an unbounded `infer` | 5001 |
| `fn m4<T>(x: Unwrap<Array<T>>) -> T: x` | checks: the first case matches whatever `T` is, so it reduces in the body |
| `fn m5<T>(x: T) -> Small<T>: 1` | 5001: a body can't make a value of an unreduced `match` |
| `takesPartial(p)` for `fn takesPartial<S: {}>(x: Partial<S>)`, `p: Partial<R>` | 5100 Can't infer 'S'; `takesPartial<R>(p)` checks |
| `takesBox(b)` for `fn takesBox<T>(b: Box<T>)`, `b: Box<Partial<R>>` or `Box<Omit<R, "id">>` | checks: the opaque type is given whole |

What the checker knows of an opaque computed type, from the code:

| Kind | Known as | Where |
| --- | --- | --- |
| `keyof(S)`, `keyof(S) - "x"` | a key (`isKey`), within `String` less the names taken out; holds the literals the shape names | `conditions/reading/open-bounds.ts`; `wiring/program/program-type-rules.ts` `knownCasesOf` |
| `K: keyof(S)`, `K in keyof(S)` | a set of literals, some or one of them (`literalSetOf`, `keysStoodFor`, `unionStoodFor`) | `open-bounds.ts` |
| `S[K]` | what `S`'s shape asks of the field: the named entry, `[_]` for the others, what the candidates have in common for a key not known | `traits/conditions/known.ts` `fieldConditionOf`, `entryAt`, `common-conditions.ts` |
| mapped | the shape of its fields: named entries, then the value type with each key substituted, an exact type where the value is known and the value's own condition where it is opaque | `known.ts` `knownByKind.mapped`, `traits/fields/mapped-fields.ts` |
| type `match` | within the union of its cases' types, each `infer` at its bound; nothing where a case recurses or an `infer` is unbounded | `types/written/matches/type-match.ts` `caseBoundsOf`, read by `knownCasesOf` |
| `S.Name` | the condition of each trait requirement declaring `Name` (`type Seen: Inert & Encodable`) | `known.ts` `associatedCondition` |
| a struct spreading an open type | its row | `known.ts` `nominal` |
| meet, difference over one | what each part guarantees, narrowed | `type/value-guarantees.ts`, `narrowed-conditions.ts` |

### 2d. Expected-type flow into a literal

d1.ista. `struct Table<R: {}, G: keyof(R) = Never> { name: String }`, `users: Table<User, "id">`.

Once reduced (the inputs come from another argument):

| Call | Result |
| --- | --- |
| `insert(users, struct{name: "a", age: none})`, `fn insert<R: {}, G: keyof(R)>(into: Table<R, G>, row: Omit<R, G>)` | checks |
| `insert(users, struct{name: "a"})` | 5014 Omit<User, "id"> needs a value for 'age' |
| `insert(users, struct{name: "a", age: 1, id: 2})` | 5013 struct has no field 'id' |
| `insert(users, struct{name: 5, age: 1})` | 5001 Expected String, found Int, at the item |
| `patch(plain, struct{id: none, name: "z", age: none})` for `Partial<R>`; `cols` for `Arrays<R>` (`[]`, `[none]` items typed) | check |
| `each(plain, fn p: p.name)` for `f: fn(Partial<R>) -> U` | `U = String?`: the lambda's parameter is the reduced type |
| `mapEl([1, 2], fn x: x + 1)` for `f: fn(ElemOf<T>) -> U` | `U = Int` |
| `build(plain, fn(): struct{name: "a", age: 3})` for `f: fn() -> Omit<R, "id">` | checks |
| `many(users, [struct{…}, struct{…}])`, `many(users, [for n in ["a", "b"]: struct{name: n, age: none}])` for `Array<Omit<R, G>>` | check |

While opaque (in a generic body): a literal is checked field by field against the mapped type's
known shape (2c: `struct{id: r.id}`, the `for k, v in ...r: [k]: …` forms), a lambda's parameter is
the opaque type with its known fields (`each(t, fn p: p.id ?? 0)` under `R: Rowish` checks), and a
whole-struct spread is refused.

### 2e. Fitting two unreduced computed types

e1.ista, under `R: Rowish`.

| From → to | Result |
| --- | --- |
| `Omit<R, G>` → `Omit<R, G>`; inside `Box<…>` too | fits |
| `Partial<R>` → `Renamed<R>` (same body, another binder name and alias) | fits: equal up to the parameter's name |
| `Un<T>` → `Un<T>`; `N.Scope` → `N.Scope`; `R[K]` → `R[K]` | fit |
| `Un<T>` → `Un2<T>` (same cases, another alias) | 5001 |
| `Omit<R, "id">` → `Pick<R, "name">`, → `{ name: String }`, → `Omit<R, "id" \| "name">` | 5001 |
| `Pick<R, "id" \| "name">` → `Pick<R, "id">` | 5882 has more fields |
| `Omit<R, G>` → `R` | 5001 |
| `Same<R>` → `Partial<R>`; `Array<Same<R>>` → `Array<Partial<R>>` | 5001: no fieldwise conversion while opaque |
| `Pick<R, J>` → `Pick<R, K>` for `J: K` | 5001 |
| `Un<U>` → `Un<T>` for `U: T` | 5001 |
| `Array<Omit<R, G>>` → `Array<{}>` | 5001 |
| `R["id"]` → `Int` | fits, through the entry's bound |
| `Int` → `R["id"]` | 5840 |
| `R[K]` → `R[keyof(R)]` | 5001 |
| `keyof(R) - "id"` → `keyof(R)`; `K` → `keyof(R)` for `K: keyof(R)`; `"id"` → `keyof(R)`; `keyof(R)` → `String` | fit |

Identity is `sameNormalForm`. Every computed type is invariant in what it is computed from (spec
§8.1 "Variance": an associated type, a field's type by key, `keyof`, a mapped type and a type
`match` make a parameter invariant). The only relations beyond identity are a value going to its
known bound, and the key algebra (a difference of keys within the keys, a key set within its
bound, a named literal within `keyof(R)`).

## 3. What std, examples and the site rely on

Method: every `fn` header with type parameters whose signature names `keyof`, a mapped entry,
`Pick`/`Omit`, an alias of a mapped type or of a type `match`, `X.Name` or `X[K]`, over
`src/stdlib`, `examples`, `website/programs` and the `ista` blocks of `website/src` (tests left
out; enum variants in defaults, which the pattern also matched, removed by hand). 72 signatures: 30
FormBuilder, 3 hosted-app, 27 ORM library, 4 std, 8 site. Three of the site's are examples of an
error (`store`, `only`, `first`), leaving 69. Another 22 lines declare types with these operators
(aliases, struct fields, associated types); they reduce at instantiation.

| Need | Count | Where |
| --- | --- | --- |
| (i) input solved from output | 0 of 69 | the site's `fn store<D>(data: DataOf<D>)` and `fn only<T>(option: Choice<T>.Data)` exist to show error 5100 |
| (ii) forward reduction only at the call, the type arguments coming from elsewhere | 69 of 69 | see below |
| (iii) generic body checked against the opaque type | 59 of 69 | split below |

Where (ii)'s type arguments come from: a receiver or a nominal argument carrying them, often as
phantoms (`TableOf<R, G>`, `Row<R>`, `Patch<R, G>`, `Form<M>`, `Group<S>`, `Query<R>`,
`State<S>`, `Mock<F>`); a key literal for `K` (14 signatures); written type arguments
(`annotation<A, S, K>()`, `_fieldsOf<Omit<R, G>>()`, `target<R, K>()`); a static call through the
type (`S[K].make(graph, …)`); a lambda's result (`columns: inert fn(Row<R>) -> P`, then
`Shape<P>` in the result). 27 of the 69 have a computed type in a parameter, where the argument is
checked, or a literal or lambda built, against the reduced type; the rest have it in the result or
in a key bound only.

Three ORM signatures rely on inference **not** going through: `fn op_add<T in Number>(value:
_Given<T>, other: Expr<T>)` (and `op_subtract`, `op_multiply`), where `_Given<T>` is an identity
`match` written so that the literal `2` in `2 * it.ratio` doesn't decide `T`.

(iii) by what the body needs of the opaque type:

| Body needs | Count | Signatures |
| --- | --- | --- |
| nothing: a key bound or a phantom only | 10 | ORM `generated`, `target`, `columnName`, `_fieldsOf`, `patched`, `origin`, `update`, `delete`, `_onRows`; prelude `annotation` |
| identity: kept, passed on, returned, given as a type argument | 35 | FormBuilder `form.ista` 4, `list.ista` 7, `Hidden` 5, `Local` 4, `Variant.scope`; ORM `average`, `join`, `oneOf`, `Patch.op_index`, `op_setIndex` (the `Expr` one), `query` ×3, `includes`, `Row.op_index`, `EachRow.op_index`; std `try`, `Mock.calls`; site `valueOf` |
| a declared bound (trait, shape, within) | 12 | hosted-app `eq` ×2, `set` (`json.encode(value)` for `value: R[K]` under `[_]: Encodable`); ORM `insert` ×2 (`_values(info, row)` needs `Omit<R, G>` to meet `{ [_]: Encodable }`, `_fieldsOf<Omit<R, G>>()` needs a struct), `op_setIndex` (`json.encode<R[K]>`), `leftJoin` (`rowOf<Unmatched<R>>` needs a struct), `_Given` ×3 (`_sentNumber(value, …)` needs `Int \| Float \| Decimal`); std `State.field` (`_field<S[K]>` needs `Decodable`); site `empty` (`S[K].default()`) |
| the key-by-key structure of a mapped type | 12 | FormBuilder `Group.make`, `seen`, `read`, `load`, `GroupScope.op_index`, `Variant.make`, `seen`, `read`, `load` (`struct{for f, node in ...self.fields: [f]: node.seen()}` as `{ [F in keyof(S)]: S[F].Seen }`, `v[f]`, `data?.[K]`); site `get`, `pick`, `filled` |

The ORM library needs no key-by-key structure in a body: its computed types are forward at the call
(a struct literal against `Omit<R, G>`, a lambda against `Row<Unmatched<R>>`), phantom in results
(`Query<Pick<R, K>>`, `Origin<Shape<P>>`), and bounded where a body touches a value (`Omit<R, G>`
encodable field by field). FormBuilder is the user of opaque mapped types in bodies.

## 4. What a black-box computed type would have to declare

A type `typeFrom(f, R)` reduces forwards once `R` is known, as a type `match` does. So:

| Item | Needs of a black box | Kept as is | Existing mechanism to carry the declared fact |
| --- | --- | --- | --- |
| 2a input from output | nothing: no computed kind is inverted today | yes | A backward direction can be declared now as a default, computed forwards: `fn f<P: {}, S: {} = Required<P>>(p: P) -> S` gives `S` from the argument (h1.ista; an argument for `S` overrides it). A condition relating a settled subject to other variables does it too (`S: { value: V }`, `T: Array<V>`, `condition-bounds.ts` `matchedAgainst`), structurally only. |
| 2a staged, 2d reduced | forward reduction when the inputs settle; "what decides its form" is the whole type (as `match`, `formDecidedBy`) | yes | none needed; a mapped type whose keys alone are black-box keeps the finer rule (a literal is checked once the keys are known, the value types still open) |
| 2b `K` from literals | `keyof(X)` of the black box must be a key type while `X` is open, so `K: keyof(X)` is a literal set | yes if the result is known to be a struct | a shape condition on the result, `: {}` (`keyof` asks its operand for one, §5.2) |
| 2c reading a field, looping, meeting a shape | a bound: the shape or trait the result meets for every input | no, unless declared | a condition on the alias's result, checked per instantiation, read by `knownOf` as an associated type's requirement is (`type Seen: Inert & Encodable`, `known.ts` `associatedCondition`) or a `match`'s case union (`caseBoundsOf`); shape entries with `[_]` (§8.6) say "every field is `Encodable`" |
| 2c `r[k]` for a key of the result, `Pick<R, keyof(X)>` | result keys are a subset of `R`'s | no, unless declared | a key-set bound, `keyof(X): keyof(R)`, the relation `K: keyof(S)` already is (`open-bounds.ts` `keySetOf`) |
| 2c building key by key, `v[f]` typed, rest patterns | key preservation with field types mapped pointwise | no | not declarable as a fact; it **is** the mapped type. Keep `{ [F in Keys]: Value }` and let only `Keys` (a key set) or `Value` (a type of one field) be function-computed |
| 2c reduction with part of the input known (`Pick<R, "id">` is `{ id: R["id"] }`; `Unwrap<Array<T>>` is `T`) | running the function on partly known data | no | none; a type `match` keeps it (first case that matches whatever the parameters become) |
| 2e identity | the same function with the same arguments is the same type; the function is pure | yes | `sameNormalForm` over a key of function and arguments, as a `match` use's alias and arguments |
| 2e a value to its bound | the bound above | no, unless declared | same as 2c |
| 2e equal up to renaming (`Partial<R>` is `Renamed<R>`), key algebra (`keyof(R) - "id"` within `keyof(R)`) | structure | no | keep the mapped type and key differences |
| variance, monotonicity | none: every computed type is invariant in its inputs today | yes | none needed |
| injectivity, an inverse | none used today | yes | defaults, as in 2a |

The decomposition this points to: `Omit<R, G>` stays the built-in mapped type over a key
difference, and the function computes the key set `G` (the generated columns, from annotations),
declared `: keyof(R)`. That is what `TableOf<R, G>` carries today as a phantom type parameter: a
rigid `G: keyof(R)` in a generic body is already as opaque as a function's result would be, and
`Omit<R, G>` under it keeps field loops, the shape (`{ [_]: Encodable }`), rest patterns and
literal checking (a named field is read only where the keys left out are written, `Omit<R,
"name">`, 2c). The same holds for a per-field value
type (`{ [F in keyof(R)]: ColumnOf<R[F]> }` with `ColumnOf` computed and bounded by a declared
condition). A function returning the whole struct description gives up 2c's last three rows and
2e's last, which FormBuilder's `Group` and `Variant` and the site's `pick`, `get`, `filled` use,
and the ORM library does not.

## 5. Not determined

- **Why staging stops at one level** (`s7`, `s6`: 5100 for `B`), and which pass matches a waiting
  argument again so that it bounds the next variable (`s1`, `s4`). `applicability.ts` marks the
  argument `waiting` and `unsettledMisfit` only judges it; the bound for `T` in `s1` must come from
  a second match after the candidate joins its scope's system, which I did not find. A struct
  literal's case is documented (`constraint-scope/index.ts`: a placeholder waits for what decides a
  computed type's form); the typed argument's is not.
- **Whether a default's computed type is checked against a condition after substitution.** `fn
  r7<P: {}, S: { [_]: _ } = Required<P>, Q: Partial<S> = P>(p: P)` reports 5144 for `Q` (named only
  in its declaration) and then 5134 "doesn't meet Partial<Required<P>>" with `P` unsubstituted in
  the message. So the round trip "the argument is `Forward<Inverse<P>>`" could not be stated as a
  condition; whether the unsubstituted `P` is only the message's spelling or the check's input is
  open.
- **`one(k)`** for `fn one<K in keyof(User)>(key: K)` with `const k: keyof(User) = "id"` checked,
  where §8.1 refuses a union of several members: the constant is probably read as its literal. Not
  probed further.
- The counts of section 3 come from a pattern over `fn` headers; a generic signature that reaches a
  computed type only through a struct's field types (a `Variant<C>` parameter) is not counted, nor
  are `.ista` tests. The four body classes were assigned by reading each body once.
- Type conditions of §8.5 inside a type `match` case (`case within`, `infer V extends C`) and
  variadic `Fn<...infer A, …>` were probed only through `ArgsOf`/`ResultOf` (forward, reduced
  correctly); their behaviour while opaque in a generic body beyond the case-union bound was not.
- Lowering and per-instantiation compilation of bodies holding opaque computed types
  (`fitting/as-is.ts` `layoutDecided`) were not examined: a black box's layout is undecided until
  instantiation, as every computed type's is.
