---
description: a throwaway spike of a type alias reduced by running an Ista function through today's ConstantEvaluator (rules 2, 3, 6 of the design) — what worked unchanged, where cycles crash or depend on order, where errors are lost, identity keys, the editor, no-runner behavior, the request shape and cost; read before planning or building the computed alias kind, its cycle rule or its diagnostics
status: active
applies_to: src/compiler/checker (wiring/program/program-type-rules.ts, types/type/computed, types/traits/conditions/known.ts, constructs/declarations/constants/checked-clean.ts, constructs/declarations/bodies), src/compiler/lowering/synthesized/side-programs, src/foundation/structures/memo/entries, src/stdlib/prelude
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [compile-time, types, spike, research, cycles, constants, editor]
---

# Spike: a type from a run

Built on a copy of this branch at `138e89eb81`, in `/private/tmp/claude-501/s/406181031551/scratchpad/spike-types/`
(`src` patched, `dist` built by `npx tsdown`; `git diff --cached` there is the whole spike: 259 lines, 9 files). Probes
are in its `t/`; each result below is from `node dist/cli/main.js check|run` there, or from `t/ed.mjs`, `t/ed2.mjs`,
`t/norunner.mjs` (a `Workspace` driven directly) and `t/perm.py` (every declaration order, and three two-module runs).
`SPIKE_TRACE=1` prints each reduction, `=2` every stand-in read with the entries running.

## Headline

- **It works with no change to the evaluator, the forms, lowering or the runtime.** The design's example checks, runs and
  rejects what it should; a generic body checks as `G: keyof(R)` does; rule 3's mapped value works; `Type.of` works.
- **A real cycle crashes or reports the wrong error, by which declaration is checked first.** The reduction's reads are
  entries, so the graph sees every edge; but the cycle closes at whichever table is re-entered, and `bodies` has no
  stand-in. This is the one hard problem.
- **Errors reported at the alias are lost** when the use is in another module: `ista check` says nothing and exits 0,
  the use typed as the error type. They must be carried by the error type and reported at the use.
- **The editor needs nothing new**: the reduction is an entry, and lowering reads the checker through entries.
- **Cost:** 60 structs of 15 fields, one use each: 0.90 s without, 1.38 s with (6.4 ms a reduction after the first).

## What was built

| Piece | Shortcut |
|---|---|
| Syntax | none: `type GeneratedOf<R: {}> = Computed<"generatedKeys", keyof(R)>`, with the prelude's `type Computed<F: String, B> = B`. The function is found by name in the alias's module; its type arguments are the alias's own; `B` is the bound |
| The type kind | none added: the unreduced use is a `MatchType` of the alias (`bodies/index.ts` `#aliasedType`), so all 21 switches treat it as a type `match` use. `TypeRules.matchType` branches on the alias (`program-type-rules.ts`) |
| Reduction | `wiring/program/spike-computed-aliases.ts`: an entries table `spike computed alias types`, keyed by the alias and its arguments' spelled keys, stand-in the error type. Open arguments (`openKeysIn`, `mentionsAnyVariable`, `awaitsInstantiation`) give the unreduced use back |
| The run | `checker.constantEvaluator.evaluate({ declaration: fn, typeArguments, witnesses: new Map() }, [], checkedClean)`, unchanged. `checkedCleanOf` takes the alias's name span in place of a constant |
| The bound | `known.ts` `knownByKind.match`: `{ within: bound }`, the bound substituted with the use's arguments |
| `Type` | a prelude enum, ordinary data: `Literal(value: String)`, `Union(members: Array<Type>)`, `Of(token: any(TypeToken))`, with `struct Token<T>` and `fn typeOf<T>() -> Type: Type.Of(Token<T>)`. The checker reads the result's form back into a `Type` (`#typeOf`, 25 lines) |

Not built: the bound checked at each reduction; a field of `Never` left out of a mapped struct; a real body owner for
the alias's call (so no witnesses: only `R: {}` and `K in keyof(R)` parameters); diagnostics at the use.

## 1. Re-entrancy

**Without a cycle, nothing asks for the type being resolved.** `t/a`, `t/gen`, `t/id`, `t/of`, `perm.py` scenarios `a`,
`c`, `f`, `g`: no stand-in is read in any order. The reduction is asked from inside `resolved types`, itself inside
`parameters`, `bodies` or `provisional bodies`; the evaluator then asks `item checks`, `bodies`, `context parameters`,
`expansion runs`, `noted checks` and the layouts, all as entries under the reduction's own.

- **`checkNoted` (the machinery doc's first open question):** it runs only the checks noted by entries the reduction
  read, never the whole module's. A neighbour naming `GeneratedOf<User>` that the function doesn't call is not reached
  (scenario `c`). In a real cycle it does read the running reduction (`spike computed alias types > noted checks`).
- **The callee must be checked before lowering starts.** A constant's initializer is checked first, so its callee's
  signature is. With no checked body for the alias's call, a callee whose context was a cycle's stand-in reached
  `lowering/calls/contexts.ts` `contextOf`: `Unreachable: A context is an anonymous struct once instantiated`. Asking
  `checkedClean.read(module, fn)` before `evaluate` removes it; a real alias body checked as a body would too.

**Each case tried** (one module; all 24 or 27 orders unless said):

| Case | Outcome |
|---|---|
| Function in the alias's module, use beside it | reduced, every order |
| Alias in the signature of a function the computing function does not call (concrete and generic) | reduced, every order |
| Alias in a struct field of a struct the function doesn't read; a constant of the alias's type | reduced, every order |
| Alias in the signature of a function it calls, concrete (`fn helper(x: GeneratedOf<User>?)`) | 18 orders: 5027 at the alias, and 5559 ("writes no 'using' clause") at both functions; **9 orders: crash**, `An entry of 'bodies' was reached again while it computed, and the table has no stand-in` |
| The same, generic (`helper<R>(x: GeneratedOf<R>?)`) | 5027 at the alias, every order |
| Alias named in the computing function's own body | 5027 at the alias, every order |
| Two aliases, each function naming the other's alias | 5027 at both, every order |
| Alias in a field of the struct whose annotations the function reads | 5027 at the alias and 5961 at the annotation, every order |
| The function reads a constant whose type is the alias | 18 orders: 5027 at the constant and the alias, 5559 at the function; **9 orders: the same crash** |

- **The crash's stack:** `item checks > bodies(generatedKeys) > provisional bodies > parameters(helper) > resolved types >
  spike computed alias types > expansion runs > reached calls > bodies(generatedKeys)`. The body of the computing
  function is being checked when a type it names asks for its own run. A constant never gets here: a body reads a
  constant's type, never its value.
- **A stand-in is never a wrong answer in what was tried**: every stand-in read ended in an error at the alias. What is
  wrong is the extra 5559s, the crash, and the lost reports of section 2.
- **No hang.** A function that loops ends at the fuel (5972), 190 ms.

## 2. Order-independence, and where the cycle error belongs

- **The entry graph sees the edge.** Every read the run makes of a body, a signature or a layout is an entry read under
  the reduction's entry, so Tarjan finds the component. Evidence: the stacks above; `reportMember` of the spike's table
  fires in every cyclic case that doesn't crash.
- **Order decides only which table is re-entered:** the reduction's own (stand-in, 5027), `parameters` or `context
  parameters` (their stand-ins, their own 5559 report), or `bodies` (none: crash).
- **With the crash caught and treated as a cycle** (`SPIKE_CATCH=1`: the reduction catches that `Unreachable`, reports
  5027, answers the error type), the three crashing or cyclic scenarios rerun give one outcome over all 27 runs each.
  So a `bodies` entry reached while running, answered as a cycle member, is enough for order-independence. The real
  form is a stand-in for `bodies`, or `checkedClean.read` asking `running(key)` first; not built.
- **Where the error must be raised: at each use, carried by the type.** The spike reports at the alias's name, in the
  alias's module, as a note of the reduction's entry. Then, alias in `lib`, use in `main`
  (`t/perm/b3-own-body-local-2`, `t/fail`):
  - `ista check lib.ista main.ista`: no output, exit 0; the use is the error type, so `a(1)` for a parameter of the
    alias's type is accepted. A panic (5970), spent fuel (5972) and "no evaluator" (5974) vanish the same way.
  - `ista run main.ista` reports them, in `lib`.
  - A reduction belongs to no module: `lib`'s own check never asks for `GeneratedOf<User>`. Type `match` already has
    the answer: an error type carrying its cause (`{ kind: 'error', unreduced: { use, cause } }`), reported by the
    `instantiates` check noted where the use is written. The design's "an error at the use" needs exactly that; new
    causes: cycle, panicked, out of fuel, refused, bound not met, unevaluated.
- **The misleading 5559s** come from the context tables finding the same cycle. A cycle holding a reduction should be
  reported once, as the reduction's.
- **The struct-field case is a cycle only by implementation.** `generatedKeys<User>` reads `User`'s keys and
  annotations, not its field types, but lowering lays `User` out whole. It is reported as 5961 on the annotation, which
  misleads. A struct holding a type computed from its own annotations is refused today; whether it should be is a
  design question.

## 3. Identity

- **Two uses fit each other**, in one module and across two (`t/id`): `take(give())`, an `Array<GeneratedOf<User>>` made in
  one and taken in the other, `Omit<User, GeneratedOf<User>>` against `Insert<User>` from the other module.
- **The reduced type has no identity of its own.** Its key is the result's (`="id"`); `GeneratedOf<Other>` takes a
  `GeneratedOf<User>` when both are `"id"`. The alias survives only as spelling (errors print `GeneratedOf<User>`).
- **The unreduced key** is the type `match` use's: `match:<the alias's identity number><its arguments' keys>`.
- **The reduction's entry key must be the arguments' canonical keys.** The spike used spelled keys, so
  `PatchValue<User, "name">` ran twice: once for `="name"`, once for `="name" as in[…]` (a mapped key's spelling).
- **Open `R`:** a generic body checks as with `G: keyof(R)` (`t/gen`, side by side): `String` and `keyof(R)` take it,
  `Int` refuses it, `R[GeneratedOf<R>]` is written, `insert<R>(row)` fits, `Array<GeneratedOf<R>> = [a, b]` fits.
  `GeneratedOf<Q>` does not take `GeneratedOf<R>`, nor `Omit<R, GeneratedOf<Q>>` an `Omit<R, GeneratedOf<R>>`.
- **5134 is not in the way** once the bound is known: `fn insert<R: {}>(row: Omit<R, GeneratedOf<R>>)` and
  `type Insert<R: {}> = Omit<R, GeneratedOf<R>>` both check. It was the missing bound, not `Omit`.
- **5419 is still in the way**, only where the difference is written out: `{ [F in keyof(R) - GeneratedOf<R>]: R[F] }`.
- **5144 applies to the computing function:** `fn outside<R: {}>() -> Type: Type.Literal("zzz")`, naming `R` nowhere
  else, is refused. Reasonable, but the message speaks of calls inferring it.

## 4. The editor

`t/ed.mjs` (alias and function in `lib`, use in `main`) and `t/ed2.mjs` (the 60 structs), a `Workspace` kept open:

| Edit | Next check |
|---|---|
| `@Generated` added to `name` | the type becomes `"id" \| "name"`; `main` gets 5013 "struct has no field 'name'" |
| `!= none` to `== none` in the function's body | the type becomes `"name"`; `main` gets 5014 and 5013 |
| a comment in `main` | reduction taken over, nothing lowered or run |
| a comment after the function in `lib` | reduction lowered again, the run taken from `constant runs` |
| 60 structs, one annotation added | all 60 reductions lowered again, 1 run; 370 ms against 55 ms for an edit of the same module without the alias |

- **Read-logging needed: none beyond what exists.** A constant's run logs nothing itself: `evaluate` runs inside the
  entry computing the constant's value, lowering asks the checker for each body, layout and annotation, and each ask is
  an entry read of that entry; the run is the `constant runs` entry, keyed by the Definition's hash. A reduction that
  is an entry gets the same for free. `checkedClean` also notes `constantRun` (module, span, item) for a build's used
  code; the spike passed the alias's span.
- **Every reduction depends on its function's whole module** (text mistakes, noted checks), so any edit there lowers
  every reduction again, about 5 ms each. Constants pay the same; with a library's function at 60 row types it is the
  recheck's main cost.
- **The entry's key held identity numbers**, which change when the module holding the struct is edited
  (`#9`, `#59`, `#64`), so the entry is never taken over after such an edit even where its reads would allow.

## 5. With no runner

- **A checker made without an evaluator** (`t/norunner.mjs`): one module, 5974 at the alias. Two modules: nothing
  reported, the use is the error type and accepts any value. The lost report of section 2.
- **A data module** can't name a user's alias at all (6010, "imports only from /std"), only one the std declares. The
  spike asked whether the *alias's* module is data, so it ran; the question belongs to the use.
- **Smallest sound behavior:** the reduction answers an error type carrying "not evaluated here" (no evaluator, or a
  use in a data module), reported at each use as section 2 says, and never a partial or bound-wide type. An open use
  stays opaque and needs no runner, so a generic library checks without one; only a closed use is an error.

## 6. The contract

- **Nothing was added to `evaluate`'s request or result.** The request is the function's instance with no arguments;
  the result is a `ConstantForm` of the function's result type, read by `result-forms.ts` as any value is. No new form
  kind, no side channel, no native.
- **A `Type` at run time is plain data**: an enum value. `Literal` holds a `String`; `Union` an `Array<Type>`; `Of` an
  `any` holding the fieldless `Token<T>`, so `T` travels as a run type in the side program's type table. Reading back,
  `result-forms.ts` gives the `any` form's `member` as a checker `Type`, whose argument is `T`. Checked: `typeOf<Never>()`,
  `typeOf<R[K]?>()` in a member-parameter function, `typeOf<Array<R>>()`, `typeOf<Map<String, R>?>()` (`t/of`).
- **An extern `Type` would have needed more**: a result of a type the std implements is refused (5973), so a form kind
  and a reader. Ordinary data avoids it; "made, never read into" then has to be kept by hiding the variants, not tried.
- **What the spike's request can't do:** close witnesses. `{ declaration, typeArguments, witnesses: new Map() }` is right
  only for parameters with no trait. A call's witnesses come from the checked call (`closedFunctionCall(call, closing)`),
  so the alias's call must be a checked body, closed per use by the use's arguments.
- **Proposed, one shape for both:**

  ```ts
  interface ComputeRequest {
    /** The body run whole, as an entry of no parameters: a constant's initializer, or an alias's call. */
    readonly owner: BodyOwner;
    /** How the owner's type parameters are closed: none for a constant, the use's arguments for an alias. */
    readonly closing: Closing; // substitution and witnesses
    readonly checkedClean: CheckedClean;
  }
  type Computed = { form: ConstantForm } | { failure: ConstantFailure } | { reachesMistake: true };
  ```

  The result stays a form. Turning a `Type`'s form into a checker `Type` is the checker's, one function beside the
  reduction, through the algebra's constructors; the evaluator never learns what a `Type` is. Rule 1 needs the same
  request with an empty closing, and `evaluate(instance, args)` with its argument forms goes.

## 7. Cost

`t/cost/`: 60 structs of 15 fields (one `@Generated`), each with `fn insertN(row: Omit<SN, …>)` and a call; five runs
each of `ista check`, wall time.

| Variant | Time |
|---|---|
| `Omit<SN, "id">` | 0.90 s |
| `Omit<SN, GeneratedOf<SN>>` | 1.35 to 1.43 s |
| one generic `insert<R>(row: Omit<R, GeneratedOf<R>>)` called at each | 1.38 to 1.44 s |

60 reductions take 425 ms in all: the first 45 ms, the rest 6.4 ms each (lower, hash, write JavaScript, run, read
back). The function is small; one reaching library code costs what `constants-profile.md` measured for a constant.

## 8. Surprises, and what didn't work

- **It ran on the first build.** `MatchType` carried the new kind through every switch; a sixth kind is mostly typing.
- **`checkedClean` before the first lowering matters** (section 1): the constant path gets it from checking the
  initializer, and nothing says so.
- **`bodies` has no stand-in**, and types that run code are the first thing able to re-enter one.
- **`ista check` and `ista run` disagree** on a diagnostic noted by an entry only another module read (section 2).
- **A `Never` field is not left out** of `Patch<User>`: 5014 "needs a value for 'id'". Rule 3 needs it in `mappedTypeOf`.
- **The bound is not checked** in the spike: `Outside<User>` gave `"zzz"` under `keyof(R)`, and a generic body then
  returned it as a `keyof(User)`. The check is what makes rule 3 of the design sound; it is one fit per reduction.
- **Not tried:** a function with trait-bounded parameters (witnesses); a reduction asked inside an overload probe that
  then fails; a use in a test module; `typeOf` of a function type or a live type; two checkers sharing `constant runs`.
- **Not determined:** whether a reduction is lowered again after an edit because of its key or its reads in each case;
  why `ista check` drops the note that `ista run` shows.
