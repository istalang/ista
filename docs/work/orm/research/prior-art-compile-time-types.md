---
description: "how other languages let user code compute types at compile time: inference through computed types, checking generics once or per use, staging and cycles, interpreter or compiled backend; read before designing compile-time functions"
status: active
applies_to: docs/proposals
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [research, compile-time, types, inference, macros]
---

# Compile-time type computation: what the sources say

**Method and gaps**
- I read the sources with `curl` piped to text, because WebFetch was blocked.
- "**Not sourced**" marks something I did not confirm. Do not rely on it without checking.

## Zig
Source: https://ziglang.org/documentation/master/
- **Types as values:** "types are first-class citizens… they can only be used in expressions which are known at compile-time". Generic types are functions returning types: "It's a function that returns an anonymous struct."
- **Checking:** "Compile-time parameters is how Zig implements generics. It is compile-time duck typing." A generic body is checked when analyzed with concrete arguments.
- **`anytype`:** "parameter types will be inferred when the function is called". `@TypeOf` computes dependent types.
- **Backward inference:** type parameters are passed explicitly (`comptime T: type`). A proposal for better generic inference was "Closed as not planned": https://github.com/ziglang/zig/issues/9260
- **Termination:** `@setEvalBranchQuota` raises the "maximum number of backwards branches… before giving up" (default 1000). "Functions called at compile-time are memoized", so `LinkedList(i32)` equals itself.
- **Execution:** "cause the compiler to interpret the function at compile-time".
- **Ordering and cycles:** top-level declarations are order-independent, resolved on demand, with dependency-loop errors.
  - The March 2026 type-resolution redesign made analysis lazier ("if the type is never initialized, then there's no need… to care what that type 'looks like'") and loop errors show each link: https://ziglang.org/devlog/2026/
- **Plans for the interpreter:** I found no design note on replacing it (**not sourced**).

## D
- **CTFE:** "All functions that execute in CTFE must first pass semantic checks for run time code generation." An infinite loop "may cause the compiler to hang". https://dlang.org/spec/function.html
- **Templates:** the body "must be syntactically correct even if never instantiated. Semantic analysis is not done until instantiation." https://dlang.org/spec/template.html
- **Inference:**
  - Deducible parameters "must appear in the type of at least one function parameter".
  - Deduction through an alias template fails: `alias A(T) = S!T; void f(T)(A!T)`, then `f(v); // error`.
- **String mixins:** each argument "is evaluated at compile time… representable as a string", then compiled. https://dlang.org/spec/statement.html

## Nim
Source: https://nim-lang.org/docs/manual.html
- **Ordering:** analysis goes top to bottom, "with compile-time code execution interleaved when necessary". Macros mean it "does not entirely proceed top to bottom".
- **VM limits:** compile-time code cannot use "methods, closure iterators, the cast operator, reference (pointer) types, FFI". The manual mentions `nimvm` for separate compile-time and runtime paths.
- **Macros:** "a special function that is executed at compile time" over ASTs. Parameters are `untyped`, `typed` or `typedesc`.
- **Generics:** open symbols are looked up at both definition and instantiation, so bodies are resolved per instantiation.
- **Inference limit:** "`var T` and `typedesc[T]` cannot be inferred in a generic instantiation".

## Scala 3 (and Scala 2)
**Match types**, https://docs.scala-lang.org/scala3/reference/new-types/match-types.html
- Reduction goes case by case. It moves to the next case only with a disjointness proof, "otherwise, do not reduce".
- **Checked once:** a `match` expression is typed against a match type only if both have the same cases and typed patterns equal to the type patterns. Otherwise a type argument stays "stuck… just an abstract type".
- **Upper bounds:** with `<: Tuple`, every instance "whether reducible or not, is known to be a subtype of Tuple".
- **Termination:** reuses subtyping cycle detection ("Recursion limit exceeded").
- **Key contrast:** "Match type reduction does not tighten the underlying constraint, whereas type family reduction does unify."
- A statement about inverting a match type is **not sourced**.

**Inline**, https://docs.scala-lang.org/scala3/reference/metaprogramming/inline.html
- `transparent inline`: "the return type… can be specialized to a more precise type upon expansion", so it "must be expanded during type checking". Other inlines expand after typing.
- Successive inlines are limited to 32 (`-Xmax-inlines`).

**Macros**, https://docs.scala-lang.org/scala3/reference/metaprogramming/macros.html
- **Staging level:** "the number of quotes minus the number of splices". "Local variables must be defined and used in the same staging level." Global definitions cross levels.
- **Generic types:** erased, so a `Type[T]` must be in scope at a higher level.
- **Execution:** to avoid a full interpreter, a top-level splice "must contain a single call to a compiled static method". The macro body runs as compiled code.
- **Same project:** calls to not-yet-compiled macros suspend the file, and cycles block compilation: https://docs.scala-lang.org/scala3/guides/macros/macros.html

**Derivation:** compiler-generated `Mirror` instances "provide information at the type level about the components and labelling of the type". https://docs.scala-lang.org/scala3/reference/contextual/derivation.html

**Scala 2 blackbox and whitebox**, https://docs.scala-lang.org/overviews/macros/blackbox-whitebox.html
- Blackbox results are ascribed to the declared type, which "makes it impossible for blackbox macros to influence type inference".
- Planned standardization covered blackbox only, "because they are easier to explain, specify and support".
- Scala 3 dropped Scala 2 macros. An official statement specifically about dropping whitebox is **not sourced**.

## Haskell (GHC)
**Type families**, https://downloads.haskell.org/ghc/latest/docs/users_guide/exts/type_families.html
- With a non-injective `Id t -> Id t`, `t` "appears only under type family applications and is thus ambiguous".
- `type family Id a = r | r -> a` lets `t` be inferred. It may cover only some arguments.
- **GHC verifies the annotation:**
  - A RHS that is itself a family application is rejected.
  - A bare-variable RHS is allowed only for a sole equation covering all patterns.
  - Injective variables must appear in injective positions.
  - Pairs of equations are checked too.
- **Termination:** `UndecidableInstances` lifts the restrictions and leaves termination to the programmer.
- **Paper:** the check is "easily seen to be incomplete", and soundness of one part is left "as future work". Improvement rules mirror functional dependencies. https://www.microsoft.com/en-us/research/wp-content/uploads/2016/07/injective-type-families-acm.pdf

**Functional dependencies:** `a -> b` means "a uniquely determines b"; several can express a one-to-one mapping. This drives "improvement". https://downloads.haskell.org/ghc/latest/docs/users_guide/exts/functional_dependencies.html

**Template Haskell**
- "You can only run a function at compile time if it is imported from another module… (It would make sense to do so, but it's hard to implement.)" https://downloads.haskell.org/ghc/9.4.8/docs/users_guide/exts/template_haskell.html
- Declaration splices split a module into declaration groups that "can refer to definitions within previous groups, but not later ones". https://downloads.haskell.org/ghc/latest/docs/users_guide/exts/template_haskell.html
- The same page says modules used in splices need object code or byte code before type-checking. Current docs phrase staging as levels.

## Lean 4
- **Phases:** meta code is brought in with `meta import`; "There is no meta-meta phase." Code usable in both phases "must be defined in a separate module and imported at both phases". https://lean-lang.org/doc/reference/latest/Source-Files-and-Modules/
- **Execution:** compile-time code runs through an interpreter, or native code if `precompileModules` is set. https://lean-lang.org/doc/reference/latest/Elaboration-and-Compilation/
- **Elaborators:** a term elaborator takes syntax and an optional expected type. It may throw `Except.postpone` when it "requires more information". https://leanprover-community.github.io/lean4-metaprogramming-book/main/07_elaboration.html
- **Instance search:** "Output parameters are ignored when checking whether an instance matches"; `semiOutParam`s are considered. It can get "stuck", is tabled against cycles, and has size limits. `default_instance` is tried as a fallback. https://lean-lang.org/doc/reference/latest/Type-Classes/Instance-Synthesis/
- **Unification hints:** `unif_hint` is user syntax declaring "if these constraints hold, then t₁ = t₂". https://raw.githubusercontent.com/leanprover/lean4/master/src/Init/NotationExtra.lean

## Idris 2
- **Types computed by functions:** `isSingleton : Bool -> Type`. Functions must be defined before use; "type checking can rely on how particular functions are defined (… only true of total functions)". https://idris2.readthedocs.io/en/latest/tutorial/typesfuns.html
- **Visibility:** only `public export` definitions can be used (reduced) by importers. https://idris2.readthedocs.io/en/latest/tutorial/modules.html
- **Stuck terms:** the unifier postpones hole applications and unifies them only when the hole is "invertible (i.e. it's a determining argument to a proof search where it is a constructor or something else invertible in each case)". https://github.com/idris-lang/Idris2/blob/main/src/Core/Unify.idr
- **Auto search:** `%hint` marks functions for `auto` implicit search. https://idris2.readthedocs.io/en/latest/tutorial/miscellany.html
- A docs statement on type-constructor injectivity is **not sourced**.

## TypeScript
- **Conditional types:** `infer` declares a variable matched structurally. Covariant candidates union, contravariant ones intersect. A conditional type that depends on type variables is "deferred". https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-8.html
- **Reversing mapped types:** unwrapping inference "only works on homomorphic mapped types". https://www.typescriptlang.org/docs/handbook/advanced-types.html
- **Implementation**, https://raw.githubusercontent.com/microsoft/TypeScript/release-5.8/src/compiler/checker.ts
  - `inferToMappedType` is skipped when there is an `as` clause (`!nameType`).
  - `inferReverseMappedType` infers each property from the template, caches, has a deep-nesting guard and falls back to `unknown`.
  - Sources must be "partially inferable" (not only context-sensitive functions).
- **Partial key sets:** `Pick<T,K>`-like forms: https://github.com/microsoft/TypeScript/pull/29787

## Rust
- **Proc macros:** must live in a `proc-macro` crate and "may not be used from the crate where they are defined". The stated-reason part (staging) is **not sourced**. https://doc.rust-lang.org/reference/procedural-macros.html
- **Const evaluation:** done by an interpreter, "a virtual machine for executing MIR without compiling to machine code". https://rustc-dev-guide.rust-lang.org/const-eval/interpret.html
- **Const generics:** in types, a const parameter may only be used alone (`N`), not inside an expression such as `N + 1`. https://doc.rust-lang.org/reference/items/generics.html
- **Projections:** an alias containing inference variables is "ambiguous" (`<_ as Iterator>::Item`); one that can never normalize is "rigid". https://rustc-dev-guide.rust-lang.org/normalization.html. That rustc never inverts a projection is **not sourced**.

## Staging references
- **Racket:** each binding exists at an integer phase level, and phases "cannot communicate in any way other than via the protocol of macro expansion". https://docs.racket-lang.org/guide/phases.html
- **MetaOCaml:** "A well-typed MetaOCaml program generates only well-scoped and well-typed programs", so generators are checked once. https://okmij.org/ftp/ML/MetaOCaml.html
- **Terra:** specialization is eager, "typechecking and linking lazily (only when a function is called…)". https://terralang.org/pldi071-devito.pdf
- **Julia generated functions:** expanded "when the types of the arguments are known", must be "completely pure", and are compiled per type combination. https://docs.julialang.org/en/v1/manual/metaprogramming/
- **Swift macros:**
  - Arguments "are fully type-checked before the macro implementation is invoked", but the macro gets only source.
  - The expansion is type-checked against the declared result type.
  - Not expanding during type inference is an explicit goal.
  - https://github.com/swiftlang/swift-evolution/blob/main/proposals/0382-expression-macros.md
  - Implementations are sandboxed and see only the macro's own AST: https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/LanguageGuide/Macros.md

## Synthesis: ways user-defined type computation keeps inference
Links are in the sections above.

| Technique | Where | Known limits |
|---|---|---|
| Injectivity declaration, verified | GHC `r -> a` | Conservative and incomplete; restricted RHS shapes |
| Declared two-way or multi-way determination | GHC fundeps | Instances must stay consistent with them; a class-level relation, not a function you can call |
| Reverse-mapped inference for structure-preserving maps | TS homomorphic mapped types | Lost with `as`; `unknown` fallback; depth guard |
| Pattern matching with `infer` (decomposes a known type) | TS conditional types | Deferred while generic; matches forward and does not invert the alias |
| Upper bound on an opaque or stuck result | Scala 3 match types | Gives subtyping only; does not solve arguments |
| Checking a generic body against the type function case by case | Scala 3 dependent match typing | Cases must mirror exactly |
| Out-params | Lean `outParam`, `semiOutParam` | One direction: inputs determine outputs |
| Default instances | Lean `default_instance` | A fallback by priority, not inversion |
| User-declared unification hints | Lean `unif_hint` | Only fire on the declared shapes |
| Defer stuck constraints | Lean `postpone`, Idris postponement | Helps only if something else solves the variable |
| Determining-argument invertibility | Idris proof search | Needs a constructor or invertible head in each case |
| Expected type flows into elaboration | Lean term elaborators, Scala `transparent` | The expected type is optional; `transparent` forces expansion during typing |
| Declared signature, expansion checked afterwards | Swift macros, Scala 2 blackbox | Keeps inference predictable; the computation cannot refine types |

**Declared inverses** (the user supplies the reverse function): I found no primary source for this as a general feature. The closest are Lean unification hints and paired fundeps.

**Reversible by construction** (relational definitions): the closest sourced cases are fundeps and Lean or Idris instance and auto search.
