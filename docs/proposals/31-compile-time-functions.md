---
description: proposal 31 of docs/proposals, a draft awaiting review — types computed by running ordinary Ista functions at compile time (key sets and field types inside the built-in mapped frame), every constant expression compiled and run, annotations read by trait; read before designing compile-time functions, macros, key filters or annotation reads
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [proposal, language, compile-time, types, annotations, constants, draft]
---

# Proposal: compile-time functions (draft)

**Draft, awaiting review.** Research behind it, raw: `docs/work/orm/research/` (`compile-time-machinery.md`,
`static-builtins-catalogue.md`, `inference-through-computed-types.md`, `prior-art-compile-time-types.md`,
`type-level-annotations.md`, `constants-profile.md`).

**Motivation.**
- A library can't say "the fields of `R` carrying `@Generated`" in a type. The ORM's `insert` leaves those fields out of
  its row, so the table repeats them as strings: `tableOf<User>().generated("id")`. §21 lists the general need twice, as
  key filters and as filtering by field type or annotation; each would be one more built-in type operator, a new kind
  in some 21 per-kind tables of the checker.
- A constant computes a call but no operator: `add(1, 2)` runs, `1 + 2`, `not true`, `if` and `p.a` are refused (5026).
- An annotation's value calls no function and is found only by its exact type, so a library passes lambdas to work
  around both: `@References{fn(): target<Team, "id">()}`, `@DefaultValue{fn(): 0}`.
- The direction is macros: code that runs while the program is compiled and gives the compiler types, and later code.
  This proposal is its first three steps; what it leaves for later is listed at the end.

**What the research settled.**
- *No second interpreter exists, and none is added.* A constant's call is already lowered, written as JavaScript and
  run (`lowering/synthesized/side-programs/`). The checker's own walk (`rules/computation/`) only builds literal data.
- *Inference loses nothing.* It never solves a computed type's input from its output, the built-in ones included: of 69
  generic signatures of the std and the examples using them, none needs it. What a black-box type loses is checking a
  generic body against it: 12 of the 69 need its fields one by one (`r[k]`, loops), 12 a declared bound, 45 nothing.
- So the mapped struct type, `{ [F in Keys]: Value }`, stays built in, with `keyof`, key sets, `S[K]`, type `match` and
  field loops; a function computes only what goes into it, under a declared bound.

## Rules

### 1. Every constant expression is compiled and run

- A constant's initializer, a field's default and a context's constant may hold any expression a function body may:
  operators, `if`, `match`, field and index reads, templates, calls. One that is more than literal data is lowered as the
  body of a function of no parameters and run, as a call in it is today.
- Literal data (literals, constructors, arrays, maps, tuples, names of constants and functions) is still read without a
  run: it is what every function body holds, and what a build with no runner (`package.ista`, a data module) reads.
- What a run may reach is unchanged (§5.1): the clock, random numbers, logs and the host are refused where reached; a
  panic, spent fuel or a value that can't be read back is an error at the constant.
- 5026 stays for what no run can give: a value depending on an open type parameter.

### 2. A type alias may be what a call gives

```ista
struct Generated

fn generatedKeys<R: {}>() -> Type:
    let keys: Array<Type> = []
    for K in keyof(R):
        if annotation<Generated, R, K>() != none: keys.push(Type.literal(K))
    Type.union(keys)

type GeneratedOf<R: {}>: keyof(R) = generatedKeys<R>()

fn insert<R: { [_]: Encodable }>(into: TableOf<R>, row: Omit<R, GeneratedOf<R>>) -> Write<R>
```

- **The body of an alias, whole, may be a call** of a named function with type arguments and no value arguments, whose
  result is `Type`. The alias states a **bound**, a condition of §8.5 (`: keyof(R)`, `: String`, `: Encodable`, `: {}`);
  without one it is within nothing but `Any`.
- **`Type`** is a std struct that is made and never read into; rule 6 lists what makes one. Every type the type syntax
  spells is reached by `Type.of`, its type arguments the function's own: `Type.of<Array<R[K]>?>()`.
- **The function is ordinary code.** It reads types as generic code does today: field loops, `keyof`, `S[K]`,
  `annotation<A, S, K>()`, type `match` through its type arguments. No reflection data is added.
- **Reduced when its type arguments are known,** by one run; until then it is opaque, and a generic body knows of it its
  bound only, as of an associated type. The same function at the same type arguments is the same type.
- **Checked at each reduction:** the result must meet the bound, else an error at the use naming the function, the
  arguments and the result. A panic, spent fuel or a refused capability is an error there too.
- **Inference** doesn't look through it, as through no computed type: its type arguments come from elsewhere.
- **With no runner** such an alias is an error where it is reduced.

### 3. A field's type from a call

The same alias, taking the key as a member parameter, gives a mapped struct type its value:

```ista
fn patchValue<R: {}, K in keyof(R)>() -> Type:
    if annotation<Immutable, R, K>() != none: Type.of<Never>() else: Type.of<R[K]?>()

type PatchValue<R: {}, K in keyof(R)> = patchValue<R, K>()
type Patch<R: {}> = { [K in keyof(R)]: PatchValue<R, K> }
```

- The mapped type keeps its keys, so a generic body reads and builds a `Patch<R>` key by key as it does any mapped
  struct type; each field's type is opaque within the alias's bound until `R` is known.
- A field whose computed type is `Never` is left out of the struct, as a type `match` giving `Never` filters a union.

### 4. Order, and what stops a cycle

- **Nothing is ordered by module.** A function is compiled when a type first needs its result, with whatever it
  reaches; it may be declared in the module that uses it. The chain ends at what the compiler gives itself: the type
  rules, field loops and annotation reads, and the natives.
- **A cycle is an error,** found as a constant's is (5027): a function whose signature or reach needs the type it is
  computing, named with each link.
- **`@CompileTime` on a function** asks for the check at its declaration instead: its signature and all it reaches name
  no alias computed by a call, and it calls only functions carrying `@CompileTime` and natives. A lambda written in it is
  held to the same. Other code calls it freely. It changes nothing but where a mistake is reported.

### 5. An annotation read by a trait it meets

```ista
trait Refers:
    fn target(self) -> Target

struct References<R: {}, K in keyof(R)>
fn target<R: {}, K in keyof(R)>(self: References<R, K>) -> Target: Target{table: tableName<R>(), column: columnName<R, K>()}

struct Order:
    @References<Customer, "id">
    customerId: Int
```

- **`annotations<X, S, K>()`,** `X` a trait, gives every annotation of the field `K` of `S` whose type meets `X`, as an
  `Array<any(X)>` in the order written; `annotations<X, S>()` those of the declaration. A trait requiring nothing gives
  them all, so generic code works over annotations whose types it never names.
- `annotation<A, S, K>()` stays the read of one annotation by its exact type.
- So an annotation carries types as type arguments, checked where it is written, and a value of any type as a field
  (`struct DefaultValue<T: Encodable> { value: T }`, `@DefaultValue{0}`), found whatever its arguments.
- An annotation's value stays literal data, calling nothing (§5.5): the compiler reads its own annotations while it
  checks, before anything can run.

### 6. What makes a `Type`

`Type` is written, never read: code reads types as generic code does (field loops, `keyof`, `S[K]`, `annotation`, type
`match`), through type arguments. So there is one way to read a type and one to make one.

| Function | Gives | Built first |
|---|---|---|
| `Type.of<T>()` | the type `T` | yes |
| `Type.literal(value: String \| Int \| Bool)` | its literal type | yes |
| `Type.union(members: Array<Type>)` | their union; `Never` for none | yes |
| `Type.intersection(members: Array<Type>)` | `A & B & …` | later |
| `Type.tuple(elements: Array<Type>)` | `(A, B, …)` | later |
| `Type.struct(fields: Array<TypeField>)` | the anonymous struct of `TypeField{name: String, type: Type}`, so with keys renamed or made from data | later |
| `Type.function(parameters: Array<Type>, result: Type)` | `fn(A, B) -> R`, unmarked | later |

- A type given by another computed alias goes in as `Type.of<Other<R>>()`, so calls compose through aliases, each
  reduced on its own.
- A generic applied to a `Type` held as data (`Array` of one) has no constructor: the type is named instead, by an alias.
- A `Type.struct`'s fields carry no annotation or default, as an anonymous struct's never do (§5.2).
- "Built first" is this proposal's implementation; the others are designed here so the first three don't close them
  off, and each is built when a use needs it.

## What changes in power

- Key filters and per-field types by annotation, field type or name are library code; §21's entries for them close.
- `const limit = 60 * 1000`, `const name = if debug: "dev" else: "prod"` compute.
- The ORM writes `@Generated`, `@References<Customer, "id">`, `@DefaultValue{0}`; `.generated(…)` and `TableOf`'s second
  type parameter go.

## Spec changes

§5.1 (constants: what is computed, 5026), §4.6 or a new section (an alias computed by a call, its bound, reduction,
errors), §5.2 (a mapped value given by one; a `Never` field), §5.5 (`@CompileTime`; annotations read by trait; type
arguments on an annotation), §8.5 (the bound on an alias), §19 (`Type`, `CompileTime`), §21, the cheat sheet, the skill.

## Implementation notes

- **Speed first.** A constant's program compiles everything it reaches again: 25,260 functions for 60 ORM tables, 2,157
  distinct, 13.7 s. Before rule 1 makes a run the common case: the three quadratic places and the kept program
  (`constants-profile.md` A, B), no hash where nothing is reused (C), kept lowered entries and kept written JavaScript
  for a library's functions, not only the std's (D, E), or one program all of a check's runs share (F).
- **Rule 1** reuses `lowerSideProgram`; an initializer is a body owner already (`contextConstant`). The walk shrinks to
  literal data; its conversions, some 750 lines repeating lowering's, are what remains to fold.
- **Rules 2 and 3** add one computed type kind, reduced through `TypeRules` as type `match` is, its rule calling the
  evaluator. That ends "checking a body never computes a value" for these aliases alone; reads must be logged for the
  editor's recheck as a constant's are. `Type` is read back by its run type. Identity is the call's normal form.
- **Found on the way, to fix with it:** `Omit<R, Alias<R>>` refused where the alias is within `String` (5134), a
  difference's right side read as a pattern (5419), a crash reporting a diagnostic inside a key loop's written type.
- **Sizes, estimated:** rule 1 medium; rules 2 to 4 and 6's first three some 1,000 to 1,800 lines of `src`; rule 5 some 300 to 500.

## Left for later

- **Declared inverses.** A second function proposing the input from the output, accepted only if the first, run on its
  proposal, gives the output back: sound whatever the library writes. Nothing needs it today.
- **`if` in a field loop's header** and in an array comprehension over fields.
- **`Type.intersection`, `tuple`, `struct` and `function`** (rule 6): designed, built when needed.
- **Derivation in the library:** JSON codecs, annotation placements and hints, some 1,800 lines of the compiler. Needs
  field loops over enums and tuples, a recursive witness, diagnostics reported by library code.
- **Functions giving code:** macros proper; the six desugared expressions would move to the std.
- **Type `match` as a function:** the one move that costs generic-body checking.

## Decisions (the human's)

- Where inference power would be lost, the built-in type machinery stays.
- Compile-time code is compiled and run by the one backend; no evaluator over syntax trees.
- `@CompileTime` is an annotation, for explicit enforcement; the graph check for cycles is the default.
- This proposal is steps 1 to 3; derivation and macros follow.
- An annotation's value calls no function, a better form of `@References` being given (rule 5).
- Every `Type` constructor is designed here; `of`, `literal` and `union` are what is built.
- Annotations are read by trait through a second function giving all of them, for generic code over annotations of
  types it doesn't know.
- `for K in keyof(R)` and the other type-position forms stay the one way to read a type; `Type` only makes one.

## Open questions

1. **Spelling of the alias.** A bare call, `= generatedKeys<R>()`, as written here; or a word before it.
