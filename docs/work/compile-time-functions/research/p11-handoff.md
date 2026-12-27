---
description: P11's state after six review rounds and one QA round, and the shape to build next — read first when resuming P11 (the rework making its two closures one, and the single record of a read out of an `any`)
owner: P11's implementer (rofa)
status: active
applies_to: ista
last_verified: 2026-12-27
last_updated: 2026-12-27
tags: [handoff, compile-time-functions, p11]
---

# P11 handoff

I am **rofa**, the implementer fork of phase p11 of `compile-time-functions`, in worktree
`/Users/arash/Projects/istalang/.work/compile-time-functions--p11`, branch `feat/compile-time-functions--p11`.
Parent: **hana** (the lead). Report: `reports/p11.md`, now `status: blocked`; rewrite it when the phase is done.
Scope and criteria: `plan.md § P11`. Design: `design.md` rule 7, approved by the human. Neither changes without
asking hana first.

## Where it stands

Committed, and passing 9,216 tests of `src/compiler` + `test/conformance` at `a9768fbb9e`:

- **A read by trait** puts each annotation it takes into the `any` asked for. Judged where the read is decided
  (`noted-checks/annotation-reads.ts` `reading`), its chain ended by a cycle over declarations and function type
  parameters (`noted-checks/annotation-chains.ts`).
- **A read out of an `any` as another** (`x is any(B)` then `x` read; a pattern's name) is found per module over the
  code it runs, and by a build and a constant's run over the code run, through one `HeldClosure`
  (`expansion/held-closure.ts`, `expansion/held-members.ts`). What it finds joins a code's conversions through the
  `FoundIn` view (`expansion/run-code.ts`), so `puts`, `callsReached` and the edges treat it as a written one.
- Reviewer **lezo (r35)**: approve with debt at `a9768fbb9e` (sixth round).
- QA **nihe (r36)**: **fail** at `b4a2e3bb72`, four cases, each a failing conformance file it wrote (committed):

| # | Case | File |
|---|---|---|
| 1 | a name bound to the tested value: `if x is any(Goes) as g: g.goes()`, `case any(Goes) as g`, `case (any(Goes) as g, _)` | `test/conformance/08-generics-and-traits/03-trait-objects/entries-read-through-bound-names.ista` |
| 2 | a test on a value of a type parameter: `fn ask<T>(x: T)`, `if x is any(Goes): return x.goes()`, `ask(Box<Int?>{v})`; also `T: Named`, `T \| Int` | `…/03-trait-objects/entries-test-of-type-parameter.ista` |
| 3 | a value put into an `any` by a witness with an open type parameter (`get<T>(self: Keeper<T>) -> any(Named): Box<T>{self.v}`, `Keeper<Int?>` put into `any(Gets)`), then `holder.get()` read out as `any(Goes)` | `…/03-trait-objects/entries-read-out-of-any-through-witness.ista` |
| 4 | an endless chain through a read by trait **and** a type test: `counts<S>` reads `annotations<any(Named), S>()` and tests `each is any(Counts)`; `@Box<Grow<Array<S>>>{1}` on `Grow<S>`; expected 5111 | `test/conformance/05-declarations/05-annotations/invalid-annotations-read-without-end-through-test.ista` |

All four: `check` clean, `run` at lowering's unreachable. Run them:
`npx vitest run test/conformance/08-generics-and-traits*.test.ts test/conformance/05-declarations*.test.ts`.

## What to build

### A. One record of a read out of an `any` (cases 1, 2)

Today `CheckedBody.heldReads` (`wiring/body/facts/body-facts.ts`) reconstructs reads from three records: narrowed
reads (`NarrowedReads.narrowed()` + the read's type), a binding's `own`, and `member` steps of a binding's `path`.
Two fall between:

- **Case 1:** an `any` pattern binds through a `downcast` path step (`surface/patterns/checked-steps.ts`
  `{ kind: 'downcast', to }`), which carries no `from`, so `heldReads` can't say what it is read out of. Give the step
  its `from` where it is built (`constructs/patterns/walk/selecting/downcasts.ts` knows `own`), and read `downcast`
  steps beside `member` ones. Check the tuple form (`case (any(Goes) as g, _)`): its step follows a position.
- **Case 2:** the read's type is the **meet** `T & any(Goes)`. Left to the call and mapped at `T := Box<Int?>`, the meet
  normalizes to `Box<Int?>` and the `any` is gone, so `heldConversions` finds nothing; yet the instance calls
  `goes<Int?>` for the value. So a read must keep **the `any` types it reads into as written**, taken before any
  substitution: the `any` members of the type read, and the `any` parts of a `meet` member. Shape:

  ```ts
  interface HeldRead { site; from: Type; member: Type; into: readonly AnyType[] }   // into: read off member now
  // left to callers as { kind: 'read', from, member, into }, mapped: from/member by mapping.type, into by mapping.any;
  // targets once mapped = mapped `into` ∪ the any members of the mapped `member` (the `x is T`, T := any(B) case)
  // per target `to`, per holder h of `from` not held as `to`: h an `any` → a move; h known and canHold → a put
  //   { to, member: h } (case 2: Box<Int?> into any(Goes)); h not known → left again
  ```

  `awaitsReading` (`types/fitting/any-conversions.ts`) is the one predicate shared by the gate
  (`HeldMembers.#readsIn`) and what is left (`RunCodeReads.#left`): keep it one, and keep it excluding `T` out of a
  `T?` (a member `from` holds as it is), or every generic function narrowing an optional opens the gate and a check
  reads bodies it must not (`expansion/functions.test.ts` "checks no body a module's own generic functions don't
  reach" fails then).

### B. One closure over instances (cases 3, 4)

Two walks exist and each is blind to the other:

- `HeldClosure.add` grows over **code** (`RunCode`), takes each code's conversions, finds moves, and adds the
  functions the found conversions' witnesses run. Concrete types reach it only where `RunCodeReads.conversions`
  maps what a generic callee left (`#left`) at a **written** call (`#reached(code)`).
- `AnnotationChains.followed` grows over **instances** (a function at its type arguments), follows the witnesses a
  decided read's annotations carry, learns symbolic edges per step, and stops at a growing cycle.

Case 3 needs what a generic function left to be mapped at a **carried** call too (the witness `get<Int?>` a
conversion carries), and case 4 needs an instance a **found** conversion carries (`counts<Grow<Array<Int>>>`) to
have its reads decided and followed, with the cycle check seeing both kinds of step.

The shape: **the closure's worklist holds carried instances beside code.**

1. A made conversion that is a put (`isPut`) gives `witnessCallsPutIn` (`rules/reach/carried-witnesses.ts`): each
   call is an instance. So does a conversion found.
2. For each instance not seen (`instanceKey`, `annotation-chains.ts`):
   - what its function left, mapped by the call (`RunCodeReads.#left` + `typeMappingOf`): more conversions,
     sited where the conversion carrying it is;
   - the reads it decides (`AnnotationChains.decided` → `#taken`): more conversions, sited there too;
   - one **step** of edges for the cycle check (below).
3. The walk stops at a growing cycle (`growingAmong`, `expansion/edges.ts`) and says so; the module's check and the
   run report 5111 at the conversion that started the chain, never following it further.
4. `AnnotationChains` becomes that walk's step maker for any carried call, not only a read's. Its `Carried`
   (`annotation`, `read`, `asking`, `isWitness`) generalizes to: the **open member type as written** (an annotation's
   type on its declaration, or a left conversion's member in its function), the **type parameters it may name**
   (the declaration's, or the function's), the parameters the `any` put into names (`asking`), and whether the
   carried call takes the member as its receiver. `#subjectEdges` and `receiverArguments`/`argumentsRead`,
   `asksWhole` stay as they are: whole only where written, else expanding.
5. `noted-checks/annotation-reads.ts` `reading` keeps asking the same walk (`followed`) for a decided read: one walk,
   two askers.

"Carried calls leaving through `passingCallsOf`" (hana's words): `rules/reach/index.ts` `passingCallsOf` already
adds the calls of witnesses carried by `conversionsPutBy(body)`. It is per function and must stay independent of
what the program finds (a per-function entry reading a module-level one is the cycle and the pollution below). So
the generic side stays "left to the calls" (`#left`), and the closure does the mapping at carried calls. If that
turns out not to reach a generic caller of a function whose witness puts the value in, the left set must close over
carried calls as `passingCallsOf` does: `closedOverCalls` already takes `passingCallsOf` as its edges, so check
first whether `#left` is closed through them (I believe yes, untested).

### Constraints that shaped the current code (don't undo)

- **A build and a run don't run a module's check.** `ista run`/`build` check by use (`used-code/index.ts`,
  `Expansion.run()`); a constant's call is judged by `constants/checked-clean.ts`. Anything only `Expansion.check`
  notes is invisible to them. `expansion/held-members.test.ts` holds a check and a build to one answer: add every new
  shape there, with **no helper in the shared text that opens the gate by itself** (lezo's round 5).
- **Nothing a constant's run asks may read bodies it doesn't run.** A module-level entry read inside
  `checkedCleanOf` takes other items' errors as the constant's own (`reached.any()`), and the constant silently
  isn't computed (`invalid-constant-calls.ista` lost all its 5971s). So `RunCodeReads`' tables are written-only and
  what is found comes as a view (`FoundIn`): the module's from `HeldMembers.foundIn`, a run's from its own closure.
- **A constant's run reports nothing** for a found instantiation: it asks `ExpansionRun.failsCarried()`
  (`NotedChecks.problemInstantiated`, silent), and the module bringing the value and the read together reports.
  Noting it at the constant duplicated the error.
- **Cost is per program, and tests check thousands of programs.** The gate `HeldMembers.#readsAnywhere` decides by a
  pattern's names (`mayNameAny`), keeps each tree's patterns (`patterned`), and keeps the std's answer by its trees
  (`stdReads`): 1.4 ms per program otherwise. Detector: `functions/clashes/index.test.ts`, "don't depend on which
  function is declared first": 15 s on the base, 17 s now, 38 s without the cache.
- **Conformance on an open type can't decide a chain's edge** (`Box<Grow<Array<S>>>` into `any(Counts)` is refused
  with `S` open where the witness asks `S: Describe`), so edges are learned from the instances visited.

### Rejected, with why

- Found conversions as a side path with their own edges, notes and run logic: each consumer did less than the
  written path (lezo round 1: build, generic put, growth, a read by trait into a test).
- A depth bound on a chain: doesn't tell endless from deep; ran a check out of memory (P9).
- Every asked-type edge expanding: refuses one instance reading itself (`Counts<X>`); `asksWhole` now.
- Edges by where a concrete argument occurs in the next one: misses growth through a receiver taking an argument
  apart, and through a computed type.
- A gate over every module's entries per program: 1.4 ms each from verifying the std's body entries.
- `awaitsReading` as "a type isn't known": opens the gate for `T` out of `T?`.
- Reporting a found conversion once, at the first value of that type: it named a value that doesn't feed the read.

## Files

- `src/compiler/checker/constructs/declarations/expansion/`: `functions.ts` (`Expansion`: check, run, edges),
  `run-code.ts` (`RunCodeReads`: conversions, `#left`, `FoundIn`), `held-members.ts` (gate, found, reporting),
  `held-closure.ts` (the closure, `MadeConversion`, `Found`, `carriedBy`), `held-members.test.ts`.
- `…/noted-checks/`: `annotation-chains.ts`, `annotation-reads.ts`, `index.ts` (`instantiated`,
  `problemInstantiated`, `conversionsRead`).
- `src/compiler/checker/types/fitting/any-conversions.ts`: `conversionsPutBy`, `conversionsReadBy`,
  `heldConversions`, `awaitsReading`.
- `src/compiler/checker/rules/reach/`: `carried-witnesses.ts` (`witnessCallsPutIn`, `callsPutIn`),
  `unwritten-instantiations.ts`, `index.ts` (`passingCallsOf`).
- `src/compiler/checker/surface/body/checked-body.ts` (`HeldRead`, `heldReads`), `wiring/body/facts/body-facts.ts`,
  `constructs/narrowing/narrowed-reads.ts`, `contexts/passes/passes.ts` (`entriesByPass`),
  `surface/patterns/checked-pattern.ts` (`everyNameBound`), `checked-steps.ts`.
- Lowering, for what it really does: `lowering/values/members/holdings.ts` (`heldVariants`, `holdingOf`),
  `held-steps.ts` (`readHeld`), `synthesized/trait-objects.ts`.
- Docs changed: `docs/spec/05-declarations/05-annotations.md`, `08-generics-and-traits/01-generics.md`,
  `03-trait-objects.md`, `docs/arch/architecture.md`, `docs/reuse/calls-and-resolution.md`, `design.md` rule 7.

## Working rules

- **Heavy tests (the human's):** single test files while iterating; `src/compiler` + `test/conformance` after a
  rework (about 5 min, through `herd queue`); the whole quick tier at most once more, before the last examiner
  round; no slow tier beyond files touched, no nightly, no verify. Build probes with `herd queue -- npm run build`,
  then `node dist/cli/main.js check|run <file>` **from the file's folder**.
- **Examiners, one at a time:** fix, commit, `herd recheck p11 --role reviewer` (lezo) until it approves, then
  `herd recheck p11 --role qa` (nihe), then the reviewer again if QA's fixes staled it. Facts only to them.
- **Never change `src` while an examiner reads the worktree.** I did once, for a measurement. The cost figures in
  `design.md` rule 7 (shop +3.5%, showcase +1.6%) predate the last commits: re-measure when no examiner is running
  (base `176c9378c0` built into `dist-base`, runs interleaved by
  `/private/tmp/claude-501/s/988158868430/scratchpad/p11/time2.py`), or copy the worktree for it.
- macOS `sed` has no `\b`: rename with python. `git checkout -- <file>` drops every uncommitted change in it.
- The lint counts: 400 lines a file, one class a file, no import cycles, one exported name per folder
  (`test/exported-names.test.ts`).
- Debt filed by the reviewer, old, the human's to decide: `debts.md`, a value in one `any` member of a union tested
  as another crashes the run. Its fix touches `heldConversions`.
