---
description: the final state of compile-time functions — how types and annotations are read and made in type position and in code, types computed by running ordinary functions, every constant expression compiled and run, annotations read by trait; read before building or reviewing any phase of the task, or designing macros, key filters or annotation reads
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-12-26
last_updated: 2026-12-27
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
- The checker builds every constant's and annotation's value by a walk of its own over syntax (`rules/computation/`,
  1,196 lines), its conversions a second copy of lowering's.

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

**One request.** A constant's initializer, a field's default, a context's constant, an annotation's value, a
manifest's constant and an alias's call are one thing: a closed expression run at build time. The evaluator takes one request for all of them, a body's owner at closed type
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
7. **An annotation's value is a constant expression** like any other, computed the same way; it is found by its exact
   type or by a trait it meets.
8. **Structural types are computed, nominal ones declared.** `Type` names a declared struct or enum (`Type.of`), and
   never makes one. Making declarations is what macros are for.
9. **One producer of values.** A value known at build time is what lowering and a run give. The checker builds none
   itself; what it reads without a run is literal syntax, and that is a shortcut giving the value a run would.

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

- A constant's initializer, a field's default, a context's constant and an annotation's value may hold any expression a
  function body may: operators, `if`, `match`, field and index reads, templates, calls. It is lowered whole as the body
  of a function of no parameters and run, as a call in it is today.
- **Read without a run,** as a shortcut and never a second meaning: an annotation of a struct with no fields, which is
  its type; and literal syntax (literals, a struct literal of them with its defaults, an enum variant of them, fieldless or constructed, with its defaults, arrays, maps, tuples, a value
  put into a union, a lambda capturing nothing: a function value of its own code, what a run reads back; one naming a
  type parameter of its declaration runs, per instantiation). Anything else goes to the run. Every program is made with a runner: there is no build that
  can't compute.
- **`package.ista` and a lockfile are ordinary modules:** their constants are computed as any are. §13.2's "its
  constants call no function" and §5.1's last sentence go; a run reaches no clock, host or log, and
  spends fuel, so a dependency's manifest can do nothing but compute.
- **A value is closed.** A local of an enclosing function in it is an error, as today (5909).
- **An annotation naming its declaration's type parameters** (`@Tag<T>{name: "x"}`) is computed once per closed
  instantiation, the request at the owner's closed type arguments; one naming none is computed once, with no type
  arguments, on a generic declaration too, so the compiler reads it with `T` open. A read by the compiler of one that
  does name `T`, with `T` open, is the error it is today (5914), as is a type parameter in a value on a declaration
  that isn't generic.
- **A value that can't be read back** (a shared struct, a future, a host's value) is one error, 5973, at the value.
- **A value held in an `any`** always runs: its held type is spelled as a run gives it.
- **A value's reach is what running it needs, and no more.** `@Hook{fn(): f()}` on `f`, and
  `struct User { @Hook{fn(): made().age} age: Int }` with `made` giving a `User`, are no cycles: a run needs `f`'s
  body and `User`'s layout, not their annotations. So a compiled program carries no annotations (nothing read them),
  and the check that a run's reach is clean leaves out an item's own annotations. A mistaken annotation nothing reads
  is reported once and stops no run. An annotation reading itself stays the cycle it is (5961).
- What a run may reach is unchanged (§5.1): the clock, random numbers, logs and the host are refused where reached; a
  panic, spent fuel or a value that can't be read back is an error at the constant.
- 5026 is gone, no program meeting it: a constant has no type parameter in scope, and an annotation naming one is
  computed per closed instantiation, or 5914 where nothing closes it. 5973 is the one code for an unreadable value.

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
  field-name visibility), so it is made and never read into; rule 6 lists what makes one. The field is of a private
  enum, and a variant of an enum a module can't name isn't named bare there either (§13.1, the human's decision in
  P4, one rule for every private enum): a field loop hands the value out, and nothing matches on it. Every type the type syntax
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
  - every call its body resolves there is looked through (P17, the human's correction: the mark only moves the
    check near the use, and marks nothing as necessary): an unmarked callee's code is judged as the function's own,
    and so on through what it calls; a callee carrying `@CompileTime` is taken by its head. Only an offender is an
    error, reported at the marked function with the path to it: written calls and implicit ones alike (an operator's
    function, `iterate`, `toString` in a template, a field's default);
  - `@CompileTime{false}` on a function or an extern says the build may never run it (a clock, a random number):
    reaching it is an offender for a marked function, and a build-time run meeting one is a compile error;
  - a lambda written in it is held to the same; it reads no constant whose type holds a function type;
  - a call through a function-typed parameter, through an `any`, or of a type parameter's witness isn't known at the
    declaration and isn't judged there.
  Other code calls it freely. The std's functions that meet the rule carry it, strings, arrays, maps and math first.

- **As built (P6):** the rule is `checker/rules/annotations/compile-time.ts`, one of the rules over a declaration's
  made calls (`constructs/declarations/declarations.ts` `checkMadeCalls`), so it reaches a function's code, a
  constant's initializer and a field's defaults alike, and a local function carrying the annotation is judged as a
  top-level one. It asks one question, what the build lays out or runs when it runs the function, and answers it
  with what is already known of code:
  - *The calls are reach's* (`rules/reach/run-calls.ts` `callsRunBy`): written calls through the witnesses they
    pass, the witnesses a value carries into an `any`, and the type entries' calls (a `dispose`), the sources
    `rules/reach/` lists, here with none left out for being the same in every instantiation.
  - *A name is judged as written:* a closed use of a computed alias is already the type it gave, so the rule reads
    names (`types/written/names/layout-names.ts`), an annotation's left out, and asks which computed aliases a named
    type's layout names (`computedAliases.namedBy`), an entry per group of types naming each other
    (`bodies/computed-aliases/named.ts`, over `closedSets`).
  - *Code brought in is judged as its own:* the defaults of the fields a literal or a variant call leaves out, a
    constant's declaration (its type and initializer, the constants it reads in turn), an extern's signature; each
    reported at the node of the function bringing it in. A callee carrying the annotation is taken by its head
    (`annotations.carries`), so an edit inside a callee never moves the error.
  - Codes: 5976 (a name), 5977 (a call), 5980 (a constant holding a function).
  - The std: 111 functions of the prelude (arrays, maps, optionals, `annotation`, `annotations`, `Type`'s),
    `strings` and `math`, every one with a body there but the wait and resolver machinery, found by annotating all
    and removing what the rule refused: none was refused.

- **As built (P17), the human's correction of P6:** the annotation never spreads. P6 refused a callee for lacking
  it, so it reached everything a function called, a constant's initializer among it (`tableOf` could not carry it
  while std json did not).
  - *Looked through:* what a piece of code does is an entry (`compileTimeFacts`, a function's and a constant's, in
    `rules/annotations/compile-time.ts`): the names it writes that the rule refuses, the calls it makes of what the
    build never runs, and the code it brings in (a callee without the annotation, a constant, the defaults a literal
    leaves out). The entries hold nodes and names, no checker, so a later check takes them over. A judged function
    walks them, each code once per node of its own text bringing it in, and reports there with the calls leading to
    the code at fault. A callee carrying the annotation is still taken by its head.
  - *What the build never runs* is what a build-time run already refused where a native reached a capability
    (`runtime/run/executions/refused-capabilities.ts`): the clock, random values, the log, a host's externs. The
    checker now knows them: `@CompileTime{false}` on the std's four externs (`time.now`, `random.integer`,
    `random.uuid`, `log.write`), and every extern a host implements with no annotation. Reaching one is 5977. A run
    meeting one was, and is, 5971 at the value.
  - *`@CompileTime{false}` stands on an extern alone* (5981 on a function with code). A run refuses by capability,
    never by a mark on code, and std entries are kept for builds and build-time runs alike, so a function with code
    could not be refused where a run meets it without lowering it two ways. What such a function reaches is found
    through it, statically and at run, so nothing is lost but the wish to forbid a pure function.
  - *One annotation, two forms* needed a field (`runs: Bool = true`), and §5.2 wrote only a struct without fields
    bare. The human chose the general rule: an annotation naming its struct alone is that struct with every field
    its default. The parser makes it the literal giving no field (`StructLiteral.bare`), told from a constant's name
    by its case, so the checker, the literal reader, the flow and lowering read the one form they read for
    `Name{}`; the formatter writes an annotation giving no field bare.
  - P6's five extensions are now only more code to look through; an extern is no longer judged by its signature: a
    std one's names nothing computed, a host's is never run.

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

- **`annotations<X, S, K>()`,** `X` an ordinary type, gives every annotation of the field `K` of `S` whose type converts
  into `X`, as an `Array<X>` in the order written; `annotations<X, S>()` those of the declaration. So
  `annotations<any(Refers), Order, "customerId">()` reads by trait, an `any` of a trait requiring nothing gives them all (generic code works over
  annotations whose types it never names), and an exact struct type gives those of that type. A trait isn't a type
  argument in the language, and this needs none: one rule, the conversion every other position uses.
- `annotation<A, S, K>()` stays the read of one annotation by its exact type.
- So an annotation carries types as type arguments, checked where it is written, and a value of any type as a field
  (`struct DefaultValue<T: Encodable> { value: T }`, `@DefaultValue{0}`), found whatever its arguments.
- An annotation's value is a constant expression (rule 1). The compiler's own reads while it checks (`@Suite`, the
  JSON names, lifetimes) take the same value by the same request; every one of them is literal today, so none runs.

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

### 7. Every witness instantiated is judged where its value is put into an `any`

*Phase P11. Approved by the human before its code.*

A generic witness is instantiated when a value is **put into** an `any`, and code checked once (§8.1) must be judged again
at each instantiation: an entry into an `any` (5156), a read of annotations (5962), a reduction, an endless
instantiation (5111). The checker sees a value put in where a conversion is written (P9). Two more constructs put
values in, and until now only lowering saw them:

| What puts a value in | Which values | Into |
|---|---|---|
| a conversion written, a literal's default (today, P9) | the value converted | the `any` expected |
| **a read of a value a type test or pattern narrowed** to `any(B)` (`x is any(B)`, `case any(B) as g`), on a value an `any` or a union's `any` member holds; a test nothing reads the value of puts in none | every member that `any` holds and `any(B)` can hold (`canHold`) | `any(B)`, or the member it narrows to |
| **a read by trait** `annotations<any(C), S, K>()` | every annotation it takes | `any(C)` |

**One definition.** Both become the `Conversion` (`{ to, member }`) that a written conversion already is, and join
the conversions of the code making them (`expansion/run-code.ts`): a read by trait's at the call deciding it, a read
out of an `any`'s at the value put in. Everything that judges a conversion judges them with no code of its own: the
noted `instantiates` checks
(5156, 5962, reductions, narrowed traits), the expansion graph's edge from a requirement to the witness carried
(5111), what an instantiation makes anew (`passingCallsOf`), the lifetimes of what a witness does with its arguments.
Lowering's `unreachable` on a fit a generic body promised stays, as the proof nothing is left.

**What an `any` holds** is a question of the whole program, so it is asked as the expansion rule asks its own: per
module, over the code that module's own code runs (`expansion/held-members.ts`); a build and a constant's run, which
run no module's check, ask it of the code they have run, by the one closure. A type is held by its type, as lowering
holds it: a value put into `any(X)` anywhere among that code is one
a read out of `any(X)` finds, whether or not that very value reaches the read.

- The items: a value put in (`member → any(X)`) and an `any` moved into another (`any(X) → any(B)`: a test, a pattern,
  a conversion to an `any` of fewer traits). A test on a value of a type parameter is an item the calls instantiating
  the function decide, as a conversion of one is today.
- A member reaches `any(B)` through any chain of moves. Each such pair is one more conversion, exactly lowering's
  `heldVariants`: never a member lowering wouldn't move, so no program is refused that would have run.
- Asked only of a program holding such a read, found among its functions written with a pattern: any other is
  answered without reading a body the check would have left alone.

**Where it is reported:** at the code that brings the value and the test together, once.

| The module's own code holds | Reported at |
|---|---|
| the value put in (`ask(Box<String?>{none})`, the read in `ask`, any module) | each value its code puts in that the moves lead to the read, as 5156 is today |
| only the read (the value built by a function another module declares) | the read of the narrowed value |
| neither: one call reaches the value put in, another the read | the call reaching the read |

Code reaching both through another module's code alone reports nothing: that module did. So a module's diagnostics
never depend on a module importing it.

**A read by trait whose annotation's witness reads again** (`counts<S>` reading `annotations<any(Counts), S>()`,
`@Box<Grow<Array<S>>>{1}` on `Grow<S>`) makes a chain only an instantiation starts: each read decided puts annotations
in, each witness carried reads again. Its end is a cycle over declarations, found as the expansion rule finds one:

- Whether an annotation of `D<P>` converts into the `any` asked for is decided only at an instantiation
  (`Box<Grow<Array<S>>>` into `any(Counts)` is refused with `S` open where `counts` asks `S: Describe`, and holds for
  `Int`). So the edges are learned from the instantiations the chain visits: conformance is the ordinary one there,
  exact, and the edge it adds is between declarations' type parameters, read off the annotation's written type and the
  witness's reads as written (P9's closed set): from `P` to the parameters of the declaration `D'<π(P)>` read next,
  expanding where `P` is nested in `π(P)` (`expansion/edges.ts`, its fourth user). An edge is whole only where that
  is written: the witness takes the annotation as its receiver, its type parameters the annotation's arguments, and
  reads the next declaration at the parameter itself. A witness's own witnesses, a receiver taking an argument
  apart, a computed type between: each counts as expanding, since what it keeps of the argument isn't written.
- The chain is followed only until its declarations close a growing cycle: 5111 where the first read is decided.
  `@Box<Grow<Array<S>>>{1}` on `Grow<S>` is the edge `S → S` through `Array<S>`, met at
  the first step. `@Box<Grow<S>>` on `Grow<S>` and `@Box<Loop>` on `Loop` are one instance reading itself: a check
  already run.
- The type asked for grows a chain too (`shows<X>` reading `annotations<any(Shows<Array<X>>), Marked>()`), so a
  function's type parameters are nodes beside the declarations': one the type asked for names leads to those of each
  witness carried, expanding.
- A function putting in a value of a type built from its own type parameters leaves that value to the calls
  instantiating it, so each finds the conversion again at the types it gives.
- A witness a value carries is an instance too, with no call written: it decides what its function left and takes
  the annotations its reads find, each put in where the value carrying it is. A chain is advanced and ended in one
  place (`noted-checks/chains/instance-chains.ts` `walk`: the instances a value carries, the edges each makes, whether
  they close a growing cycle, what the instance decides), walked by an instantiation's own check over the values no
  code writes, and by the closure of what an `any` holds, which gives between two steps what only it knows: what a
  read out of an `any` finds. A chain's edges are its own, carried by each value along it: never pooled over a
  program, where two chains that never meet would close a cycle neither makes. A function's type parameters are
  nodes for the values it leaves, as a declaration's are for its annotations. Each growing chain has one reporter:
  the expansion graph for one of values code writes, at the call growing it; the instantiation's check for one an
  annotation is on; the closure for one a conversion found is on, where that is reported.
- It always ends: a chain of distinct instances without end must grow through a parameter, which closes an expanding
  cycle; without one, the witnesses its annotations carry are noted as instantiations and judged, a finite chain.
- Refused though it would end: a chain an argument deep enough stops meeting a trait for, past the cycle; and one
  whose only way back to a declaration is through an edge counted as expanding above.

**Cost.** Measured in the phase, base and phase builds run in turn, 9 runs each, median CPU time of `ista check`:
`examples/orm/shop` 9.78 s to 9.93 s (1.5%), the showcase 11.69 s to 12.09 s (3.4%). Neither reads an `any` out of
another, so what they pay is the search for such a read, each call site's conversions left by its callee, and, in the
shop, each read by trait asked what it carries.

**Rejected.**
- *Judging at the test:* its members aren't known there, only to the code putting them in.
- *A value put into any `any` carrying the witnesses of every trait tested for anywhere:* no chain of moves to keep,
  but it refuses programs lowering would build, a value never reaching the test.
- *Following the chain with a depth bound:* a bound doesn't tell endless from deep, and two growing annotations ran a
  check out of memory before meeting it (P9).
- *A type test finding only what the value carried in:* a change of §8.3's meaning, to save a compiler rule.

## What changes in power

- Key filters and per-field types by annotation, field type or name are library code; §21's entries for them close.
- `const limit = 60 * 1000`, `const name = if debug: "dev" else: "prod"` compute.
- The ORM writes `@Generated`, `@References<Customer, "id">`, `@DefaultValue{0}`; `.generated(…)` and `TableOf`'s second
  type parameter go.

## Spec changes

§5.1 (constants: a constant expression run whole, what it may reach and hold, 5973 the one code for a value kept as no data), §13.2 (a manifest's constants computed as any), §4.6 (an alias computed by a call, its bound, reduction, errors), §5.2 (a
mapped value given by one), §5.5 (`@CompileTime`; `annotations`; type arguments on an annotation),
§8.5 (the bound on an alias), §19 (`Type`, `CompileTime`, `annotations`), §21, the cheat sheet, the skill, the site's
reference pages. Each phase changes the spec with its code.

## Implementation notes

- **Speed first.** A constant's program compiles everything it reaches again: 25,260 functions for 60 ORM tables, 2,157
  distinct, 13.7 s (`research/constants-profile.md`). Before rule 1 makes a run the common case:
  - the three places quadratic in a struct's fields, and the run's entry letting go of its program (A, B);
  - `KeptEntries` (`lowering/tables/std/`) holding any module's lowered functions, not the std's alone, and each
    function's written JavaScript beside its entry (D, E). A kept function depends on exactly what its
    lowering read, declaration by declaration, as a constant does, and is let go of with the snapshot that kept it;
    only the std's are shared across snapshots. *Not by the text of the modules it reaches:* `tableOf<User>` reaches
    the app's module, so any edit there would recompute every table.
  - *Not C,* no hash where nothing is reused: 0.65 s of 13.8, and `ista check` and the editor would part ways.
  - *Not F,* one program all of a check's runs share: it saves more (about 6 s against 7.6, estimated), but one live
    program for every run changes what a run's failure and fuel are, and what an edit lets go of. What E keeps, a
    function's text free of its program's numbering, is what F would load, so E isn't thrown away by it.
- **Rule 1** deletes `rules/computation/` whole (1,196 lines) and with it the five conversions it mirrors from
  lowering (`forms.ts` against `functions/fits/`, `values/into-any.ts`, `tables/constants.ts`). In its place: a body
  request on the evaluator (a `constant` or `annotation` owner lowered by `lowerSideProgram` as a function of no
  parameters), a literal reader of some 130 lines, and the checks of a closed value; about 950 lines fewer. Spiked
  (`research/spike-no-value-walk.md`): the quick tier but for the cases rule 1 names, builds byte for byte the same,
  `ista check` 1 to 2% slower, an editor's recheck no slower, a run started from inside lowering needing nothing new. `ConstantForm` stays, as what a
  value read back is. `project` takes its runner from the apps, as `loadProject` does already; it imports no runtime.
- **Rules 2 and 3** add no computed type kind. A type `match` alias's use and a computed alias's are one thing, an
  alias use reduced when its arguments are known; the kind there is generalized and renamed, and the alias's body says
  whether cases or a call reduce it. Its rule makes the one request. "Checking a body never computes a value" (`constants.ts`) ends for these aliases alone.
- **As built (P4):** the unit is `checker/constructs/declarations/bodies/computed-aliases/`; the kind is
  `ReducibleUse`, reduced by `TypeRules.reducedUse`; the owner of the run is the use (`ValueOwner`'s `alias`), its
  call a checked body closed with the use's type arguments. The bound binds kinds as an associated type
  requirement's does, and one rule says whether any unreduced use is disposable or sendable: by what it is known by.
  - *A cycle is answered in the entries layer, once* (`foundation/structures/memo/entries/cycles.ts`), not table by
    table: a type is asked for while bodies are checked and structs laid out, so its run may reach any entry still
    computing beneath it. Every build-time value, a constant's and an annotation's too, is computed inside a cut
    (`rules/computed-values/` `computed`), which makes it a member of that cycle; P3's pre-detection of a body being
    checked (`reachesChecking`) is gone. A cycle found before a run was abandoned stays its catcher's, and an open
    entry's lowest link reaches a later reader, so the members are the same whichever was entered first. A table
    may own the cycles its entries lie on (`Cyclic.owns`), as the reductions do: the cycle is said once, by the
    use, and no function, context or constant on it reports its own (5559, 5007, 5027). The path a cycle was
    found by names its links.
  - *Reach follows what a type names* (`rules/reach/`): a function reaches the call computing each use its types
    name, in an argument, a function type, a declared type's field or a case of a type `match`, so an alias
    computed from itself at a grown argument is the endless instantiation the expansion rule reports (5111).
  - *`==` on a `Type` is refused* (the human's decision): the prelude declares the operator for an operand no value
    is, making `Type` a recording type (§10.2). Held inside another value it still compares, as any recorded value.
  - *A failure is carried by the error type* (`ErrorType.unreduced`, cause `computed`) and reported where each use is
    written, a run's by the codes every build-time value fails with (5970 to 5972), a result outside the bound by
    5974, a cycle by 5975.
  - Cost: 60 structs of 15 fields, one use each, `ista check`: 1.3 s without, 1.9 s with (about 9 ms a reduction,
    the run in the worker).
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

- **As built (after merge):** P1b fits a function's result through a pack as through none, so `mock`'s `R` is
  inferred from its target and its replacement alike, as any two values given one parameter. Two rules of §8.1,
  general ones, keep what a replacement of a narrower or generic result needs: a typed value given a variable advises
  the open ones beside it as an expected type does (`inference/system/bounding/binding.ts` `#guideSiblings`, the
  first such value where several), and a literal a typed bound beside it holds stays in the join
  (`inference/settling/fillings.ts` `isHeldBeside`). A replacement that still widens the target's result is 5123.
  Rejected: a type parameter of `mock` for the target's whole type (four type arguments, a lambda of another mark
  refused), a named function deciding its type parameters exactly (results are covariant), packs exact again.

- **As built (P13):** a run's key holds no location of its code, so a line added above a constant, in its module or
  one it reads, runs nothing again. A trace is all a run gives of where its code is, and it names lines: a run says
  whether it printed one (`SideEnd.traced`: an `Error` it made, whose `trace` fills itself in, or its failure), and
  such a run alone is kept by the lines its code cited too, so its trace names the source as it is. A constant
  whose run failed, or made an `Error`, therefore still runs again when a line is added above its code. Rejected:
  a failure's frames carried to be printed where read (a second printer of traces, and a value's `Error` holds its
  trace as text all the same). Not done, the language's to decide: an `Error` made by the build's code holding an
  empty trace, as a release build's does (§12), which would leave failures alone to run again.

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
- An annotation's value is a constant expression as any other, calls included; `@References` takes its types as type
  arguments all the same (rule 5).
- The checker's value walk is deleted, not kept for annotations: simplifying the compiler is a goal of the task.
- `package.ista` and lockfiles are ordinary constants, computed with a runner; 65 ms a command is accepted.
- Every `Type` constructor is designed here (rule 6); `of`, `literal` and `union` are what is built.
- Annotations are read by trait through a second function giving all of them, for generic code over annotations of
  types it doesn't know.
- `for K in keyof(R)` and the other type-position forms stay the one way to read a type; `Type` only makes one.

- A bare call is the alias's body, `= generatedKeys<R>()`, no word before it: the lead's pick, open to the human.
- The two old flaws the ORM found (tracker B961, P81) and the cost of constants (P82) are fixed in this task.
