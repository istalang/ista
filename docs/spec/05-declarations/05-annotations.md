---
description: annotations as compile-time struct values and where each applies; read before adding or reading an annotation
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-11-19
last_updated: 2026-12-27
tags: [language, spec]
---

# 5.5 Annotations

An annotation attaches a compile-time value to a declaration. It is a struct value written with `@` before it, a struct's name, given its type arguments or not, bare or followed by its fields in braces (`@JsonName{"user_id"}`, `@Holds<T>`), and it stands before what it annotates: before the declaration on its line, or on a line of its own above the next declaration. One written after a declaration on its line is a compile error (2147). `ista fmt` writes each annotation of a field on a line of its own above the field, and an empty line between an annotated field and the field before it:

```ista
from '/std/json' import JsonName, JsonSkip

struct Deprecated:
    reason: String

struct GithubUser:
    login: String

    @JsonName{"user_id"}
    userId: Int

    @JsonName{"avatar_url"}
    @Deprecated{"use avatar instead"}
    avatarUrl: String?

    @JsonSkip
    cache: Map<String, Int>
```

- **Annotations are ordinary structs.** Any struct can be used as one, so libraries and tools declare their own. The `json` module declares `JsonName` (a single `String` field), `JsonSkip` and `JsonBigInt` (no fields), and the prelude declares `Waypoint` (a single `String` field) and the hints below.
- **Short forms come from the struct rules (§5.2):** a single-field struct takes its value without a field name, as in `@JsonName{"user_id"}`. A struct named alone gives no field, so it is the struct with every field left to its default: one without fields, as in `@JsonSkip`, and one whose fields all have defaults, as in `@MustUse`, and before empty braces either says the same, `@MustUse{}`, which `ista fmt` writes as the name alone. A field without a default is then missing, as in any literal (5014). A name cased as a value's is a constant's, whose value is the annotation.
- **A constant expression.** An unknown annotation, a misspelled field or a wrong value type is a compile error. Its value is a constant expression (§5.1), computed as a top-level constant's is: any expression, a call, an operator and a template among it (`@Label{text: `col ${prefix()}`}`), run by the build while it checks the program, and a run's failure is an error at the annotation. It holds no value of an `any` type at any depth (5919). It is computed where it is declared, with no function running around it, so one on a statement or a local function names no variable of the function it stands in (5909).
- **What its run needs.** A run needs the code of what it reaches, never its annotations: a lambda in an annotation may call the function it stands on (`@Hook{fn(): f()}` on `f`), a function making the struct whose field it stands on, or, on a local function, the function around it; and an annotation may read a constant its own function computes. A mistaken annotation nothing reads is reported once, where it stands, and stops no run of what it stands on.
- **One value, or one per instantiation.** A declaration's annotations are written in the scope of its type parameters, as a field's are in its struct's. A field's and a function's value is computed once for the declaration, whatever its instance, so it names none of the enclosing type parameters, the body of a lambda in it included: `@Tag<T>` on a field of `Box<T>` is a compile error (5914), as is one naming a type parameter on a local function. A struct's or an enum's declaration's may name its type parameters (`@Holds<T>` on `Slot<T>`): literal data naming them is one value, its types each instance's own where it is read (`@Tag<T>{name: "x"}` on `Box<T>` is a `Tag<Int>` read at `Box<Int>`), and any other value is computed once per closed instantiation, where a read first decides its types (`@Named<T>{name: nameOf<T>()}`). The toolchain reads its own annotations as declared, so one of them computed per instantiation is the same error (5914).
- **Where.** `JsonName`, `JsonSkip` and `JsonBigInt` apply to fields of struct declarations and enum variants (§17.4 says which fields), `@Suite` to functions (§18), `@Waypoint` to a statement that awaits or selects (§18), and the hints below to the declarations each names. The `lifetimes` module's `Holds` applies to an extern struct and `HoldsAlive` to a function, both of the std's only (§19.2): a host keeps no language values (§17.4), and any other code shows what its values hold and keep; `HoldsAlive` names the function's parameters, as `@HoldsAlive{["self": ["value"]]}` on the prelude's `put` says that a slot comes to hold the value put in it: `Holds` says what a value of a type holds, `HoldsAlive` which parameter of a function comes to hold which. Its `UnboundedSize` applies to an extern struct, saying its natives change its values in place and a value's width has no bound (`Array`, `Map`), `Takes` to a function handing over a value it removed from an argument, and `Sends` to a function sending each function it is given plainly to another instance as a copy (§17.1), keeping none of it, all three the std's only. Any other struct may annotate fields, functions, struct and enum declarations and constants, top-level, context (`ista const`) and extern ones included, for tools to read, and statements take only `@Waypoint`. A host reads a constant's, such as a role's title on `extern approver: Role`, off its program, and a struct's or an enum's and its fields', such as a row type's `@PrimaryKey`, off its interface beside its type's schema (§17.3). A field of an anonymous struct type (§5.2) takes none, since no declaration carries it: a field needing `@JsonName` lives in a struct. Using an annotation anywhere else, or the same one twice on one item, is a compile error.
- **`@HoldsAlive` is no `esc`.** `esc` (§6.1) says *whether* a parameter's value may be held after the call, one of the facts a caller's copies are judged by (§7.2); it never says what holds it. `@HoldsAlive` says *which* parameter comes to hold *which*, which is what finding cycles and disposing in time need (§16). Anyone writes `esc`, on the types §6.1 lists; only the std writes `@HoldsAlive`, on any parameter, a handle or a future among them, which take no word, and on a function with a body it stands for the body, which callers trust it for: its `esc` is then checked against that claim, not against the body (§6.1). A written `@HoldsAlive` is read as written for cycles and disposal, whatever the words say; a native without one has each `&` parameter hold the others taken by `&` or written `esc`, as `push(self: &Array<T>, esc item: T)` does. So the two differ where both are written: the prelude's `onAwait(self: Future<T, K>, done: Resolver<T, K>)` writes `@HoldsAlive{["self": ["done"]]}` and no `esc`, `done` being a handle; and `resolve(self: Resolver<T, K>, esc value: T)` writes `esc value` beside `@HoldsAlive{[:]}`, since the value outlives the call, in the waiters it is handed to, while no parameter comes to hold another. Any other function writes only `esc`: what holds its values is read off its body.
- **Warning on use.** `@Warn{"message"}` on a function reports warning 5915 with that message at each call or reference to the function as a value. An empty message produces a warning naming the marked function. The rule applies to the selected declaration, including a trait requirement, an operator or a method called implicitly. A call through a previously obtained function value runs normally. The annotation on a local function works the same way.
- **Blocking a release.** `@BlocksRelease`, a marker, stands beside `@Warn` on a function or a trait requirement; anywhere else, or without `@Warn`, it is a compile error at it (5958), since a release build refuses only what every other build warns of. Each use's warning 5915 then says, and carries in its data, that `ista build --release` refuses it (§17.3); the checker reports the same diagnostics in every build. The prelude's `fn todo() -> Never` carries both: it panics, and `Never` fits every result, so `todo()` stands for the body of a function of any signature until one is written.
- **Known where it is declared.** `@CompileTime`, on a function, says the build may run it, and asks at the function's declaration for what could keep a build from that, so a function the build runs while it computes a type (§4.6) names its own mistake where it is written; without it the same mistake is an error at the use that met it. It changes nothing else, and it spreads to nothing: the functions it calls need no annotation, other code calls it freely, it calls whatever its caller hands it, and it compiles and runs as any function. The rule is one question, what the build lays out or runs when it runs the function, asked of its code and of the code that brings in: a function it calls is looked through, its code judged as the function's own and so on through what that calls, a constant it reads is its declaration run first (its written type and its initializer), and a struct or a variant it builds is the defaults of the fields it leaves out. A call of a function carrying `@CompileTime` is judged where that one is declared. Each of these is a compile error on the function, at the node of its own text bringing the code in, naming the calls from there to the code at fault:
  - a name of an alias computed by a call, or of a declared type whose layout names one at any depth, through the types its fields, variants or alias body write (5976): `fn f(key: GeneratedOf<User>)`, `Type.of<GeneratedOf<R>>()`, a parameter of a struct holding such a field. An annotation is no part of what it stands on, so a type an annotation names is not judged, on the function or on a type it names;
  - reaching what no build can use (5977): a function carrying `@CompileTime{false}`, as the std's clock, random values, log and `runtime.id` do, or an extern a host implements, a function or a constant, with or without it. The call is a written one, the language's for a construct with no call written (an operator's function, `iterate`, a template's `toString`), a function named as a value, a witness passed to a generic function or put into an `any` type with a value, and the `dispose` of a shared struct a value holds, made there or handed in, since a `dispose` runs wherever the last holder lets go (§16);
  - a read of a constant whose type holds a function type at any depth (5980), since what that function calls is not written here.

  A call through a function-typed parameter, on a value of an `any` type, or of a requirement of one of its own type parameters is whatever the caller gave, and is not judged; a cycle through one is still the cycle error (5975, §4.6). A local function may carry it, judged as any other. `@CompileTime{false}`, on a function with code or an extern, says no build can use it. A value the build computes, a constant's, an annotation's or a type's by a call, is asked the same of its code before it runs: reaching such a function or a host's extern, through whatever functions lie between, a function named as a value among them, is a compile error at the value naming the calls to it (5981), in a branch no run would take too, and a constant it reads is left to that constant's own error. The std's functions of strings, arrays, maps and math carry `@CompileTime` (§19), with `annotation`, `annotations` and `Type`'s.
- **Hints.** A declaration may word the diagnostics it causes, with an annotation the prelude declares for each situation:
  - `@OnEmpty{"…"}` on a type alias: a value meeting a `Never` a use of the alias gave (§4.6), directly or through another alias's body, or a call no function takes because an argument's type holds one;
  - `@OnUnmet{message: "…", note: "…"}` on a trait: a type that doesn't meet it, `note` optional;
  - `@MustUse{"…"}` on a struct declaration, not an extern one, or an enum declaration: a value of it left unused. It also makes the type's values must-use (§16), as the prelude's `Result` is (`@MustUse`, whose empty message words nothing).

  A hint's text names what a type parameter `P` of the declaration stands for where the diagnostic is reported as `{P}`, and the type not meeting a trait as `{Self}`; `{{` and `}}` write braces. A placeholder naming nothing else, or a `{` never closed, is a compile error at the annotation (5918). `@Warn`'s message is such a text too, naming nothing, since its function's type parameters stand for nothing at its uses. A hint changes only the wording: the diagnostic keeps its code, place and severity, and shows the compiler's own message, and the note, at the hinted declaration.

  ```ista
  @OnEmpty{"wants a String, given {T}"}
  type Strings<T> = match T:
      case String: T

  fn takes(x: Strings<Int>): ()        # takes(1): error 5001, "wants a String, given Int"
  ```
- **Read by the toolchain.** The boundary conversion, the `json` module and the test runner read annotations, and the compiler reads `lifetimes`' (§16).
- **Read by code.** The prelude's `annotation<A, S, K>()` gives the annotation of type `A` on the field `K` of the struct type `S`, and `annotation<A, S>()` the one on `S`'s declaration, a struct's or an enum's, or `none` where it carries none. `A` is a struct type; for a field's, `S` is a struct type, declared, anonymous or a type parameter with a shape condition (§8.6), and `K` one of `S`'s keys, typically a field loop's (§11.2), anything else a compile error at the call, as for any unmet condition (§8.1); for a declaration's, `S` is any type, one no declaration makes (a primitive, a union, an anonymous struct type) carrying none. The value is decided at compile time, per field loop pass and per instantiation, so it costs a constant: the annotation whose type, the declaration's type parameters given `S`'s arguments, is `A`, so `@Tag<T>` on `Box<T>` answers `annotation<Tag<Int>, Box<Int>>()`. An anonymous struct type carries none, every query of it giving `none`. An annotation may read the others its item carries, and another declaration's: a reader takes the one annotation it asks for and computes no other. One whose value needs that value itself first is a compile error at it (5961): read through `annotation`, directly, in a function its value calls or through another annotation coming back to it, or needed by the check of code its value runs, as a `@JsonName` whose value encodes the struct it names a field of. A function value of `annotation` gives what the call would. There is no other reflection: code that dispatches at run time (`any(T)`, §8.3) reads annotations through a trait whose witness, beside each type, calls `annotation` at its own type.

  ```ista
  struct Table { name: String }
  struct Column { name: String }

  @Table{"users"}
  struct User:
      @Column{"email_address"}
      email: String

      displayName: String

  fn columns<S: {}>() -> Array<String>:
      [for K in keyof S: annotation<Column, S, K>()?.name ?? K]   # ["displayName", "email_address"] for User
  ```

  `TypeName`, a prelude struct of one `String` field, is answered for every declared struct and enum by the compiler, never written: `annotation<TypeName, User>()` is `TypeName{"User"}`, the declaration's own name, with no module and no type arguments (`Box<Int>` gives `"Box"`). Writing `@TypeName` anywhere is a compile error (5903).
- **Read by conversion.** `annotations<X, S, K>()` gives every annotation on the field `K` of `S` whose type converts into the type `X` (§4.2, §8.3), as an `Array<X>` in the order written, and `annotations<X, S>()` those on `S`'s declaration; `[]` where none does. `X` is any type, and the conversion is the one every other position makes, each annotation converted as a value given where an `X` is expected: an `any` type reads by trait, one of a trait requiring nothing reads them all, so generic code works over annotations whose types it never names; a struct type reads those of that type, a union those of its members. An annotation that converts into several members of a union, none closer, is none of them, as a value given so is (5222), and none is left out silently: a compile error (5962), at the read where its type arguments are written there, else where the instantiation deciding them is made, naming the function instantiated, as an entry into an `any` type is judged (§8.3): a call's where it is written, a witness's where its value is put into an `any` type, a field default's where a literal leaves it the field. So `annotations<any(A) | any(B), S, K>()` is refused where the field carries an annotation whose type meets both. A trait isn't a type, so its bare name as `X` is the compile error it is anywhere (5019). `S` and `K` are `annotation`'s, and so is everything else: decided at compile time, per field loop pass and per instantiation, held by a top-level `const` where its type arguments name no type parameter, a declaration's annotations read with its type parameters given `S`'s arguments, an anonymous struct type's none, one whose value needs that value itself a cycle (5961), a function value of it giving what the call would. `TypeName` is written on no declaration, so it is never among them. A read converts each annotation it gives as code converts a value, so one given as an `any` type carries its witnesses in, each a generic function instantiated where the read's type arguments are decided, and refused there as any instantiation is (§8.1, §8.3). A witness may read annotations in turn: where that never ends, an annotation on `Grow<S>` of the type `Box<Grow<Array<S>>>` whose witness reads the annotations of what `Box` holds, each read needing another of a larger type, the first is refused as a function calling itself so is (§8.1); an annotation naming its own declaration with the same argument, or none, is read once.

  An annotation's type takes type arguments as any struct's does, checked where it is written, and a field of a type parameter's type takes a value of any type meeting its bound, the type argument inferred from it; each is found whatever its arguments:

  ```ista
  trait Refers { fn target(self: Self) -> String }

  struct References<R: {}, K in keyof(R)>
  fn target<R: {}, K in keyof(R)>(self: References<R, K>) -> String: K

  struct DefaultValue<T: Stringable> { value: T }

  struct Customer { id: Int }

  struct Order:
      @References<Customer, "id">      # "nope" for "id": error 5131, here
      @DefaultValue{0}                 # a DefaultValue<Int>
      customerId: Int

      @DefaultValue{"none"}            # a DefaultValue<String>
      note: String

  fn referring<S: {}>() -> Array<Int>:
      [for K in keyof S: annotations<any(Refers), S, K>().length()]   # [1, 0] for Order
  ```
