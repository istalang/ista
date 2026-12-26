---
description: the plan of the task compile-time-functions — its process and its nine phases with their falsifiable criteria; read before starting, examining or merging a phase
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

**Process.** Nine phases, each a fork in its own worktree with a cold reviewer and a cold QA, because each is a language
change or sits under one; the plan and design reviewed before approval, as the design is the risk; a merge review at the
end, mandatory as phases run in parallel. Four waves: P1a, P1b, P1c, P1d together; then P2; then P3a and P3b together;
then P4; then P5. Each phase changes the spec, the reuse index and the skill with its code.

**Shared surface.**
- `ConstantEvaluator` (`surface/declared/constants/constant-evaluator.ts`) and the side programs
  (`lowering/synthesized/side-programs/`): P1a, then P2, then P3a own them in turn. P3b calls `evaluate` as it stands
  after P2 and changes neither.
- The computed type kinds' tables (`checker/types/type/computed/` and the per-kind rows): P3b owns them; P4 follows it.
- `rules/annotations/`: P1d owns it; P3b and P4 read through `Annotations` as it stands after P1d.
- An amendment to any of these comes to the lead.

## P1a · Constants: linear in fields, and a run that lets go

`research/constants-profile.md` A, B, C: the three places quadratic in a struct's field count (`changedBeforeUse`,
`alike`, `#isValues`), the run's entry holding its whole program, and the hash of a program nothing reuses.

- Every program compiled for the constants of `examples/` and the std is byte for byte what it was, a test comparing
  their hashes before and after.
- Lowering one `tableOf<T>()` grows no faster than its fields: at 240 fields under 6 times its time at 60 (16 times
  today), held by a test on counts of work done, not on seconds.
- 480 generated tables with a query each check under Node's default heap.

## P1b · A lambda given back through a generic function

Tracker B961.

- `one(1, same fn(b): fn(n: Int): b * n)` checks and `f(2)` runs to 2, as the form without `same` does; a conformance
  test holds both.
- No conformance test changes its answer.

## P1c · Many lambdas in an array

Tracker P81.

- An array literal of 200 lambdas without result types checks in under 4 times the time of 50 (some 25 times today),
  held by a count of work done.
- No conformance test changes its answer.

## P1d · Annotations with type arguments, read by trait

`design.md` rule 5.

- `annotations<X, S, K>()` and `annotations<X, S>()` give every annotation whose type meets the trait `X`, in the order
  written, as `Array<any(X)>`; a trait requiring nothing gives all; none gives `[]`; an anonymous struct's gives `[]`.
- `@References<Customer, "id">` on a field checks, a key `Customer` hasn't is an error where it is written, and its
  method is called through `any(Refers)`.
- `struct DefaultValue<T> { value: T }`, `@DefaultValue{0}` and `@DefaultValue{"a"}` on two fields are both found.
- Per instantiation and per field-loop pass, as `annotation` is; refused in a constant while a type argument is open.
- §5.5 and §19 say it; conformance tests under `05-declarations/05-annotations/`.

## P2 · A library's compiled functions, kept

`research/constants-profile.md` D, E: lowered entries and written JavaScript kept for any module's functions, not the
std's alone, for the length of a check and between an editor's snapshots.

- Checking 60 generated tables of 15 columns with a query each lowers and writes each distinct function once: functions
  lowered and functions written are each under 1.2 times the distinct (11.7 times today).
- Compiled programs run to the same results: every constant of `examples/` and the std has the value it had.
- An edit to a library function changes the constants that reach it, in a workspace kept open, a test holding it.
- The time against a one-line module is measured and recorded in the report; under 9 times, 16 today.

## P3a · Every constant expression compiled and run

`design.md` rule 1.

- `const a = 1 + 2`, `not true`, `"a" == "b"`, an `if`, a `match`, `p.a`, `xs[0]`, a template: each computes, in a
  constant, a field default and a context's constant, a conformance test for each.
- Literal data is read with no run: a build with no runner still reads `package.ista` and data modules.
- A panic, spent fuel, a refused capability and a value that can't be read back are errors at the constant; 5026 is left
  for an open type parameter.
- §5.1 says it.

## P3b · A type from a call

`design.md` rules 2, 4 (the cycle error) and 6 (`of`, `literal`, `union`).

- `type GeneratedOf<R: {}>: keyof(R) = generatedKeys<R>()` reduces at `User` to the union of the literals the function
  gives, and `Omit<User, GeneratedOf<User>>` is the struct without them.
- With `R` open, `Omit<R, GeneratedOf<R>>` is checked in a generic body as `Omit<R, G>` with `G: keyof(R)` is today: the
  same conformance cases pass for both.
- A result outside the bound, a panic and spent fuel are errors at the use, naming the function and its type arguments.
- A function reaching the alias it computes is an error naming each link, whichever is asked first.
- The same call is the same type: two uses fit each other, in one module and across two.
- An edit to the function's body changes the type in an open workspace.
- With no runner the alias is an error where reduced.
- The defects named in `design.md` are fixed, a conformance test each: 5134, 5419, the crash in a key loop.
- §4.6, §8.5, §19 say it.

## P4 · A field's type from a call, and `@CompileTime`

`design.md` rules 3 and 4.

- `type Patch<R: {}> = { [K in keyof(R)]: PatchValue<R, K> }` reduces at a struct field by field; a field computed
  `Never` is absent; with `R` open a generic body reads and builds it key by key.
- `@CompileTime` on a function refuses, at its declaration: a computed alias in its signature or reach, a call of a
  function without it, a lambda in it doing either. Without it the same mistakes are the cycle error of P3b.
- §5.2, §5.5 say it.

## P5 · The ORM on them

- `@Generated` on a field, `@References<Customer, "id">`, `@DefaultValue{0}`; `.generated(…)` and `TableOf`'s second
  type parameter are gone, from the library, its tests, the shop and the README.
- An insert giving a generated field is a compile error; every test of `examples/orm` passes on SQLite and Postgres
  (`ISTA_NIGHTLY=1`).
- `examples/orm/check-speed.ts` measured and recorded.
- What the ORM still can't say well is listed in the report, as the next language gaps.
