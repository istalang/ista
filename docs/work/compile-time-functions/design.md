---
description: the final state of compile-time functions — how types and annotations are read and made in type position and in code, types computed by running ordinary functions, every constant expression compiled and run, annotations read by trait; read before building or reviewing any phase of the task, or designing macros, key filters or annotation reads
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [design, language, compile-time, types, annotations, constants]
---

# Design: compile-time functions

The state built, not the steps (`plan.md`). Research behind it, raw, in `research/`. It is to be one system, complete
and sound as the type algebra is (proposals 21 and 22), that later work (derivation, macros) extends without a second
way to do what is here.

**Why.**
- A library can't say "the fields of `R` carrying `@Generated`" in a type; §21 lists the need twice, as key filters and
  as filtering by field type or annotation. Each would be one more built-in type operator.
- A constant computes a call but no operator: `add(1, 2)` runs; `1 + 2`, `not true`, `if` and `p.a` are refused (5026).
- An annotation's value calls no function and is found only by its exact type, so libraries pass lambdas:
  `@References{fn(): target<Team, "id">()}`, `@DefaultValue{fn(): 0}`.

**What research settled.**
- *No second interpreter exists, and none is added.* A constant's call is already lowered, written as JavaScript and
  run; the checker's own walk only builds literal data (`research/compile-time-machinery.md`).
- *Inference loses nothing.* It never solves a computed type's input from its output, the built-in ones included: of 69
  generic signatures of the std and the examples, none needs it. A black-box type loses the checking of generic bodies:
  12 of the 69 need its fields one by one, 12 a declared bound, 45 nothing (`research/inference-through-computed-types.md`).
- So the type algebra stays built in, and a function computes only what goes into it, under a declared bound.

## The system

**Two positions, two bridges.**

- **Type position** is the algebra, unchanged: `keyof`, key sets, `S[K]`, mapped struct types, type `match`,
  conditions, unions, differences. It is declarative, and a generic body is checked against it once.
- **Code** is ordinary functions.
- **From types to code: type arguments.** Code reads a type only as generic code does, by the type-position words
  applied to its own type parameters (`for K in keyof(S)`, `S[K]`, a type `match` alias, a condition decided by
  types), and by two functions for what is no type: an annotation's value and a declaration's name.
- **From code to types: `Type`.** A function gives a `Type`; a type alias whose body is a call takes it.

**One request.** A constant's initializer, a field's default, a context's constant and an alias's call are one thing: a
closed expression run at build time. The evaluator takes one request for all of them, a body's owner at closed type
arguments, and gives a value read back as literal data, or a type, or a failure.

**What holds, always.**

1. **One way to read, one to make.** A `Type` is made and never read into. To read a computed type, code takes its
   alias as a type argument, as it takes any type.
2. **A computed alias is a function of its type arguments alone.** A run reaches no clock, random number, log or host,
   so the same call is the same type, in every build.
3. **Opaque under a bound.** Until its type arguments are known it is within its declared bound and nothing more; each
   reduction is checked against the bound. So a generic body checked once stays right for every instantiation.
4. **Inference doesn't look through it,** as through no computed type.
5. **A cycle is an error,** never an answer that depends on what was asked first.
6. **Types don't see annotations.** Only code reads them, so only a computed alias brings one into a type.
7. **Annotations are data.** A value is literal, calling nothing; it is found by its exact type or by a trait it meets.
8. **Structural types are computed, nominal ones declared.** `Type` names a declared struct or enum (`Type.of`), and
   never makes one. Making declarations is what macros are for.

**Each form of type, read and made.** "Built" is this task; "later" is designed so nothing here closes it off.

| Form | Read in type position | Read in code | Made in type position | Made in code (rule 6) |
|---|---|---|---|---|
| Struct | `keyof(S)`, `S[K]`, a shape condition, `case { id: infer K }` | `for K in keyof(S)`, `for k, v in ...x` | `{ a: A }`, a mapped struct type | `Type.struct`, later |
| Key set, literal | `K: keyof(S)`, `K in keyof(S)`, `-` | the loop's `K`, a type and its value | `"a" \| "b"` | `Type.literal`, `Type.union`: built |
| Union | type `match`, which distributes; `-` | none; a loop over members, later | `A \| B` | `Type.union`: built |
| Tuple | `case (infer A, infer B)`, packs | none; field loops over tuples, later (§21) | `(A, B)` | `Type.tuple`, later |
| Function | `case Fn<...infer A, infer R>` | none needed | `fn(A) -> R` | `Type.function`, later |
| Generic applied | `case Box<infer V>` | by its own members | `Box<V>` | `Type.of<Box<V>>()`: built |
| Intersection | conditions | none needed | `A & B` | `Type.intersection`, later |
| Enum | type `match` | none; field loops over enums, later (§21) | its declaration | never (8) |
| Any type, whole | a type parameter | a type argument | its spelling | `Type.of<T>()`: built |
| Annotation | never (6) | `annotation<A, S, K>()`, `annotations<X, S, K>()`: built | `@A{…}` on a declaration | never: a computed type carries none |
| A declaration's name | never | `annotation<TypeName, S>()` | its declaration | never (8) |

- **The gaps left are all reads in code** of a union's members, a tuple's elements and an enum's variants. Each is a
  field loop over one more form (§21), not a new mechanism.
- **Nothing is read two ways.** A fact about a type is a type-position word; a fact about a declaration is an
  annotation, the compiler's own (`TypeName`) included.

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
- **`Type`** is a std struct whose one field starts with `_`, which only its declaring module can name (§5.2,
  field-name visibility), so it is made and never read into; rule 6 lists what makes one. Every type the type syntax
  spells is reached by `Type.of`, its type arguments the function's own: `Type.of<Array<R[K]>?>()`.
- **The function is ordinary code.** It reads types as generic code does today: field loops, `keyof`, `S[K]`,
  `annotation<A, S, K>()`, type `match` through its type arguments. No reflection data is added.
- **Reduced when its type arguments are known,** by one run; until then it is opaque, and a generic body knows of it its
  bound only, as of an associated type. The same function at the same type arguments is the same type.
- **Checked at each reduction:** the result must meet the bound, else an error at the use, in whichever module the use
  is, naming the function, the arguments and the result: the error type carries its cause there, as a type `match`'s
  does. A panic, spent fuel or a refused capability is an error there too.
- **A function with a mistake in its reach** gives the error type and reports nothing more, as a constant's call does.
- **Inference** doesn't look through it, as through no computed type: its type arguments come from elsewhere.
- **With no runner** a use at known type arguments is the error type, its cause "not computed", reported at the use; a
  use at open ones stays opaque.

### 3. A field's type from a call, and keys left out

The same alias, taking the key as a member parameter, gives a mapped struct type its value; a computed key set, taken
from its keys by the difference there is, leaves fields out:

```ista
fn patchValue<R: {}, K in keyof(R)>() -> Type:
    if annotation<Counted, R, K>() != none: Type.of<Int?>() else: Type.of<R[K]?>()

type PatchValue<R: {}, K in keyof(R)> = patchValue<R, K>()
type Patch<R: {}> = { [K in keyof(R) - ImmutableOf<R>]: PatchValue<R, K> }
```

- The mapped type keeps the keys it is written over, so a generic body reads and builds a `Patch<R>` key by key as it
  does any mapped struct type; each field's type is opaque within the alias's bound until `R` is known.
- A call's result changes no key: `Never` for a field is a field no value fits, as a type `match` giving it is. Keys
  are left out one way, by a key set.

### 4. Order, and what stops a cycle

- **Nothing is ordered by module.** A function is compiled when a type first needs its result, with whatever it
  reaches; it may be declared in the module that uses it. The chain ends at what the compiler gives itself: the type
  rules, field loops and annotation reads, and the natives.
- **A cycle is an error,** found as a constant's is (5027): a function whose signature or reach needs the type it is
  computing, named with each link, and the same error whichever declaration is checked first.
- **`@CompileTime` on a function** asks, at its declaration, for what can be known there. It changes nothing but where
  a mistake is reported, and the cycle error stays behind it for the rest:
  - its signature, and every type its body names, holds no alias computed by a call;
  - every call its body resolves there is of a function carrying `@CompileTime` or a native: written calls and
    implicit ones alike (an operator's function, `iterate`, `toString` in a template, a field's default);
  - a lambda written in it is held to the same; it reads no constant whose type holds a function type;
  - a call through a function-typed parameter, through an `any`, or of a type parameter's witness isn't known at the
    declaration and isn't judged there.
  Other code calls it freely. The std's functions that meet the rule carry it, strings, arrays, maps and math first.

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
- "Built first" is this task; the others are designed here so the first three don't close them
  off, and each is built when a use needs it.

## What changes in power

- Key filters and per-field types by annotation, field type or name are library code; §21's entries for them close.
- `const limit = 60 * 1000`, `const name = if debug: "dev" else: "prod"` compute.
- The ORM writes `@Generated`, `@References<Customer, "id">`, `@DefaultValue{0}`; `.generated(…)` and `TableOf`'s second
  type parameter go.

## Spec changes

§5.1 (constants: what is computed, 5026), §4.6 (an alias computed by a call, its bound, reduction, errors), §5.2 (a
mapped value given by one), §5.5 (`@CompileTime`; `annotations`; type arguments on an annotation),
§8.5 (the bound on an alias), §19 (`Type`, `CompileTime`, `annotations`), §21, the cheat sheet, the skill, the site's
reference pages. Each phase changes the spec with its code.

## Implementation notes

- **Speed first.** A constant's program compiles everything it reaches again: 25,260 functions for 60 ORM tables, 2,157
  distinct, 13.7 s (`research/constants-profile.md`). Before rule 1 makes a run the common case:
  - the three places quadratic in a struct's fields, and the run's entry letting go of its program (A, B);
  - `KeptEntries` (`lowering/tables/std/`) holding any module's lowered functions, not the std's alone, and each
    function's written JavaScript beside its entry (D, E). Kept by the text of the modules a function reaches, and let
    go of with the snapshot that read them: a library's text changes under an editor, where the std's never does.
  - *Not C,* no hash where nothing is reused: 0.65 s of 13.8, and `ista check` and the editor would part ways.
  - *Not F,* one program all of a check's runs share: it saves more (about 6 s against 7.6, estimated), but one live
    program for every run changes what a run's failure and fuel are, and what an edit lets go of. What E keeps, a
    function's text free of its program's numbering, is what F would load, so E isn't thrown away by it.
- **Rule 1** reuses `lowerSideProgram`; an initializer is a body owner already (`contextConstant`). The checker's walk
  (`rules/computation/`) keeps what the spec lets an annotation's value hold (literal data, variant constructors,
  generic names as values, `annotation` reads) and the conversions those take; the route by which a function call ran
  (`calls.ts`) goes, and little else: most of the walk's conversions stay, mirroring lowering's, the price of an
  annotation read with no run.
- **Rules 2 and 3** add no computed type kind. A type `match` alias's use and a computed alias's are one thing, an
  alias use reduced when its arguments are known; the kind there is generalized and renamed, and the alias's body says
  whether cases or a call reduce it. Its rule makes the one request. "Checking a body never computes a value" (`constants.ts`) ends for these aliases alone.
- **The spike** (`research/spike-type-from-a-run.md`) built it in 259 lines with the evaluator, forms, lowering and
  runtime untouched, and settled:
  - the reduction is an entry, keyed by canonical keys, so the editor's recheck and the cycle graph need nothing new;
  - `Type` needs no form kind: `Type.of<T>()` holds an `any` of a fieldless `Token<T>`, whose member is `T` again;
  - the request is `{ owner, closing, checkedClean }` giving a form, a failure or "reaches a mistake"; the alias's
    call is a checked body, so witnesses close as a constant's do;
  - a cycle through a concrete signature or a constant of the alias's type reaches `bodies` again, which has no
    stand-in, in 9 of 27 orders: the table needs one, or the reduction a check of what is running;
  - a failure reported at the alias is lost when the use is in another module, so it is carried to the use;
  - cost: 6.4 ms a reduction, 45 the first.
- **Found on the way, fixed before it:** `Omit<R, Alias<R>>` refused where the alias is within `String` (5134), a
  difference's right side read as a pattern (5419), a crash reporting a diagnostic inside a key loop's written type.
- **`docs/arch`:** "Build-time execution" (types use side programs; initializers run whole) and `definition.md`,
  "Names" (entries kept beyond the std's), with the phases that change them.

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
- This task is rules 1 to 6; derivation and macros follow.
- An annotation's value calls no function, a better form of `@References` being given (rule 5).
- Every `Type` constructor is designed here (rule 6); `of`, `literal` and `union` are what is built.
- Annotations are read by trait through a second function giving all of them, for generic code over annotations of
  types it doesn't know.
- `for K in keyof(R)` and the other type-position forms stay the one way to read a type; `Type` only makes one.

- A bare call is the alias's body, `= generatedKeys<R>()`, no word before it: the lead's pick, open to the human.
- The two old flaws the ORM found (tracker B961, P81) and the cost of constants (P82) are fixed in this task.
