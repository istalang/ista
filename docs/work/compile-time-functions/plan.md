---
description: the plan of the task compile-time-functions — its process and its phases with their falsifiable criteria; read before starting, examining or merging a phase
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [plan, language, compile-time]
---

# compile-time-functions

Builds `design.md`: types computed by running ordinary functions, every constant expression compiled and run, annotations
read by trait, on constants made cheap first; and the ORM example moved onto them, as the proof they hold together.

**Process.** Seventeen phases, each a fork in its own worktree with a cold reviewer and a cold QA, because each is a language
change or sits under one (P1b and P1c a reviewer alone: one defect each, held by the test their criteria name; P1g a reviewer alone, a deletion the existing suites exercise whole). The
plan and design were reviewed before approval, and the riskiest step, a type resolved by a run, spiked
(`research/spike-type-from-a-run.md`). A merge review at the end, mandatory as phases run in parallel. Five waves: P1a
to P1g together; P2; P3; P4; then P5 and P6 together. Each phase changes the spec, `docs/arch`, the reuse index and the
skill with its code. P7 to P11 pay what wave one, P8 and P9 found (`debts.md`, and P1d's report), by the human's decision: they start
at once beside P2; P9 merges before P3 starts, as both touch `rules/annotations/`. Heavy runs are kept rare: a phase
runs the whole quick tier once, the lead the full suite once, at the end.

**Shared surface.**
- The evaluator's one request (`design.md`, "One request"; `surface/declared/constants/constant-evaluator.ts`,
  `lowering/synthesized/side-programs/`): P1a, P2, P3 and P4 own it in turn, never two at once; P1f only hands it a runner, before any of them changes it.
- `rules/annotations/`: P1d owns it, then P3, which changes how a value is computed and not how one is read.
- The key and mapped types' rules (`checker/types/traits/fields/`, `types/written/keys/`): P1e, then P4.
- P1b and P1c are both lambda inference: if they meet in the same files, the first to find it tells the lead, who makes
  them one phase.
- An amendment to any of these comes to the lead.

## P1a · Constants: linear in fields, and a run that lets go

`research/constants-profile.md` A and B: the three places quadratic in a struct's field count (`changedBeforeUse`,
`alike`, `#isValues`), and the run's entry holding its whole program.

- Lowering one `tableOf<T>()` grows no faster than its fields: its work at 240 fields is under 6 times that at 60 (16
  times today), held by a test on counts of work done, not on seconds.
- 480 generated tables with a query each check under Node's default heap.
- Every program compiled for the constants of `examples/` and the std is byte for byte what it was: compared once, by
  hash, before and after, the comparison in the report.

## P1b · A lambda given back through a generic function

Tracker B961.

- `one(1, same fn(b): fn(n: Int): b * n)` checks and `f(2)` runs to 2, as the form without `same` does; a conformance
  test holds both.
- No conformance test changes its answer.

## P1c · Many lambdas in an array

Tracker P81.

- An array literal of 200 lambdas without result types takes under 6 times the work of 50 (some 25 times today), held
  by a count of work done.
- No conformance test changes its answer.

## P1d · Annotations with type arguments, read by trait

`design.md` rule 5.

- `annotations<X, S, K>()` and `annotations<X, S>()` give every annotation whose type converts into the type `X`, in
  the order written, as `Array<X>`: `any(Refers)` reads by trait, an `any` of a trait requiring nothing gives all, an exact struct type those of it;
  none gives `[]`; an anonymous struct's gives `[]`; a trait's bare name as `X` stays error 5019.
- `@References<Customer, "id">` on a field checks, a key `Customer` hasn't is an error where it is written, and its
  method is called through `any(Refers)`.
- `struct DefaultValue<T: Encodable> { value: T }`, `@DefaultValue{0}` and `@DefaultValue{"a"}` on two fields are both
  found.
- Per instantiation and per field-loop pass, as `annotation` is; refused in a constant while a type argument is open.
- §5.5 and §19 say it; conformance tests under `05-declarations/05-annotations/`.

## P1e · Three defects of key types

`design.md`, "Found on the way".

- `Omit<R, Alias<R>>` in a generic alias checks where `Alias<R>` is within `String` (5134 today).
- `{ [F in keyof(R) - Alias<R>]: R[F] }` checks, the right side read as a type (5419 today).
- `[for K in keyof(T): id<T[K]>()]` in a generic function reports its diagnostic and doesn't crash.
- A conformance test each; no other conformance test changes its answer.

## P1f · Every program has a runner; manifests are ordinary modules

`design.md` rule 1. Structural: it changes who is handed a runner, and what a manifest may hold only by what already
runs, a call.

- `sideRunner` is required in `ProjectOptions` and the program's options; `ista fmt`, `listExterns`, `describeModules`
  and every test kit give one. No code path asks whether there is a runner.
- `readManifest`, `readLock`, `declaredManifest` and `declaredLock` read through it; `project` imports no runtime.
  `dataModules` and the rule that such a module calls nothing are gone.
- A `package.ista` whose constant calls a std function reads as its value; every manifest and lockfile of the
  repository reads to the value it had.
- A manifest reaching the clock or a host is an error at the manifest; one doubling an array without end is an error
  when its limit is met, the command not hung.
- A command reading one manifest and its lock is under 100 ms slower than before, measured and recorded in the report.
- §13.2 and §5.1's last sentence say it.

## P1g · A compiled program carries no annotations

`design.md` rule 1, "A value's reach"; `research/spike-no-value-walk.md`, "Second pass". Structural, a deletion.

- A Definition's functions, fields and type layouts have no `annotations`: the schema fields, their validation, the
  fingerprints' blanking, the optimizer's carrying and the format's version change with it; lowering never asks for an
  annotation's value but for an `annotation` read.
- The interface JSON of `examples/orm/shop` and `examples/hosted-app/ista/showcase` is what it was but for the
  program's hash; every `annotation` read, the tests table and waypoints give what they gave.
- The built JavaScript is no larger; its sizes before and after are in the report.
- `definition.md` says it.

## P2 · A library's compiled functions, kept

`design.md`, "Speed first": `KeptEntries` holding any module's lowered functions and their written JavaScript.

- Checking 60 generated tables of 15 columns with a query each lowers and writes each distinct function once: functions
  lowered and functions written are each under 1.2 times the distinct (11.7 times today), held by a test on the counts.
- Every constant of `examples/` and the std has the value it had.
- In a workspace kept open, an edit to a library function changes the constants that reach it, and a snapshot let go
  of lets go of what it kept; a test for each.
- The time against a one-line module is measured and recorded in the report: 10.9 times as measured, 16.8 before (the
  estimate of under 9 missed each program's fixed cost, about 5 s over 180 programs). P3 measures it again, and the
  human decides there whether the per-program cost gets a phase.

## P3 · Every constant expression compiled and run, the value walk deleted

`design.md` rule 1, "One request" and invariant 9; `research/spike-no-value-walk.md`.

- `const a = 1 + 2`, `not true`, `"a" == "b"`, an `if`, a `match`, `p.a`, `xs[0]`, a template, a call: each computes,
  in a constant, a field default, a context's constant and an annotation's value, a conformance test for each.
- `src/compiler/checker/rules/computation/` doesn't exist. The evaluator has one request, a body's owner at closed type
  arguments; nothing in the checker converts a value (no twin of `functions/fits/`, `values/into-any.ts`).
- Read with no run, counted by a test: an annotation of a fieldless struct, and literal syntax, an enum variant of literals and a lambda capturing
  nothing included (the reader's value what a run reads back, a property). Over the std and
  `examples/`, under 5% of annotation values run.
- The reader and a run agree: a property over generated literal values, each read both ways, gives equal values. A
  value held in an `any` always runs.
- A local of an enclosing function in a value is 5909; a type parameter in a value on a declaration that isn't generic
  is 5914; `@Tag<T>{name: "x"}` on `struct Box<T>` read at `Box<Int>` and `Box<String>` gives each its own.
- `@Hook{fn(): f()}` on `f`, and `struct User { @Hook{fn(): made().age} age: Int }` with `made` giving a `User`, check
  and run to 3, with no cycle: the clean check before a run leaves out an item's own annotations, for a function, a
  struct, a field, a constant and a local function alike. `@Tag{n: c}` on `f` with `const c = f()` computes. An
  annotation reading itself, directly or through a function, is still 5961.
- An annotation on a local function of `f` whose lambda calls `f` checks and runs, no cycle and no crash, as one on
  `f` does: a body check asks for no annotation. One naming the local function itself is 5909, a variable of the
  function it stands in.
- A command reading one manifest and its lock is under 100 ms slower than before P1f, measured here, where the walk no
  longer reads them.
- A misplaced annotation on `f` is reported once and `const x = f()` computes.
- `@Handler{run: twice}`, the field a `live async fn(Int) -> Int` and `twice` a `live fn`, read by `annotation` and
  awaited, gives 4; the same for a `context` function.
- A panic, spent fuel, a refused capability and a value that can't be read back are errors at the value, the trace
  naming the function; 5026 goes with 5976 and 5977, no program meeting it once every value is run (an annotation naming a type parameter
  nothing closes is 5914), 5973 the one code for an unreadable value; a cycle is reported once.
- `ista build` of `examples/orm/shop` and `examples/hosted-app/ista/showcase` gives the JavaScript and interface JSON
  it gave after P1g: compared once, by hash, in the report.
- A `package.ista` whose constant holds `"a" + "b"` reads as its value.
- In an open workspace: asking for an annotation's body before its value gives what the other order gives; an edit to a
  function an annotation's value calls changes the value; the recheck's time against today's is in the report.
- `@JsonName{name: "a" + "b"}` on a field of `Box<T>` is read by the compiler with `T` open, by one run.
- A shared struct or a future as a value is 5973, the one code.
- §5.1, §5.5 and `docs/arch`'s "Build-time execution" say it.

- The time of 60 generated tables against a one-line module is measured again and recorded (10.9 times after P2), with
  how many of its values needed a run, for the human's decision on the per-program cost.

## P4 · A type from a call

`design.md` rules 2, 3, 4 (the cycle error) and 6 (`of`, `literal`, `union`).

- `type GeneratedOf<R: {}>: keyof(R) = generatedKeys<R>()` reduces at `User` to the union of the literals the function
  gives, and `Omit<User, GeneratedOf<User>>` is the struct without them.
- With `R` open, `Omit<R, GeneratedOf<R>>` is checked in a generic body as `Omit<R, G>` with `G: keyof(R)` is today: the
  same conformance cases pass for both.
- `{ [K in keyof(R) - ImmutableOf<R>]: PatchValue<R, K> }` reduces at a struct field by field, and with `R` open a
  generic body reads and builds it key by key; a field computed `Never` stays a field.
- A result outside the bound, a panic and spent fuel are errors at the use, naming the function and its type arguments;
  a function with a mistake in its reach gives the error type and no second report.
- A function reaching the alias it computes is the cycle error naming each link, the same in every order of the
  declarations and from a use in another module: through a generic signature, a concrete one, its own body, a constant
  of the alias's type, two aliases each computing the other, and a field of the struct it reads.
- With the alias in one module and its use in another, `ista check` of both reports each of these failures at the use.
- The same call is the same type: two uses fit each other, in one module and across two.
- An edit to the function's body, or to an annotation it reads, changes the type in an open workspace.
- A computing function with a trait condition on its type parameter (`R: { [_]: Encodable }`) reduces, its witnesses
  closed as a constant's call's are.
- User code can't match on a `Type`, read a field of one, or build one but through `Type.of`, `literal` and `union`: a
  conformance test each.
- A variant of an enum a module can't name isn't named bare there either (a field loop over a `Type` hands out its
  private enum, whose variants a `match` would otherwise find by the expected type): one rule for every private enum,
  §13.1 says it, a conformance test.
- `==` on a `Type` is a compile error (it would compare how a type was made, `Int?` unequal to the union of `Int` and
  `None`): types are compared by taking them as type arguments; §19.1 says it, a conformance test.
- It is the request P3 left, with a type for its result; no second entry into the evaluator.
- No sixth computed kind: the kind a type `match` alias's use has is generalized to "an alias use reduced when its
  arguments are known", renamed so, and the per-kind tables gain no row.
- §4.6, §5.2, §8.5, §19 and `docs/arch` say it.

## P5 · The ORM on them

- `@Generated` on a field, `@References<Customer, "id">`, `@DefaultValue{0}`; `.generated(…)` and `TableOf`'s second
  type parameter are gone, from the library, its tests, the shop and the README.
- An insert giving a generated field is a compile error; every test of `examples/orm` passes on SQLite and Postgres
  (`ISTA_NIGHTLY=1`).
- `examples/orm/check-speed.ts` measured and recorded.
- What the ORM still can't say well is listed in the report, as the next language gaps.

## P6 · `@CompileTime`

`design.md` rule 4.

- On a function it refuses, at the declaration, each of: a computed alias in its signature or named in its body; a
  written call of a function without it; an implicit one (an operator's function, `iterate`, a template's `toString`,
  a default); a lambda in it doing any of these; a read of a constant whose type holds a function type. A conformance
  test each.
- A call through a function-typed parameter, an `any` or a type parameter's witness is not refused, and a cycle through
  one is still the cycle error of P4.
- The std's functions of strings, arrays, maps and math that meet the rule carry it, and a function a compile-time
  function of `examples/orm` calls is among them.
- §5.5 says it.

## P7 · A constant's run bounded in memory

`debts.md`, the run that retains memory without end.

- A constant's call that retains memory without end is a diagnostic at the constant (5972, its fuel; 5970 where a host
  limit is met first), never a crash of the toolchain: a list grown in a loop, a map grown in a loop, a string doubled,
  an array doubled, a conformance or slow test each, each ending within the default fuel (the tests at a fuel of
  their own, in milliseconds).
- The same from a dependency's `package.ista`, through `ista add` and `ista vendor`: the error names the manifest.
- Fuel prices work: a spread spends a unit per item it copies, a built value a unit per part, in every run, a hosted
  one included; a string's `+` and an operation on Ints stay as §14 has them. No legitimate constant of `examples/` or
  the std runs out, and each has the value it had.
- What a side run keeps is bounded by the worker it runs in, by the human's decision (`research/spike-worker-runner.md`;
  the heap look of `research/spike-memory-bound.md` is not built, `heap-growth.ts` and its seam deleted): where the
  host has one (the CLI, the language server), the runner handed in at the composition root runs side programs in a
  worker of a fixed memory limit, behind the same synchronous `SideProgramRunner` seam, nothing above it changed. A
  run growing without end is 5970 at the constant on every run (one keeping about as much as the limit passes or not, by the collector), the toolchain alive and the next constant
  computed: a string joined then read and kept, Ints of 125 KB kept, Ints of 16 MB made in a burst, a test each; the
  big-Int line of `debts.md` is paid by it. A browser composes the in-process runner and has fuel and its charges
  only; §14 says so.
- The crossing is kept cheap and measured: one persistent runner, respawned after a death; a direct port between the
  caller and it; the functions a snapshot's programs share written and kept in the worker, let go of with the
  snapshot. The report gives the 60 tables against today's in-process time and a command's start; the human decides
  on what is left.
- §14 (budgets), §13.2 and the runtime's doc say what spends fuel and what bounds the heap.

## P8 · A table's check linear in its fields

`debts.md`, the three found by P1a's count.

- `ista check` of a generated table of 240 fields does under 4.5 times the work of one of 60 over the whole build
  (6.2 today), by `test/work-counts.test-kit.ts`, in the growth test P1a added.
- Each of the three is under 4.5 times alone: the checker's declaration layout (12 to 15 today), the run's releases
  (7) and the equality of values (11); `memberOf` copies no register table per pass.
- Every example's constant programs are byte-identical before and after.

## P9 · An annotation converting into several members of a union

P1d's report, RISK.

- `annotations<any(A) | any(B), S, K>()` with an annotation whose type meets both is an error, as a value given so is
  (5222), naming the annotation and the union; no annotation is left out silently.
- A read whose arguments are closed as written is reported at the read. One naming a type parameter is reported where
  the instantiation is written (`rows<Order>()`), naming the function too, as 5156 is: once per site and type
  arguments, never inside the library's body.
- What an instantiation reaches has one definition, and it includes the two instantiations code doesn't write as a
  call: a witness run through an `any` (`viaAny(Box<Order>{1})`) and a generic struct's field default filled by a
  literal (`Held<Order>{}`). The union error is reported in both, and `Box<String?>{none}` entering `any(Goes)` is
  5156 where it is written, where it crashed lowering. A conformance test each.
- Lowering's read throws on an annotation it can't read, where it left one out.
- Left to P11: a read by trait whose annotation's own witness reads annotations again (`@Box<Order>{1}` read as
  `any(Counts)`, `counts<S>` reading those of `S`). It stops at lowering's unreachable, loudly, never unrolled.
- §5.5 says it; the test stating the silent drop states the error.

## P10 · A struct typed by its defaults, linear in its fields

`debts.md`, filed by P8's reviewer. After P8, in the same files.

- `ista check` of a struct of 240 fields each typed by its default (`c = 1`) does under 4.5 times the work of one of 60
  over the whole build (12.9 today), and under 4.5 in each of `constructs/declarations/` (14.1) and the lifetimes' and
  liveness analyses (15.8), by `test/work-counts.test-kit.ts`, a case beside P8's in the growth test.
- The compiler before and after gives the same bytes for every example's constant programs on the same sources.

## P11 · A witness found by a type test, judged

Found by P9: the third instantiation no call writes. After P9, on its definition of reach.

- `x is any(C)` (and a `match` case of it) on a value held in another `any` makes the runtime find a witness lowering
  instantiates for whatever type sits there; the checker judges that instantiation as it judges a written one:
  `ask(Box<String?>{none})` with `if x is any(Goes)` in `ask` is 5156, where it crashed lowering, and the union error
  of P9 is reported for an annotation read in such a witness. A conformance test each, and one of a program where the
  test and the value's entering an `any` are in different modules.
- The conversion a read by trait itself makes of each annotation is judged, whatever its witness does:
  `@Carrier<Int?>{none}` on `Marked`, `annotations<any(Goes), Marked>()[0].goes()` with `goes` putting `self.v` into
  `any(Describe)`, is 5156 at the read, where it stops at lowering.
- A read by trait whose annotation's witness reads annotations again is judged too, its end found as the expansion
  rule finds one, by a cycle over declarations (an annotation on `D<P>` whose carried witness reads `D` of something
  built from `P`), its edges learned from the instantiations the chain visits, conformance the ordinary one on closed
  types, and the chain followed only until its declarations close a growing cycle: `@Box<Grow<Array<S>>>{1}` on `Grow<S>`, the same with `(S, S)`, and two growing
  annotations are each the cycle error under 2 s, where unrolling ran out of memory.
- One definition of reach still, in the expansion graph and the noted checks both: no second list of instantiations
  beside P9's.
- The phase starts with its design, a section added to `design.md` (what is judged, where it is reported, its cost
  on a check), approved by the human before code; the cost on `examples/orm/shop` and the showcase is measured and
  recorded, under 5% of `ista check`.
- No path is left where lowering meets an instantiation the checker didn't judge: lowering's unreachable there is
  held by a test that the three kinds (a witness through an `any`, a default filled by a literal, a type test) each
  report instead.
- §8 and `docs/arch` say it.

## P12 · A held literal stays one in a branching value too

Found by the merge review: §4.2 and §8.1 disagree. The human chose one rule for every place values agree.

- `const r = if b: level() else: "high"` and a `match`'s value are `"low" | "high"` where `level()` gives it, as
  `pick(level(), "high")` and `[level(), "high"]` are; `if b: level() else: "other"` is still `String`.
- One home for the rule, in the join (`checker/types/fitting/join.ts`) or in what each place hands it: `isHeldBeside`
  in the settling of type parameters keeps no copy of it.
- §4.2 and §8.1 state it once and agree; a conformance test under §4.2 for `if`, `match` and an array, valid and not.

## P13 · A line added above a constant runs nothing again

- An edit that only moves a constant's code (a line added or removed above it, in its module or one it reads) reruns
  no constant: the run's key holds no position of the file. The one exception, the human's choice: a run that
  printed a trace (it failed, or it made an `Error`) is keyed by the lines it cites too, since its result names them. What a run reports by position (a panic's trace, a
  diagnostic's span) is still right after the move. A test of each, beside `constant-call-reaches.test.ts`.

## P14 · A shared entry's notes read once

Debt of P5's count.

- An entry lowered for a constant and shared no longer walks all it reached for the notes it hasn't seen
  (`lowering/tables/kept/lowering-reads.ts`, `foundation/structures/memo/entries/notes.ts`): the walk's share of what
  a field adds to a table's `ista check` falls from 23% to under 3%, measured as P5 measured it and recorded.
- No second record of notes beside the entries'; the same diagnostics, in the same order.

## P15 · A field loop over a named struct, linear in its fields

Debt of P5's review.

- `for K in keyof(Wide): if row[K] > 0: n += row[K]` with `Wide` named as written: `ista check` at 240 fields is
  under 5 times its work at 60 (12.5 today), held by a suite of `test/examples/orm-table-growth.slow.test.ts`.
- Fixed where the work is (`checker/rules/copies/kept-twice/`, the emptiness of types), for every caller, not by a
  path of its own for field loops.

## P16 · Chains of instances: one home, and a walk that ends

Debts of the merge review; ends tracker B965.

- `InstanceChains` and `LeftConversions` live under `expansion/`, built where `NotedChecks` and `Expansion` are
  composed and passed to `AnnotationReads`; `noted-checks/` and `expansion/` import one way.
- A walk of instances has a budget, its overrun an error at the read as spent fuel is: the branching chain of B965
  (`D0`..`D24`) reports it under 2 s where it ran out of memory. §8 says it; a conformance test.
- The report says whether the edge analysis (`#edgesOf`, `written-arguments.ts`, `chain-edges.ts`) still earns its
  place beside the budget, with what deleting it would cost in the errors reported; the human decides.
- The human's rulings: the budget, 100,000 types (1,000 refused ordinary generic code: the ORM's `first` reaches 1,103), is one rule for every way instances multiply. What a function
  leaves its instantiations (`closedOverCalls`) is bounded by it, so branching written in code (`Q0<S>`'s witness
  putting `Q1<Array<S>>` and `Q1<(S, S)>` into an `any`, 16 deep; plain calls doubling a type 40 deep) is the error
  under 2 s, in `check` as in a build: `check` never passes what a build refuses for the budget. A chain is walked
  once, its result kept for the instances it visited.
- The edge analysis is deleted (`#edgesOf`, `written-arguments.ts`, `chain-edges.ts`, step edges): an endless chain
  and one past its budget are one error with one message; 5111 goes where nothing else reports it.
- The human's final ruling on the simplification reviews (`research/simplification-review.md` H1): a test or a
  pattern taking a value out of an `any` as another `any` naming a trait the first doesn't (`x is any(Goes)` on an
  `any(Named)`), or testing a type parameter so, is a compile error at the test, in `check` as in a build; the way
  out is to ask for both traits where the value is put in. §8 and §11.3 say it; conformance tests. Everything
  serving such a read goes: `expansion/held-*.ts`, `FoundIn`, `placingRun`/`#reportedByRun`, the
  `#readsAnywhere`/`stdReads`/`patterned` pre-filter, `heldPairs`/`heldConversions`, the `read` half of
  `left-conversions.ts`, lowering's instances for such a read, and whatever the edge analysis's deletion leaves
  unused. Tracker B-item of the crash on a value held in one `any` member and tested as another closes with it if
  the rule refuses its program. Line budget: at least 1,000 lines of non-test source under P11's merge in
  `noted-checks/` and `expansion/` together; the report gives the count.
- B965 leaves `docs/work/tracker.md`.

## P17 · No rule for compile-time functions; `@NotCompileTime` fails the run

The human's ruling, replacing P6 and this phase's first form: the checker judges nothing about what a build may run.

- P6's rule is deleted whole: `checker/rules/annotations/compile-time.ts`, `rules/reach/run-calls.ts` and what only
  they read (`layout-names.ts` `namesWritten`, `computedAliases.namedBy`, `bodies/computed-aliases/named.ts`),
  5976, 5977, 5980, 5981, their tests, the 111 marks of the std and the ORM's, §5.5's and §19's text for them. The
  look-through closure of this phase's first form goes with it. A mistake is the cycle error at the use, as before P6.
- `@NotCompileTime` on a function or an extern: a build-time run that calls it fails there, as one calling the
  clock does today, by that same mechanism (one way a build-time run refuses a call, the std's clock, random, log
  and `runtime.id()` marked with it in place of a list the toolchain keeps). The error names the function and the
  value being computed. Nothing is judged before the run: a call in a branch not taken is no error.
- The annotation is `@NotCompileTime`, a fieldless marker (the human's naming); `@CompileTime` is removed from
  the prelude whole, with every use and mention of it.
- Kept from the first form: a struct whose fields all have defaults is written bare as an annotation (§5.2),
  `@MustUse{}` written `@MustUse`.
- The report gives the lines the phase removes against P6's merge.

## P18 · One answer to "may this code run"

Simplification reviews, finding 4 of each. No behaviour changes; lines only go.

- `UsedCode`, `ReachedMistakes`, `holdsCleanCode` and `RecordedClean`'s before/sharing/settled answer one question:
  P14's entry per item (and one per instance where an instance differs) is the one answer, the others deleted or
  reduced to reads of it; `cleanCodeOnly`/`usedCodeOnly` are one function.
- The same diagnostics in the same order (the conformance suite's chapters 5 and 8, `constants-sharing-*.test.ts`,
  `orm-table-growth.slow.test.ts`).
- Line budget: at least 150 lines of non-test source removed net; the report gives the count, and says what of the
  reviews' 300 was not there to take.

## P19 · Small second solutions

Simplification reviews: Opus 6 to 9, Fable 6 and 8. After P16 and P17, whose code they touch.

- Constants, annotations and aliases are computed one way behind one query (`checker.computed(owner)`: one clean
  check, one own-checking read, one equality, one cycle wording); their tables stay, each a memo of its own key
  holding no copy of another's (the human's ruling); the runner's threads share what they
  duplicate; an annotation's check walks declarations by the generic walk statements use, its hand-kept table of
  kinds deleted; reach is assembled once; `reachedChecking` beside the cut and the shared/per-instance annotation
  values are one each.
- Line budget: at least 100 lines of non-test source removed net, no behaviour changed. The human's ruling: the
  first 300 counted two items other phases deleted first (the reach with P17, the shared/per-instance annotation
  values with P21), and the runner's slot numbers stay, since sharing them needs a heuristic for what to forget.
  Further duplicates found in one bounded pass are reported, not done.

## P20 · A library's kept functions, said once

The spike is done (`research/p20-spike.md`). The human's ruling: both caches stay (the written text and the snapshot
layer), since they matter in larger codebases; their implementation is made DRY.

- Step 1 stays: no versions of entries reading an `any` type's variants.
- What the kept code says twice is said once, with no new mechanism: one renumbering between a program's and the
  cache's tables for `#toKeys`/`#fromKeys`, the written text's cut-and-fill and the worker's slot numbers, where one
  serves; the record-and-replay of `tables/requests.ts` and the snapshot's reads reuse the entries layer's
  (`foundation/structures/memo/entries/`) where it already does the job; `SnapshotLowering`'s table of `true`s and
  `GoneRead` go if an entry can hold the value.
- The same speed: 60 tables and `examples/orm/shop` within 2% in blocks; `orm-tables-kept.slow.test.ts` passes.
- The report lists each pair looked at with its verdict and lines. As found: beyond step 1 the kept code holds
  almost no repeat (each pair named above has different inputs or predates the task, `research/p20-spike.md`), so
  the phase ends at step 1 and the two hand-overs unified, about 160 lines net under the task branch, and no pair
  is built for the count's sake.

## P21 · The literal reader, measured

Simplification reviews, finding 3 of each.

- Measured with the reader off (every constant and annotation value run): `ista check` and `ista verify` on
  `examples/orm/shop`, the showcase and a manifest command, in milliseconds and in runs made; where the cost is (the
  worker's start, or the runs).
- The report proposes one of: delete the reader (about 370 lines and its property test), or cut it to what its
  design named (literals alone, about 130 lines); the human decides, then the phase does it.
- The human's rulings: the reader is deleted and the worker starts when the runner is made. An annotation with
  fields naming a type parameter of its declaration (`@Tag<T>{name: "x"}` on `Box<T>`) is computed for each closed
  instance like any value naming one, with no exception for literal data: `ista build --interface` refuses it on a
  described type as it refuses the others (§5.5 says it, shorter). Net at least 350 lines under the task branch.

## P22 · A literal with nothing to compute is one constant

The human's ruling after P21: large literals of records are a limit for now (tracker, beside B966), and the cause
is fixed here.

- Lowering folds a literal subtree with nothing to compute (literals, arrays, tuples, maps, structs and variants
  of them, at any depth) into one constant operand, for every build: such a table never becomes registers, in a
  build-time run or in shipped code. One rule in lowering's values, no flag for build-time code and no reader in
  the checker.
- `Array<(String, Array<Int>)>` of 20,000 rows, 16,000 `P{a: n}` structs and 500,000 Ints check within a few
  seconds, none out of memory (5970) and none crashing code generation; `large-literal-constant.slow.test.ts`
  holds one of each.
- What P21 added for large literals is removed where the fold makes it idle (side programs' registers named by
  index); the tracker's line for large record literals goes, B966 is restated or goes.
- The report gives net lines, non-test source, by the lead's count; growth is justified line by line.

## P23 · A literal with nothing to compute is one value of the flow, and the lifetimes are linear

The human's ruling after P22 (tracker B967) and the phase's measurement: option C, the fold moved into the flow,
then the lifetimes' state fixed, in that order, in this phase.

- Done first: the copy facts' `siteIn` (`rules/copies/flow-facts.ts`) is one set lookup per flow.
- **First, the fold moves.** P22's rule moves from lowering (`lowering/flow/constant-values.ts`) into the flow's
  builder: the flow gives one value "made of constants" for such a literal, which the copy facts, the lifetimes and
  every other rule of a body read as one value with no temporaries of its parts, and lowering only writes the
  constant the flow gives. The held-unwritten machinery in lowering's writer goes. Every flow rule reading `make`
  is checked against the new value, each named in the report; what a union or an optional holds of a literal is
  said once, for open types in a generic body and closed ones alike.
- How far it folds (the human's ruling): an array or a map with nothing to compute is one constant, and a struct,
  a tuple or a variant folds only as an item of one. One standing on its own stays a `make` of its parts, its
  array and map parts folded, so the rules telling its parts apart read the flow they read before
  (`let two = Two{a: [0], b: [1]}`, `let a = two.a`, `two.b.push(4)` copies nothing); a test holds that case.
- **Then the lifetimes' state is linear** in live tracked temporaries, measured after the move
  (`rules/lifetimes/analysis/state/reach-state/`): rows stay bit sets; `NodeRelation.delete` costs what the node
  relates to, reading its own row and, for the directed relations, a reverse row kept inside `NodeRelation` by the
  same `add` (an index of the one class, with one writer; no other module holds or syncs it);
  `ReachState.#contained` asks the relation and scans no live set. Lazy forgetting was measured 3.5 times slower
  and is not built.
- `fn table() -> Array<(String, Array<Int>)>: […]` of 20,000 pure rows checks within twice its `const` (2.7 s),
  under 1 GB; with one computed part per row (`("k", [n, 2, 3])`) 5,000 rows check within 3 s and about 1 GB, the
  rows of the relation staying dense (sparse rows cost every ordinary check 4 to 10% of its CPU and 146 lines, so
  20,000 computed rows are a tracker line); a slow test holds both. No diagnostic and
  no run value changes: conformance, the copies', lifetimes' and lowering's tests pass unchanged, P22's slow test
  within its bounds.
- What P22 left, the human's ruling, fixed here: 500,000 negative Ints resolve no call, a signed
  number literal being a literal (tracker B968), and check within 1.5 times the positive ones, each `-n` being one
  node more of the tree; and a loop building one small folded literal is no slower than it was built part by part
  before P22 (the reviewer's debt, 60 to 180 ns), for every small shape (`[(1, 2)]`, `[[1, 2]]`, `["a": 1]`,
  `[P{a: 1}]`): codegen writes a fresh constant of few nodes as nested builder calls, its fuel counted statically,
  and lowering's arm for arrays of up to 8 items goes, the choice by size made once in the layer that owns layout.
- B968 leaves the tracker and B967 is restated (20,000 computed rows), the debt line is ticked. The report gives net lines by the lead's count for
  each of the two parts, growth justified line by line. The human's ruling: the move's growth (about 190 lines:
  the builder taking parts back, conversions in a file of their own, holding said once in the checker) is
  accepted, since the fold moved and did not shrink.

## P24 · A held literal in every part written in place, and `??` agreeing as values beside each other do

Debts of P12, the human's rulings; the plan review's findings 3 to 5. Reviewer and QA each. Beside P23, P25, P26.

- **A held literal stays held in every covariant part written in place, wherever values agree** (the human's
  ruling: not type arguments alone): a type argument of a struct literal or a generic call's result, a tuple's
  item, an anonymous struct's field, a lambda's result, a collection's item, at any depth. With
  `struct Box<T> { v: T }` and `level() -> "low" | "high"`, each of these is its narrow type in an `if`, a
  `match`, `pick(…)` and an array alike, in both orders: `Box{v: "high"}` beside `Box{v: level()}` a
  `Box<"low" | "high">`; `arr("high")` beside `arr(level())`; `["high"]` beside `[level()]`; `("high", 1)` beside
  `(level(), 2)` a `("low" | "high", Int)`; `struct{v: "high"}` beside `struct{v: level()}`;
  `fn(): "high"` beside `fn(): level()`; nested (`Box{v: Box{v: "high"}}`, `Box{v: ("high", 1)}`), and a map's
  values.
- **Its home is the one agreement of sibling values** (`settling/aggregate-agreement.ts`, which gathers the bounds
  at matching positions before any sibling settles, as it does for numbers), asked by `heldLiterals`
  (`fillings.ts`); nothing in `join.ts`, which sees types after widening, and no case per place.
- **Its limits, stated in §4.2:** a literal no sibling holds widens its own position alone
  (`Two{a: "high", b: "x"}` beside `Two{a: level(), b: level()}` is a `Two<"low" | "high", String>`); a stored
  value has its declared or widened type (`const lv = Box{v: "high"}` is a `Box<String>`). §4.2's sentence "one
  inside a tuple or a collection is a part of another value" goes, and `insideAnArray` and `insideATuple` of
  `invalid-held-literals.ista` change their answer.
- **`??` agrees as values beside each other do** (§8.1 rule 2: a value beside only guides, what disagrees with it
  is joined): `checkNullish` (`access/optionals.ts`) gives the left as advice and no expected type, the two sides
  agreeing through the agreement `pick` uses, with no second check of the right side and less code in
  `nullishSides`. So, as `pick` answers today: `maybe() ?? (if c: "other" else: level())` is a `String`;
  `maybe() ?? (if c: none else: level())` a `("low" | "high")?`; for `xs() -> Array<Int>?`, `xs() ?? []` an
  `Array<Int>` and `xs() ?? (if c: [] else: [none])` an `Array<Int?>`; what joins nowhere keeps today's report, 5001 at the right side against the value
  inside the left (`x ?? (if c: ["a"] else: [])` for `x: Array<Int>?`: expected `Array<Int>`, found `Array<String>` at the whole right side, as an `if` beside a value reports); a written expected type still wins. `??` nested 20 deep in
  its right side checks in work linear in the depth, counted.
- §4.2 restated; conformance holds each form above. Net lines by the lead's count in the report.

## P25 · One budget over calls and types, and no clean code over a stopped operation

Debts of P16 and P18, the human's ruling for the first; the plan review's findings 2, 6 and 7. Reviewer and QA
each. Beside P23, P24, P26.

- **One closed set.** The types a function's code makes are edges beside its calls, and a type's fields are its
  edges: P16's set (`ClosedCalls`, keyed by a function's declaration today) is generalised to hold both, with one
  count and the one 100,000; `TypeExpansion.#edgesOf` already lists the generic types a field names. No second
  counter, no budget per set.
- **A type past the budget has its fields cut as an endless one's are** (`isEndlessField`, read as the error
  type), so every walk over a type is finite, and 5146 is reported at the use, open or closed.
- Criteria, each in `check` and, but for the generic function never called (a build checks what it uses), in a
  build from `main`, bounded by a count of types walked or by memory, never by seconds:
  `W0<T> { a: W1<(T, T)>?, b: W1<Array<T>>? }` to `W24` as a literal `W0<Int>`, as a parameter
  `fn f(w: W0<Int>?)`, and built in a generic `fn f<T>` never called; an enum's variants doubling; a field typed
  by its default; an endless type still reporting its own error alone; and the product, `f0<T>` to `f7<T>` each
  calling the next at `(T, T)` and `Array<T>`, the last building `W0<T>` of 8 levels: 5146 in `check`, where a
  build ran out of memory. The examples' heaviest function is measured again with types counted, and the
  100,000 kept or brought to the human with the figures.
- **An item whose checked code holds an operation stopped by the error type is not clean code**
  (`holdsCleanCode`), with no case for traits: a constant's run reaching `x.show() + "!"`, `x.show() + 1`,
  `x.show().foo`, or a requirement inherited by `extends`, for `fn show(self: Self) -> Nope`, reports the mistake
  (4000) alone; so does `fn text(c: Bool) -> Int: if c: bad(1) + 1 else: 2` for `fn bad(n: Int) -> Nope`.
- The kept-twice rule's quadratic naming (P15's debt) moves to `docs/work/tracker.md`. `docs/arch` restated for
  the closed set and the budget.

## P26 · A statement's further targets are decided before they are parsed

Debt of P12, old and on `main` too; the human's ruling: fixed. The plan review's finding 1. Reviewer and QA each.
Beside P23, P24, P25.

- The cause: after a one-line body, a `,` makes `parseExpressionStatement` guess that `a, b = …` follows
  (`parseMoreTargets`, `grammar/statements/statement.ts`), parse the rest of the list, fail, and leave it to be
  parsed again, at each nested level: 2^(n-1) - 1 guesses for n inline `if`s.
- The guess is decided by tokens before anything is parsed: stop at the first token no target can hold, skip
  bracket groups (`skipGroup`), and go on only where an assignment operator follows. `g(if c: a, b = (b, a))`
  still parses as it does.
- Counted in calls of `expression`, not in seconds: 1,200 items take at most about twice what 600 take, for
  `[if c: 0 else: 1, …]`, for bodies that are names (`[if c: a else: b, …]`), and for the nested shape
  (`if c: a else: b, f(if c: a else: b, f(…))` 16 deep). No syntax changes: the parser's and formatter's tests and
  conformance chapters 2 and 11 pass unchanged.

## P27 · A branching value holding a written literal goes into a union with an open member

Gap P24 found, old and on the task branch before it; decided on autopilot (decisions.md): its own phase, so that
`??` agreeing as an `if` does costs no program that checked. Reviewer and QA each. After P24.

- The gap: for `fn first<T>(value: T | Int | String, other: T)`, `first("s", true)` checks and so does
  `first(if c: one() else: str(), true)`, but `first(if c: "s" else: "t", true)`, `first(if c: str() else: "t", true)`,
  `first(if c: one() else: 2, true)` and `first(if c: one() else: "s", true)` are 5100 (cannot infer `T`); with
  P24, `first(n ?? "s", true)` joins them.
- One rule, in its home (`inference/system/relating`): a value still open because it holds a written literal
  relates to a union holding variables as the lone literal does, by the members it fits; no second way for `??`,
  `if`, `match` or arrays. Search for the lone literal's path first and widen it, adding no parallel one.
- Each of the five forms above checks with `T` as `Bool`, as does the `match` twin and `first([1, 2][0], true)`;
  `first(if c: "s" else: 2.5, true)` stays an error at the branch fitting no member. P24's marked-invalid
  conformance case becomes a valid one and `optional-operators.test.ista`'s line returns to `first(n ?? "s", true)`.
- A lambda beside a typed function joins as other parts written in place do: `fnOpt() ?? fn(): "other"`, for
  `fnOpt() -> (fn() -> "low" | "high")?`, is a `fn() -> String` as `Box{v: "other"}` beside a typed `Box` is a
  `Box<String>`, in `??`, `pick`, `if` and an array alike; today each is 5001 at `"other"`, the lambda taking its
  expected result from its sibling. A written expected type still holds the lambda to it.
- Two leftovers of P24's QA, one cause (a part is reached by the shape of its type, and two shapes are not walked):
  a call result `T?` inside a part keeps its literal (`[wrapOpt("high")]` beside `[maybe()]` holds
  `("low" | "high")?` as `pick(wrapOpt("high"), maybe())` does), and an empty `[]` in any part takes its sibling's
  type (`pick(Box{v: []}, Box{v: [level()]})`, `[[]]` beside `[[1]]`, `arr([])` beside `arr([1])`), as it does
  in a tuple today; two anonymous structs beside each other stay 5300 (§8.1 rule 3: a `struct{…}` gives no type of
  its own, a tracker line); a lone `[]` stays 5300. Fixed in the one walk over a part's
  shape, with no case per construct.
- Budget: at most +100 lines of non-test compiler source for all of it, counted by the lead; more comes back to the
  lead first. Each bullet's net is reported apart.

## P28 · The merge review's findings, and the cohesion the last phases broke

Decided on autopilot (decisions.md) from the merge review of P16 to P27 (`research/merge-review-p16-p27.md`) and
the lead's `verify`. Reviewer and QA each. Budget: net at most −40 lines of non-test compiler source, counted by
the lead; a bullet that cannot shrink says why in the report.

- **An item at an instantiation is defined once.** `ClosedUses.over` gives its items at an instance too, so
  `left-conversions.ts` `decidedBy`, `decided-reads.ts` `decided` and the three noted checks (`any-reads.ts`,
  `any-entries.ts`, `narrowed-traits.ts`) stop mapping an item's types a second time; the three checks become
  three descriptors over one `problem`.
- **One counter for the one budget** (`chain-budget.ts`): it owns the seen set, the sum, the comparison and the
  key's spelling; `closed-over-uses.ts` `#reachesPast` and `instance-chains.ts` `#passes` keep their traversals.
- **One price of a built node.** `codegen/control/built-units.ts` and the runtime's builders read
  `foundation/language/fuel-units.ts` `nodeUnits`; and a literal costs the same fuel built in place as through
  `fresh`: a node of no parts is the pool's own at no cost on every path (`fresh`, built in place, and lowering, which
  writes a fieldless struct as a constant as it does a fieldless variant), so a literal costs what the
  instructions building it cost, written or computed (the review's correctness 1; `[Red, Green, Blue]` beside
  `[Red, Green, c]`; `[Red, Green,
  Blue]` and twenty such items are counted by a test).
- **`FlowBuilder.folded` takes nothing back** if an item's expression can give "a value or a constant" before
  anything is emitted; if it cannot, the banner names the rejected alternative. `expansion/types.ts` reads one
  table of uses per stratum for its fields' edges and its count.
- **`npm run cohesion` passes**: the eight violations (`builtInPlace`, `givingConstant`, `fittedTo` moved beside
  their users; `rules/flow/build` and `surface/flow` grouped; `flow-ir.ts` and `identity.ts` within their
  exports; the unneeded `tsm.json` entry gone), by moves, with no new `tsm.json` entry unless its reason holds.
- **Docs say what is built.** design.md "What holds, always" 9 and `computed-values/index.ts`'s banner state
  the fold the flow makes; rule 7 names `closed-over-uses.ts` `ClosedUses`. `Constant.made`'s debt is closed by
  the reason beside `Constant` (a duration literal is a struct form the pool owns). `fixingToward`,
  `PostponedMember.judge` and the generic call result inside a part move to `docs/work/tracker.md` under the
  review's root cause 1, a question for the human.

## P29 · The slow tier passes: the editor follows the task's constructs

The lead's full `verify` after P28: quick tier green (681 files), slow tier 12 failures in 7 files
(`research/verify-slow-failures.txt`), none run by a phase since the release. Reviewer and QA each. Budget: at
most +30 lines of non-test source; a fix that reduces to what the editor already does for a neighbour is preferred.

- **Hover over a bare annotation** (`@MustUse` alone on its line, P17's ruling): "StructLiteral is shown nowhere"
  in the corpus sweeps over `time`, `runtime`, `log`, `testing`, `prelude` and three conformance files. A bare
  annotation hovers as the written `@Name{}` does, through the same reading.
- **Completion of a type parameter** in `invalid-any-out-of-any.ista` and
  `invalid-any-test-of-type-parameter.ista` (`T` not offered at an `is` test, P16's forbidden read): `T` is
  offered where it is in scope, whatever the checker reports there.
- **`futures-live.ista` `realTime`** ends `["firstOfTwo"]` where `[]` is stated: found whether it is the
  machine's load or a phase's change (run alone, then at the release commit `922154adfa`), and fixed at its cause.
- `npx vitest run` of the seven files passes; nothing else of the slow tier is run by the phase.
