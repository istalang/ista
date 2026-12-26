---
description: how compile-time evaluation works today end to end (the constant walk, forms, side programs), how much of it is a second evaluator, what else the compiler decides by hand, how checking, lowering and running interleave, and what stands between today's pipeline and types computed by running Ista functions; read before designing compile-time functions over types, macros, or changing how constants are computed
status: active
applies_to: docs/spec (§5.1, §5.5, §11.1, §11.2, §4.6), src/compiler/checker (rules/computation, surface/declared/constants, constructs/declarations/constants, rules/annotations), src/compiler/lowering (synthesized/side-programs, tables/constants, tables/std, flow/field-loops), src/runtime/host/side-program.ts, src/foundation/structures/memo/entries
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [orm, research, constants, compile-time, side-programs, staging, macros, types]
---

# Compile-time machinery: what runs, what is walked, and where a type-computing function could stand

Read at `017343408b` (branch `feat/orm`). No source was changed. Probes are in
`/private/tmp/claude-501/s/406181031551/scratchpad/ctm/` (`a1.ista`, `b1.ista`, `b2.ista`), run with `node dist/cli/main.js check`.
Line counts are `wc -l` of non-test files; "code" leaves out comments, blank lines and imports.
Builds on `type-level-annotations.md` and `constants-profile.md`; `macros.md` holds the earlier macro spike.

## Headline

- **Two mechanisms compute a constant.** A walk over the checked tree (`rules/computation/`, 1,196 lines, 794 code) builds a
  `ConstantForm`; it hands every call of an ordinary function to a side program (lowered, emitted as JavaScript, run, read back:
  525 lines in lowering, 44 in the runtime).
- **The walk is a constructor evaluator, not an interpreter of code.** It handles literals, names, constructors, collections,
  lambdas as values and implicit conversions. It refuses every operator, `if`, `match`, field read, index and block (5026).
  `const x = 1 + 2` is an error today; `const y = add(1, 2)` runs.
- **What it duplicates of lowering** is construction: argument binding, field defaults, implicit conversions (225 code lines
  mirroring `lowering/functions/fits/`, 900 lines), putting a value into an `any`, closing a named function.
  `==` and map keys are shared, not duplicated (`ValueSemantics`, one class, two representations).
- **There are no fixed layers.** The checker is a demand-driven table of entries with cycle detection
  (`foundation/structures/memo/entries/`); lowering asks it for each body as it reaches it. Order emerges from who asks; a cycle
  is 5027 (constants) or 5961 (annotations). A function used at compile time may sit in the same module as its use.
- **Code can exist for a function** as soon as the program is loaded and bound, its item checks clean, and everything it
  reaches does. Nothing needs the rest of its module checked.
- **What stops a type from being computed by a function** is not staging. It is: no value represents a type (no form kind, no
  std type, no reflection native); a type over an open parameter can't run (5977), so a new opaque computed type kind is needed;
  a function whose signature or reach names the type it computes is a cycle; and cost (0.02 to 0.1 s per call that reaches
  generic library code).
- **The real bottom layer for reflection today is lowering's per-instance specialization**, not natives: field loop passes,
  `annotation<A, S, K>()`, `keyof`, literal type values. Natives see types only as `NativeContext.signature` and `types`.

## 1. A global constant, end to end

### 1.1 Entry and tables

`checker/constructs/declarations/constants/constants.ts`, class `ConstantChecks`, holds four entry tables:

| Table | Key → answer | Read by |
|---|---|---|
| `constants` | declaration → `{ type, bindings }` | every body naming the constant (`constantTypeNamed`) |
| `constant values` | declaration → `ConstantForm \| undefined` | `constantOf`, `constantNamed` |
| `constant bodies` | the initializer's checking, two passes (`BodyPasses`) | both above, and lowering for lambdas (`bodyOf`) |
| `named values` | a name checked as a value of its own | `typeof` |

The banner states the split that keeps checking from running code: "A constant's type and its value are entries apart: a body
reading a constant checks against its type alone (`constantTypeNamed`), so checking a body never computes a value, whose calls
run at build time".

`#computed` calls `computeConstant(declaration.initializer, scope)` with `calls` set by `#callsIn`:
`{ kind: 'data' }` for a data module (`package.ista`), else `{ kind: 'run', run }`. An annotation passes `{ kind: 'refused' }`
(`rules/annotations/value.ts:23`).

### 1.2 What the walk computes itself

`rules/computation/index.ts`, `Computation.#own`, one `switch` on `node.kind`:

| Node kind | What the walk does |
|---|---|
| `IntegerLiteral`, `FloatLiteral`, `StringLiteral`, `BooleanLiteral`, `NoneLiteral`, `DurationLiteral` | `literalForm(node, type)` |
| `Parenthesized`, `Upcast` | the inner expression |
| `Unary` | only a signed number (`signedNumberOf`); any other unary is refused |
| `Identifier`, `MemberAccess` | a fieldless variant, a function named as a value (`namedFunction`), another constant (`valueNamed`), or a type named as a value (a fieldless struct, a member parameter's literal) |
| `TypeApplication` | the same, with type arguments |
| `Call` | `annotationCall` (the prelude's `annotation`), else `variantCall`: a variant constructor is built here; **any other function goes to `functionCall`** (1.4) |
| `StructLiteral` | `structForm`: each field's value, spread of a computed struct, or default; a comprehension is refused |
| `Tuple`, `ArrayLiteral`, `MapLiteral` | elements; a spread only of a computed array or map; map entries through `formSemantics.mapOf` |
| `Lambda` | a function form when `captures.length === 0`, else refused |
| sugars (`isSugar`: `ChainedComparison`, `IsNot`, `Range`, `RegexLiteral`, `TemplateLiteral`, `Unwrap`) | the core tree checking desugared them to (`body.coreOf`) |
| anything else | `default: return refused(node)` |

After each node, `#fitted` applies the implicit conversions checking recorded there (`body.fitsAt`), through `forms.ts`
`fittedBy`. A conversion only the runtime makes (`split`) is refused.

Field defaults: `#default` and `#defaultValue` compute an omitted field's default by starting a nested `Computation` in the
declaration's module, with the constructor's substitution and the earlier fields as named values.

**Refused (5026), confirmed by `a1.ista`:**

| Written | Result |
|---|---|
| `const x = 1 + 2` | 5026 |
| `const u = "a" + "b"` | 5026 |
| `const v = if true: 1 else: 2` | 5026 |
| `const q = (1, 2).0` | 5026 |
| `const pa = p.a` (`p` a constant) | 5026 ("a value's field needs the runtime", `#named`) |
| `const neg = not true` | 5026 |
| `const cmp = 1 == 1` | 5026, and warning 5421 (decided by types) |
| `const y = add(1, 2)` | computed, by a side program |
| `` const t = `a${1}b` `` | computed: the template desugars to the prelude's `join(...)`, a call, so it runs |
| `const w = [1, 2].length()` | computed: an extern's call runs as any call |
| `const z = -3` | computed by the walk |

Also refused by the walk: `Binary`, `Index`, `Match`, `If`, blocks, `await`, struct comprehensions, a lambda with captures, a
receiver reached through an optional chain, a context parameter, a requirement left to run-time dispatch.

The message is built from what the owner allows (`computedValues`): "literals, lambdas, named functions, other constants, calls
of unmarked functions, `annotation` calls, and tuples, structs, enum variants, arrays and maps built from them".

### 1.3 Forms

`surface/declared/constants/constant-form.ts`. A `ConstantForm` is the checker's representation of a computed value, typed by
checker `Type`s, not by table indexes:

- `primitive` (`null | boolean | string | bigint | number`), `decimal`
- `struct { type, fields }`, `variant { type, name, fields }`, fields in layout order
- `tuple`, `array`, `map`
- `member { holder: UnionType, member, value }`, `any { holder: AnyType, member, value }`
- `function { code }`, `ConstantCode` being `lambda { lambda, owner }`, `named { instance, binding }` or `converted { from, to, value }`

The banner: "what the checker hands lowering for a top-level constant or a duration literal, so lowering only maps types to
table indexes".

Consumers (every non-test file naming `ConstantForm`):

| Consumer | Use |
|---|---|
| `lowering/tables/constants.ts` `constantValue` (133 lines) | form → persisted `Value`; the one writer |
| `lowering/synthesized/side-programs/result-forms.ts` (255 lines) | `Value` → form, "the inverse of lowering a form into a persisted value" |
| `lowering/synthesized/side-programs/side-calls.ts` | a call's arguments are forms, written as constants |
| `checker/surface/flow/flow-ir.ts` `Computation { kind: 'constant', form }` | every literal and decided condition in a function body is a form the flow carries |
| `lowering/flow/operations.ts`, `flow/annotation-values.ts` | `annotation` calls and constants in code |
| `checker/rules/annotations/` (`CheckedAnnotation.form`) | annotation values, read by the checker's own rules (lifetimes' `@Holds`, `@HoldsAlive`, `@Warn`, `@OnEmpty`), by lowering's layouts (`type-table/layouts.ts:235`) and function entries (`tables/tables.ts:253`) |
| `lowering/synthesized/boundary/` (`constant-places.ts`, `program-interface/constant-export.ts`, `starts/held-functions.ts`) | the program interface, starts of functions a constant holds |
| `surface/declared/constants/constant-data.ts` `dataOf`, `compile.ts:429` | a constant as plain data for tooling (`--const`, `package.ista`) |
| `surface/declared/constants/form-types.ts` | the types a form names, substituted or laid out |

`formSemantics` (in `constant-form.ts`) is `new ValueSemantics<ConstantForm>(...)`: `==` and map keys over forms "by the rules
the runtime's values follow too (foundation/language/values/index.ts)". The runtime's is `definition/values/equality.ts:43`, a
second instance of the same class.

### 1.4 A call: from the walk to a side program and back

1. **Judged** in `rules/computation/calls.ts` `functionCall`. Refused before running:
   - `calls.kind === 'refused'` (annotation) → `annotationNotConstant`, reported by `rules/annotations/value.ts`;
   - `'data'` → 5975;
   - a marked callee or a result of live or ista data → `unknown` (the kind rules report it);
   - a result that may hold a future or a shared struct (`holdsInstanceValue`) → 5976;
   - type arguments still open (`openKeysIn`) → 5977.
2. **Arguments** are computed by the walk as a constructor's are: `constructors.ts` `boundForms` (receiver, written arguments,
   rest gathered, defaults computed in the callee's scope). The call is closed where written (`closedFunctionCall`).
3. **Handed over** through the seam `ConstantEvaluator.evaluate(instance, args, checkedClean)`
   (`surface/declared/constants/constant-evaluator.ts`), which the checker owns and `compile.ts` `checkerOf` fills with
   `constantEvaluatorOf(runner)`. No evaluator → 5974.
4. **Lowered** (`lowering/synthesized/side-programs/constant-evaluator.ts`): `lowerSideProgram(checker, request, { fold: false,
   checkedClean })` makes new tables (`tablesOf`), lists one start, `side call 0`, and lowers everything it reaches
   (`lowerReached`). The start's entry is synthesized (`side-calls.ts` `sideCallEntry`): no parameters; each argument is
   `code.constant(constantValue(code, form), ...)`; then `code.call(callee, values)`; `code.return`.
   **So arguments enter the program as constants baked into its Definition**, never passed at run time.
5. **Checked clean as it goes** (`checked-clean.ts`): before lowering names a declaration or reads a body, it asks the checker;
   `read` runs `checker.checkItem(declaring, item)` for a function's whole top-level item, then the noted checks of the two
   modules. A mistake throws `LoweredMistake`, the call runs nothing (`{ reachesMistake: true }`), and the constant reports
   nothing more.
6. **Memoized**: `runs.get(requestKey(program.definition), program)`, a checker entries table named `constant runs`, keyed by
   the hash of the Definition's bytes (line starts cut after the last cited offset).
7. **Run** (`runtime/host/side-program.ts` `sideProgramRunner`): `compiledInProcess(definition)` (the JavaScript codegen and
   `new Function`), then `startLiveNow(keyed, binding, { function: key, budget: { fuel } }, live).end`.
8. **Read back** (`result-forms.ts` `resultForm`): the result `Value` is read by the call's result type, laid out. Struct and
   variant fields by the checker's declared fields; union and `any` members by the side program's own tables; a closure by the
   entry its function number names (`loweredByNumber`): a named instance, a constant's own capture-free lambda, or a wrapping
   entry of a converted function.

**Natives bound and refused.** The runner is given `stdNatives` by the composition root (`cli/compile-entry.ts:200`,
`documentation/index.ts:95`, the test kit). Nothing is unbound; four capabilities are refused where reached:
`const refusing: Refusing = new Set(['clock', 'random', 'log', 'host'])`. "Refused where the capability is reached, never by a
mark on the code" (`run/executions/refused-capabilities.ts`). Time-zone data and `runtime.version()` are allowed (§5.1).

**Fuel.** `defaultSideFuel = 50_000_000` ("about a second"), raised by `--constant-fuel`.

**Failures**, each a diagnostic at the call (`constants.ts` `failureDiagnostic`, `refusalDiagnostic`; `b2.ista` confirms the
first four):

| Code | Cause |
|---|---|
| 5970 | the call panicked (message and trace) |
| 5971 | a refused capability, named |
| 5972 | out of fuel |
| 5973 | a result no form holds: "a lambda the call made", "a shared value", "a function only the std's code refers to", a value of a type a host or the std implements (but `Decimal`) |
| 5974 | no evaluator |
| 5975 | data module |
| 5976 | result type holds a future or a shared struct |
| 5977 | open type arguments |

## 2. Is the walk a second interpreter?

### 2.1 Sizes

| Part | Files | Lines | Code |
|---|---|---|---|
| **The walk**, `checker/rules/computation/` | 7 | 1,196 | 794 |
| of it, implicit conversions (`forms.ts`) | 1 | 328 | 225 |
| of it, judging a call (`calls.ts`), needed by any design | 1 | 85 | 44 |
| The form model, `surface/declared/constants/` (form, types, data, literals) | 4 | 604 | 428 |
| The constants unit (`constants.ts`) | 1 | 372 | 238 |
| **The side path in lowering**, `synthesized/side-programs/` | 4 | 525 | 342 |
| of it, reading a result back (`result-forms.ts`) | 1 | 255 | 190 |
| `checked-clean.ts` | 1 | 123 | 74 |
| The runner, its seam, refusals | 3 | 110 | 40 |
| form → value (`lowering/tables/constants.ts`) | 1 | 133 | 77 |

The walk is about 2.3 times the side path. The side path is small because it reuses all of lowering, codegen and the runtime.

### 2.2 What is implemented twice

| Semantics | In the walk | In compile-and-run | Same code? |
|---|---|---|---|
| Implicit conversions (numeric, tupled, anonymous struct, parts, async/context function, `any`) | `forms.ts` `convertedForm`, `partsForm`, `recordForm`, `collectionForm` | `lowering/functions/fits/` (5 files, 900 lines) | No. Both read `conversionParts` and `checker.fitOf`, each applies them to its own representation. The banner: "as lowering converts a value" |
| A value put into an `any` | `forms.ts` `heldForm`, "the one place that decides what it holds, as the run does (lowering/values/into-any.ts)" | `lowering/values/into-any.ts` (29 lines) | No |
| Binding arguments, rest, defaults | `constructors.ts` `boundForms` | `lowering/calls/emit-call.ts` (321), `functions/frame-variables.ts` (289) | No |
| Field defaults | `index.ts` `#default`, `#defaultValue` (nested walk) | the entry's prologue (`frame-variables.ts`, `built-entries.ts`) | No |
| Struct and variant construction, layout order | `constructors.ts` `structForm`, `laidOutVariant` | `make` operations in the flow | No; both call `laidOut` |
| Array and map literals, spreads | `#array`, `#map`, `spread`, `itemsOf` | flow `make`, runtime natives | No |
| A named function as a value, a requirement closed to its witness | `named-functions.ts` | `lowering/flow/operations.ts` (the banner cites it) | No; both call `closedInside`, `dispatchedWitnesses` |
| `==`, map keys | `formSemantics` | `definition/values/equality.ts` | **Yes**: one `ValueSemantics` class over two views |
| `annotation<A, S, K>()` | `annotation-calls.ts` | `lowering/flow/annotation-values.ts` | **Yes**: both call `annotationForm` |
| Lambdas | a form naming the syntax node | a nested entry | No evaluation in the walk; only naming |

So: the walk evaluates no *code* (no operator, branch, loop or call), but it re-implements *value construction and
conversion*, about 750 code lines whose rules lowering also holds. Each banner in `rules/computation/` names the lowering file
it must agree with; that agreement is by convention, not by shared code.

### 2.3 Every constant expression through compile-and-run

**What exists to build on:**

- A flow can be built of an expression: `CheckedBody.flowOf(root: Block | Expression, checker)`.
- Lowering already lowers an initializer as an entry: `BodyOwner` includes `{ kind: 'contextConstant', declaration }`
  (`ista const`, §7.1), and constants own their lambdas' entries (`ConstantClosureOwner`).
- A side call's start takes no parameters, so "run this constant's initializer" is a side program of one synthesized entry.
- `result-forms.ts` already reads back a lambda whose owner is a constant, an annotation or defaults (`isConstantOwner`), so
  lambdas written in an initializer survive the round trip. A lambda made inside a called function still does not.

**What the walk would shrink to:** judging what may run (`calls.ts`'s rules, applied to the initializer), reading the result
(`result-forms.ts`), and reporting. `forms.ts`, `constructors.ts`, `named-functions.ts` and most of `index.ts` (about 700 code
lines) would go. Operators, `if`, `match`, field reads and indexes would become legal in constants with no new evaluator, since
they are calls and flow the lowering already writes.

**What still needs forms without running:**

| Need | Why it can't run |
|---|---|
| Literals and decided conditions in every function body | the flow IR's `constant` operation carries a form; lowering needs it to write the code that would compute anything else |
| Annotation values | read by the checker's own rules while it checks (lifetimes' `@Holds` and `@HoldsAlive` in `rules/lifetimes/type-facts/externs.ts`, `@Warn`, `@MustUse`, `@OnEmpty`, placement), and by lowering as it lays out every type (`layouts.ts:235`) and every function entry (`tables.ts:253`). Running an annotation needs lowering, lowering needs the annotations of all it lowers: the prelude's `@HoldsAlive` on `put` would need a program that uses the prelude. This regress is the reason behind "Annotations stay call-free (D3)" in the orm-foundations design, though the code states another: "its value is one for every instantiation it annotates" |
| Arguments of a side call | they are forms baked in as constants; with whole-initializer runs they are no longer needed apart from the result |
| Data modules (`package.ista`, §13.2) | "read as data, without running code" |
| A checker with no runner | 5974; a tool that only reads a program |
| The inverse reading | a result is still a form: the interface, starts, `dataOf`, hover all read forms |

So forms stay; a small literal-and-constructor reader for annotations and data modules stays too, unless annotations are given
a staging rule of their own. That remainder is the walk minus calls, which is the walk today. **The saving of "everything
through compile-and-run" is therefore real only if annotations keep using the walk and constants stop**, at which point both
exist and must agree, or if annotations are restricted further (literals and constructors only, no conversions).

**What would break or cost:**

- **Cost per constant.** A trivial call costs under 1 ms (`constants-profile.md`: 960 timed). A program per constant has a
  fixed cost in new tables (`tablesOf`), `finish`, hashing, `new Function`. The repo's own counts: 17 top-level constants in
  the std, 126 in `examples/`; 96 annotations in the std, 161 in `examples/`. At 1 ms each that is noise. The cost is in what a
  constant reaches: 23 to 96 ms per ORM call, of which 95% is compiling the same library functions again (the profile's main
  cause, fixes D to F).
- **Cycles.** A constant read by code its own initializer runs is 5027 today through a call; the same holds for an initializer
  run whole. Nothing new.
- **Constants needed before lowering can run.** None today: a body checks against a constant's *type* alone. A constant's type
  comes from checking its initializer, never from its value. This holds as long as no type reads a value.
- **Error reach.** Today a mistake inside a literal initializer is local. Run whole, an initializer joins the `checkedClean`
  regime: a mistake anywhere it reaches stops it silently.
- **Editor.** Each edit of an initializer lowers and hashes a program, where the walk costs microseconds.

## 3. Other things the compiler decides at compile time by hand

| What | Where | Lines | Evaluation of code, or reasoning over types? |
|---|---|---|---|
| **Conditions decided by types** (§11.1) | `checker/constructs/expressions/operators/decided-conditions.ts` (257), `constructs/patterns/equality.ts` (244), `surface/body/decisions.ts` (56), `wiring/body/facts/instantiated-decisions.ts` (43), `decidedBy` in `constructs/narrowing/` (1,540 for all narrowing) | ~600 | Types. It composes `not`, `and`, `or` over outcomes, which is a three-valued evaluation of boolean structure, but its leaves are type facts ("a route on which what is learned holds no value never runs"), never values. Decided again per instantiation |
| **Field loop passes** (§11.2), checking | `checker/constructs/loops/field-passes.ts` (141), `checker/contexts/passes/` (564) | ~700 | Types: the body is checked once per field, `key` a literal type |
| **Field loops**, lowering | `lowering/flow/field-loops/` (753) | 753 | Code generation: unrolls per pass, then re-rolls passes that are alike into a run-time loop. Compile-time specialization, no evaluation |
| **Type `match` reduction** (§4.6) | `checker/resolution/type-matches/` (623), written forms in `types/written/matches/` (427) | ~1,050 | Types. An interpreter of a small type-level language: first matching case, distribution over unions, recursion, a budget, cycle verdicts kept by type key |
| **Mapped types, `keyof`, `S[K]`, key differences** (§5.2) | `types/traits/fields/` (879), `types/type/computed/` (228), `types/written/keys/` (622), `wiring/program/program-type-rules.ts` (398) | ~2,100 | Types. Reduced when inputs are solved, opaque otherwise |
| **Type conditions, emptiness** (§8.5) | `types/conditions/` (1,441), `types/algebra/emptiness/` | ~2,400 | Types |
| **Literal types**, numeric literal fitting | `types/type/literals.ts` (72), `types/fitting/fit/numeric/`, `literal-forms.ts` (48) | small | Values of literals only: range checks, `Int` literal to `Float` or `Decimal` (`numericForm`) |
| **`annotation<A, S, K>()`** | `surface/declared/annotations/annotation-answers.ts` (200), `lowering/flow/annotation-values.ts` (38) | 238 | A lookup decided by type arguments, per instance and per loop pass; written into code as a constant |
| **`typeValue`** | flow `Computation { kind: 'typeValue' }`, `lowering/flow/operations.ts:97` | small | The one value a type holds (a member parameter's literal, a loop key), per instance |
| **Field defaults in constants** | `rules/computation/index.ts` `#default` | ~70 | Evaluation by the walk (2.2) |
| **Desugaring** (templates, ranges, regex, chained comparisons, `is not`, unwrap) | `checker/constructs/desugaring/` (779) | 779 | Syntax to syntax. Nothing is folded: a template of literals still becomes a `join` call, which a constant then runs |
| **Folding** | `lowering/tables/folding/` (877) | 877 | Not constant folding: it shares generic instances whose code differs only in a dictionary |
| **Optimizer** | `compiler/optimizer/` (760) | 760 | No constant folding either: coalescing, dead code, jumps, releases |
| **Exhaustiveness** | `*exhaust*` files | 1,426 | Types |

Nothing outside `rules/computation/` evaluates Ista expressions to values. The other large hand-written deciders are all
reasoning over types; the biggest "interpreter" among them is type `match` reduction with mapped types and keys, about 3,000
lines, which is the part a type-computing function would overlap.

## 4. Staging as it exists

### 4.1 Order of phases

`docs/arch/architecture.md`, Pipeline: load (scan, parse, resolve imports) → `Program`, an immutable snapshot of the whole
module graph → bind → check → lower → optimize → codegen → run. From a `Program` on, `compiler/compile.ts` "alone knows the
phase order".

Loading and binding are whole-program and eager. From checking on, **nothing is ordered by module or by layer**:

- **The checker is demand-driven.** Every result is an entry of a table, computed on first ask, logging what it read
  (`foundation/structures/memo/entries/index.ts`). `diagnoseModule` checks the root package's modules whole; "A dependency's or
  the std's are checked whole by their own package's check or tests … here, only the code the modules checked whole use".
- **Lowering drives checking.** `lowering/checked-reading.ts`: "What a lowering of code not checked whole beforehand reads of
  the checker and names entries by, checking as it goes". `cleanCodeOnly` wraps `declared.bodyOf(owner)`, which checks that
  body then.
- **Running happens inside checking.** `definition/run/side-programs.ts`: "the checker runs it while it checks, which is
  synchronous". So one constant's value entry contains: check its initializer → walk → lower the callee and its reach
  (checking each body) → codegen → run → read back.

The orm-foundations design (`docs/work/done/orm-foundations/design.md`, in the main checkout) states the grain: "Called code
is checked as lowering reaches it … at the grain of functions and the constants they read, never whole modules:
`const rules = rules<Leave>()` with `rules` declared beside it in one module is no cycle."

### 4.2 The prelude and the std

- **Source:** `stdlib/std-sources.ts` lists each module with its embedded text; `stdlib-loader.ts` is the `ModuleLoader`
  (`/std/<name>`). They are modules of the `Program` like any other, parsed at load. The prelude is visible without import by
  its role.
- **Checked:** lazily, item by item, as user code or lowering reaches them. Never whole in a user's check.
- **Lowered:** per program, but kept per process. `lowering/tables/std/std-lowering.ts`: "The std's entries, lowered once per
  process: after a program is lowered, the entries in it only the std decides are kept, and a later program over the same std
  takes them over". Keyed by the std modules' ids and text digests, and by whether the build is a test build.
  `kept-entries.ts`: programs "take them over in place of checking and lowering their bodies again".
- **Limit:** only "an entry lowered from a std module whose key spells nothing but the std's" is kept. A std function at a user
  type (`map<Field, TableColumn>`) is lowered again in every side program (the profile's cause D).
- **Not kept between processes.** Nothing compiled is written to disk for reuse.
- **Emitted JavaScript is not kept at all** between side programs (the profile's cause E).

### 4.3 What the prelude's own declarations stand on

| Prelude declaration | Stands on |
|---|---|
| `type Pick<S: {}, K: keyof(S)> = { [F in K]: S[F] }`, `type Omit<S: {}, K: String> = { [F in keyof(S) - K]: S[F] }` | Built-in computed types: mapped type, `keyof`, field type, key difference. Plain aliases; no compiler knowledge of the names |
| `fn annotation<A: {}, S: {}, K in keyof(S)>() -> A?: annotation<A, S, K>()` | A well-known function (`foundation/language/well-known/index.ts`); its body calls itself and the compiler replaces every call with the value. `struct TypeName`: "The compiler answers it" |
| `extern struct Bool`, `None`, `Unit`, `Never`, `Array<gives T>`, `Map<K, gives V>`, `Live`, `Ista`, `Fn<…>`, `Caller`, `Tethered`, `Disposing` (12 in the prelude); `Int`, `Float` in `math`, `String` in `strings` | The runtime's representations; `Fn` is resolved to a built function type |
| The operator traits (`Addable`, `Comparable`, `Indexable`, `Iterable`, `Stringable`, …) | The compiler names them by role to desugar operators into calls (`op_add`, `op_compare`, `iterate`, `toString`) |
| `Sendable`, `Inert`, `DataKind<M>`, `Disposable` | Derived by the checker (`types/traits/derived/`) |
| `extern fn op_add(left: Int, right: Int) -> Int` and the like | Natives. Operators on primitives are calls of externs; the walk refuses the `Binary` node though the call it resolves to would run |
| `map`, `filter`, `sort`, `join`, … | Ista code in `prelude.ista` ("Methods taking a function are language code") |

Counts over the std's 23 modules: 130 `extern fn`, 17 `extern struct`; the prelude alone is 1,645 lines with 34 `extern fn`.
`foundation/language/well-known/` (501 lines) is the list of names the toolchain knows.

### 4.4 Ordering and refusal between constants

- **Order is by demand.** `b1.ista`: `const b = g(c)` written before `const c = g(4)` computes; so do `const e = h()`,
  `fn k() -> Int: e + 1`, `const m = k()`.
- **A cycle is found by the entries, not by a pre-pass.** Each table gives a stand-in for a cycle member
  (`cyclic(untyped)`, `cyclic(undefined)`); "A cycle's members are the entries of a strongly connected component of what read
  what (Tarjan's algorithm, run as entries compute)". Each member is reported: `checkerDiagnostics.constantCycle`,
  5027, "'a' is defined through itself."
- **Through a call too.** `fn f() -> Int: a + 1` with `const a = f()` gives 5027 at `a` (`b1.ista`): lowering `f` asks for
  `a`'s value (`checked-reading.ts` `valued`), which is the entry computing. The banner of `constant-evaluator.ts`: "a call
  reaching back to the constant computing is a cycle of the checker's own (5027)".
- **A rejected alternative**, recorded in the design: "the checker walking the call's reach first, by calls and named
  constants, a second answer to the same question which missed what arguments' values hold".
- **Annotations:** an annotation reading, through `annotation`, the annotations it stands among is 5961
  (`rules/annotations/cycles.ts`).
- **Same module:** yes, a function used at compile time may be declared in the module that uses it, before or after the use.
  A mistake elsewhere in that module stops nothing ("A mistake elsewhere in its module stops nothing", `checked-clean.ts`).

## 5. The layered picture against today's pipeline

### 5.1 Earliest moment a function's compiled code can exist

After **load and bind of the whole program** (both eager, both needed to resolve any name), and then only what the function
itself reaches:

| Must already hold | Asked by |
|---|---|
| The function's whole top-level item checks clean: annotations, signature, body | `checkedClean.read` → `checker.checkItem(declaring, item)` |
| Its module's text and names around the item are not mistaken | `isMistakenText(textMistakesIn(...))` |
| What its calls instantiate holds (the noted checks of its module and the asker's) | `reached.checkNoted([declaring, module])` |
| Its instantiation ends (§8.1) | `instantiated.isEndless()` |
| Every type it mentions is concrete and laid out, with every field's annotations computed | `tables.declared.concrete`; `type-table/layouts.ts:235`. All five computed type kinds are `unreachableInLowering` |
| Every constant it reads has a value | `checked-reading.ts` `valued` |
| The same, for every function it reaches, the std's included | lowering's worklist; a std entry only the std decides is taken from the kept entries with no check |
| Its type arguments are closed | 5977 otherwise |

Not required: the rest of its module, the modules importing it, any whole-program pass. The grain is the item.

### 5.2 The bottom layer that needs no compiled Ista

1. **Types the compiler builds itself:** primitives and the prelude's extern structs (4.3); tuples, unions, anonymous structs,
   function types, literal types; the five computed kinds (`associated`, `field`, `keys`, `mapped`, `match`).
2. **Type-level reasoning in TypeScript:** fitting, conditions, narrowing, type `match`, mapped types, keys (section 3).
3. **Per-instance specialization in lowering**, which is where reflection lives today:
   - field loop passes, key and value per field (§11.2);
   - `annotation<A, S, K>()` and `annotation<A, S>()`, `TypeName` among them;
   - `typeValue`, the literal a member parameter or a loop key is;
   - `keyof` and shapes deciding which passes exist.
   A generic function instantiated at a type *is* the compile-time function over that type today: `tableOf<User>()` reads
   `User`'s fields with a field loop and `annotation`, and a constant runs it. Its input is a type argument; its output is a value.
4. **Natives in TypeScript** (130 `extern fn`). What a native sees of types (`runtime/natives/index.ts` `NativeContext`):
   - `signature: ExternSignature`: "what each parameter and its result are, so a native of a generic extern knows which
     instance it runs for (`/std/json._written<T>`)";
   - `types: readonly RunType[]`: "The program's types as a run reads them";
   - `resultType`.
   Type entries carry each field's annotations (`layouts.ts:235`). So a reflection native (`fieldsOf<T>()` giving names, types
   as data, annotations) could be written on `signature` + `types` with no new runtime mechanism; `json`'s natives already read
   types this way. The spec forbids it today: "There is no other reflection" (§5.5).

### 5.3 What prevents a module's types from depending on running a function

The same obstacles apply whether the function is in the same module, an imported one, or the std; module boundaries are not
what orders the work.

| Obstacle | Detail |
|---|---|
| **No value represents a type** | `ConstantForm` has no type kind; the std declares no `Type` data; `result-forms.ts` reads values by an already known result type. A function can't *return* a type. `macros.md`'s spike added a `Code` enum for the same reason and lists "`Code` in std, for every expression form wanted" as missing |
| **No type takes its meaning from a value** | Types are never read from a constant's value: `constantTypeNamed` only. The invariant "checking a body never computes a value" is what keeps checking from needing lowering. A type computed by a run breaks it by design: resolving a type would lower and run code |
| **Open type parameters** | A side call needs closed type arguments (5977). `F<T>` inside a generic declaration can't run until `T` is known, so it must stay opaque and reduce at instantiation, as the five computed kinds do. That is a sixth kind: 21 non-test files hold a table or switch over them (`type-level-annotations.md` §3) |
| **Cycles through the function's own types** | To compile `f`, every type `f` and its reach mention must be laid out. If any of them is the type being computed, or needs it (a struct with a field of it, a constant of it, an annotation on it), the entry asks for itself. The entries would catch it only if the table has a stand-in; type tables steer cycles by hand today (`anyRunning`, `resolving`, `running(key)`), since recursion in types is often legitimate. The second macro spike hit exactly this: "The lambda's durable key asked for the body still being checked, a cycle" |
| **Synchronous, pure type rules** | Reduction goes through `TypeRules` (`types/type/type-rules.ts`), implemented in `wiring/program/program-type-rules.ts`, where the checker and so the evaluator are in reach; layering allows it. But type rules are called everywhere, including from fitting probes ("Probes do not mutate"). A reduction that runs a program inside a probe must be an entry, keyed and logged, never a side effect |
| **Type identity** | A type computed by a run needs a key that doesn't depend on who asked first. Type `match` uses the use's spelled key; a run's natural key is its request hash (the Definition's bytes), computed only after lowering |
| **Lowering before layout** | Lowering lays out types (`concrete`) as it writes code. A function producing a type can't be asked to lay that type out; its result must be read back and *then* become a checker `Type` through the one constructor of its kind |
| **Annotations** | Call-free by rule (D3). A type computed from annotations by a function is fine (the function reads them through `annotation`); an annotation computed by a function is the regress of 2.3 |
| **No runner, data modules** | `package.ista` and any checker without a runner would see an error type where others see a struct. Today only a constant's *value* is missing there (5974, 5975) |
| **Cost** | Each distinct call is a program: 23 to 96 ms for ORM-sized generic code, 1 ms for a trivial one. A type used in N signatures is one entry, but a type function applied to N row types is N programs, each compiling the shared library again until the profile's fixes D to F land |
| **Std-specific** | A std function is taken from the kept entries only at std types; at user types it is lowered again. "std code takes no key of a function known at the call" (`std-reuse.ts`), and no std module holds a start |

**What fits the owner's layered picture as-is:** the dependency order is already "compile what you use before you use it",
found dynamically per item, with the chain ending at natives and at lowering's per-instance specialization. A compile-time
function can't use itself (5027 through its own reach) but can use others, in any module, the same one included. What is
missing is not layers but (a) types as values, in and out, (b) an opaque type kind for unsolved uses, and (c) a cycle rule for
a function whose own types need its result.

**The cheapest step that uses only what exists:** a function's *input* being a type is solved (a type argument, read by field
loops and `annotation`). Its *output* being data that a small built-in type operator turns into a type (a key set from an
`Array<String>` constant, say) would need (b) and (c) but not a full `Type` data model. This is an inference from the code, not
something tried.

## 6. Not determined

- Whether `checkedClean`'s `reached.checkNoted([declaring, module])` would, for a function run while a *type* resolves, ask for
  the type being resolved (a cycle no table has a stand-in for). It depends on which noted checks a signature leaves; not traced.
- Whether a constant's initializer can be lowered whole as a `BodyOwner` like `contextConstant` without other changes:
  `flowOf` takes an `Expression` and context constants do it, but a top-level constant's body is checked "as a value of its
  own" in two passes (`BodyPasses`), and I did not trace whether its flow is built anywhere today.
- The fixed cost of a side program with nothing to reach, apart from "under 1 ms" from the profile; not measured again here.
- How much of `rules/computation/` annotations actually need: which conversions occur in the 257 annotations of the std and
  examples. If only literals and constructors, the annotation reader could be far smaller than the walk.
- Whether `Binary` and `Index` nodes can be handed to `functionCall` as they stand. Operators resolve to calls
  (`ImplicitRole` lists `compare`, `includes`, `iterate`; `op_add` is an ordinary extern), but I did not confirm that
  `body.resolved` holds the call under the `Binary` node itself, nor how built-in `==`, `not`, `and`, `or` (flow
  `Computation`s, not calls) would be computed without a run of the whole initializer.
- An editor's cost: every number here and in the profile is from whole `ista check` runs.
- The orm-foundations design's own reason for D3 beyond the one line quoted; its research folder was not read.
