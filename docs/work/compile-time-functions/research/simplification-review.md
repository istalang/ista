---
description: where the task compile-time-functions solves one problem twice, each with the code on both sides, the unification and the lines it would save — read before deciding what to shrink, or adding one more walk, cache, reach or clean check to the checker or the kept lowering
owner: reviewer (kavu)
status: active
applies_to: ista
last_verified: 2026-12-27
last_updated: 2026-12-27
tags: [review, simplification, compile-time, dry]
---

# Simplification review: compile-time-functions

Range `5868d8dbd2..26902be909`, main's part (merge `a070689408`) left out. P16 and P17 were read in their worktrees as
they stand now, uncommitted work included. A second witness, not an instruction: check each finding before acting.

**How sure.** Everything under "both sides" was read in the code. The line counts are estimates from file sizes,
comments included, never from a trial. No unification was built. Two numbers are mine: the cost of a run (finding 3) and
the load time of the runtime. Every other measurement is a report's, and I did not repeat it.

## Answer first

| | Lines |
|---|---|
| Net growth now | +6,451 |
| No language change (findings 1 to 9) | about −2,200 (range −1,700 to −2,600) |
| Five language decisions for the human (H1 to H5) | about −1,700 more |
| Where it could end | about +4,200, or about +2,500 with all five |

It can't go below zero. "What cannot shrink" says why.

**The deepest cause:** the task deleted one twin (the value walk) and built others around the run. A program per
constant needs its functions shared. Sharing needs the clean check split in two. And every "is this instantiation
sound?" became a set and a walk of its own.

## Findings with no language change, by lines saved

### 1. Lowered functions are kept by two caches and renumbered per program · about −600 (450 to 800) · spike first

*clean-dev: DRY, single source of truth, contain complexity.*

**Both sides.**
- The revision's entries already keep results by key, log their reads and replay them after an edit
  (`foundation/structures/memo/entries/`).
- `lowering/tables/kept/` (972 net) keeps lowered functions again, in maps of its own (`KeptEntries.#functions`,
  `#types`, `#readers`, `#made`). It then ties them back to the revision by a table whose value is always `true`
  (`SnapshotLowering`, `lowering reads`), a `GoneRead` for the lowering that is gone, `logged`/`again`, and a walk that
  asks modules "for the asking alone" (`named-modules.ts`).
- One thing gets its table numbers rewritten three times: program to cache (`#toKeys`), cache to program
  (`#fromKeys`), and once more in the JavaScript text, cut at control characters (`codegen/written-functions.ts`, 186).
  A fourth numbering, of slots across threads, follows (`side-runs/slot-numbers.ts`).
- `tables/requests.ts` records what an entry asked for only so that it can be asked again.

**Unify.** Make the lowered function itself the value of its revision entry, its references written as keys. A program
is then a link step: collect what the root reaches, number it once. The std's process-wide layer is the same store with
a longer life. Three steps, each useful alone:

1. **Drop the versions of entries reading an `any` type's variants**: `VariantRead`, `answersAlike`, `#readers`,
   `versions`, `unsettled`, `#putOff`, `taken`. Each program lowers those itself. About −170. No report says what
   versions alone buy, so count it with `orm-tables-kept.slow.test.ts` first.
2. **Put the value in the entry**: `SnapshotLowering`'s closure hand-off, `GoneRead` there, `logged` and the snapshot's
   half of `KeptEntries` go. About −150. A later snapshot could then take a lowered function over, which today it can't.
3. **Link by key**: `keep`/`offer`/`adopt`/`made`, and the text cutting if emitted code names its tables by key.

**Risk.** An `any` type's variants belong to each program. That is the real reason sharing is hard, and a store that
pooled them would let one constant's mistake stop another. Keep them out of the shared store.

### 2. Seven sets answer "what does this generic function leave its instantiation?" · about −450 (300 to 500) · P16 is moving part of it

*clean-dev: DRY, no double standards.*

**Both sides.** Each closes something over the same generic call graph, substituting through each call:

| Set | File |
|---|---|
| `any entries` | `noted-checks/any-entries.ts` |
| `narrowed needs` | `noted-checks/narrowed-traits.ts` |
| `annotation reads` | `noted-checks/annotation-reads.ts` |
| `conversions left` | `noted-checks/left-conversions.ts` |
| `expansion requirement calls` | `expansion/open-requirement-calls.ts` |
| `instances left to callers` | `rules/reach/index.ts` |
| `reduction requirements` (types too) | `noted-checks/reduction-requirements.ts` |

- **The clearest pair:** `any entries` and `conversions left` both collect a body's conversions into an `any` whose
  types name the function's parameters, both from `madeFits`. One asks "does it still fit?", the other "which witness
  does it carry?". The task built the second beside the first.
- They don't agree on the edges. Four follow `passingCallsOf` (waits and carried witnesses included), one follows
  `reachedCalls`, and reduction requirements follow `genericCallsOf`, which has neither. **Question:** can a type
  `match` reached only through a wait's call or a carried witness be missed there? I did not try to build one.

**Unify.** One closed set: the instances a function reaches, open in its own parameters. Each check becomes "for each
instance reached, my function's own items at its type arguments". No check then closes anything.

**Then the graph.** P16 makes a budget "one rule for every way instances multiply". An endless `f<T>` calling
`f<Array<T>>` runs past that budget in this one set. The type-parameter graph over functions (`function-edges.ts` 111,
`#sitedEdges`, `#endlessAmong`, `closedBy`, `#growthOf` in `functions.ts`) then answers a question already answered.
Fields and type `match`es keep theirs. P16 deletes the third graph (`written-arguments.ts`, `chain-edges.ts`,
`#edgesOf`); this is the same argument taken one step on.

**Risk.** A set of instances is larger than a set of filtered items. Measure `examples/orm/shop` before deciding. The
error would say "past its budget" where it now says "endless".

### 3. The literal reader is a second lowering, kept for speed · about −370, and its property test

*clean-dev: DRY. It breaks the design's own invariant 9, "one producer of values".*

**Both sides.** `rules/computed-values/literal-value.ts` (280) and `literal-variants.ts` (112) decide conversions into
unions, numeric fits, defaults, argument binding and field layout. Lowering decides each of them again
(`functions/fits/`, `values/struct-values.ts`, `values/variant-values.ts`). `annotations/value.ts` then needs two kinds
of value, `shared` and `perInstance`, because the reader works with a type parameter open and a run doesn't.

**What it buys.**
- P3: without the variant half, a manifest command cost +147 ms, over the criterion of 100.
- P7: a command that runs anything in the worker costs about 80 ms more; a worker takes 113 to 130 ms to load.
- Mine, in process, two runs each at load 8: 300 constants `P{x: 1, s: "a"}` took 47 to 58 ms read, and
  `P{x: 1 + 1, s: "a"}` 287 to 397 ms run. So **about 1 ms a value**, lowering included. Loading the runtime after the
  compiler took 49 to 76 ms.

So most of the cost is likely the thread, not the values: P3 counted 204 annotation values over all the examples,
about 0.2 s if every one ran.

**Unify.** Lower every value. Where the lowered program has no loop, no recursion and no arithmetic, its memory is
bounded by its text, so run it in the caller's thread on the in-process runner that exists. About 30 lines decide that
from the Definition. An annotation naming a type parameter is then always computed per instance.

**Gate.** Measure `ista verify` on `examples/hosted-app/uikit` first (P3's case). If the runtime's load alone breaks the
100 ms, keep the reader and say in its banner that it is a cache with a price. Two behaviours change: the toolchain's
own annotations naming a type parameter in a literal become 5914, and an annotation's failure shows only where an
instance reads it.

### 4. "Does the code this value runs hold a mistake?" is answered five ways · about −300

*clean-dev: DRY, local reasoning.*

**Both sides.**
- `CheckedClean`'s own questions, walking all the constant reached (`ReachedMistakes`, `entries.newNotesRead`).
- `CheckedClean.shared()`, asking the item alone (`holdsCleanCode`, P14's entry).
- `RecordedClean` in `lowering/checked-reading.ts`: `before`, `sharing`, `settled`, `again`, a stack and a list of
  questions put twice.
- The questions kept with each entry and asked again on reuse (`requests.ts`, `kept-reuse.ts` `#takenOver`,
  `lowering-reads.ts` `sharedReads`).
- `UsedCode.isMistaken` for a build (older; it answers for a whole build, so leave it).

**Why it is one problem.** P14 showed that "is this item clean" can be an entry of the item, and no diagnostic changed.
The constant's walk stays only for what the constant itself instantiates.

**Unify.** Two entries: an item is clean (exists), and an instance is sound (`NotedChecks.problemInstantiated` by
`instanceKey`). Lowering asks both of each function it names. No answer is then the constant's own, so a shared result
needs no second asking: `ownSoFar`, `shared`, `settled`, `before`, `again`, the question log, `ReachedMistakes` and
`newNotesOfReads` go. `constantRun` is noted from the list of what was lowered.

**Risk.** P2's two regressions were both at this boundary, and P3's report says to watch it. Take QA's
`constants-sharing-edits` and `constants-sharing-mistakes` as the floor. Do this before finding 1: it removes the
reason entries must log questions.

### 5. P17 builds its own reach beside the ones there are · about −180 · still moving

*clean-dev: DRY, simplify the problem.*

- **`neverRunReachedBy` and `reachedRunning`** walk, before a run, what the run reaches. Lowering already names every
  declaration that run reaches, branches never taken included, and asks `CleanQuestions.named` for each. "Is it
  `@CompileTime{false}`?" is one more line there. The path is the chain of entries being lowered. About −60.
- **`LeftDefault`** makes each default a node of its own, with a weak map to give it an identity. Every other reach
  takes a struct's fields function as one piece of code (`runCodeOf`). Doing the same refuses a few more programs, with
  a simple way out. About −60.
- **`Brought`** is a second graph of "this code runs that code", beside `Expansion`'s `expansion runs`. Give that one
  its sites and names, and close over it. About −60.

### 6. Constants, annotations and aliases each keep their own computed value · about −90

*clean-dev: no double standards.*

**Both sides.** The request is one (`ValueOwner`), but three units each hold a table of values, an equality, a cycle
stand-in, a cycle report and a call of `checkedCleanOf`: `constants.ts` `#values`, `annotations/value.ts` `#values` and
`#instances`, `computed-aliases/index.ts` `#reductions`.

**Unify.** One table of computed values keyed by its owner, giving `Computed`. Each unit reads it and only words its
own report.

### 7. The runner's threads carry small duplicates · about −90

*clean-dev: DRY.*

- `in-process.ts`, `in-worker.ts` and `per-fuel.ts` (63 together) are one memo by fuel written over three files. One
  file with two makers does it. About −30.
- `slot-numbers.ts` with its `FinalizationRegistry`, and `released` in the protocol, exist so the runner can forget.
  Name the snapshot in each request and let the runner keep the last few snapshots' functions. About −30.
- `requestKey` hashes every program's locations, for the few runs that print a trace (P13). Key by code alone and run a
  traced one again each time it is asked for. About −30. The cost: a constant that fails runs once more per check.

The three threads themselves are the human's decision, and I found no smaller shape that blocks and survives a death.

### 8. An annotation's check lists every kind of declaration by hand · about −80

*clean-dev: DRY.*

**Both sides.** `declaration-annotations.ts` (152) has a table of eleven kinds that mostly says "check this node's
annotations at its place". Its last function already does it the general way for statements: walk the nodes, and check
each that has annotations.

**Unify.** One walk over the declaration, with one table from a node's kind to its place. Suites, `@HoldsAlive` and a
struct's JSON names stay as they are.

### 9. Reach is put together three times · about −70

*clean-dev: DRY.*

**Both sides.** `rules/reach/index.ts` `reachedCalls`, `rules/reach/run-calls.ts` `callsRunBy`, and
`expansion/run-code.ts` `callsReached`. The first two each hold the same loop: held types, each once by key, their
entries' calls, those calls' witnesses. The calls of witnesses carried into an `any` are in the second, missing from
the first, added back by the third, and added once more in `passingCallsOf`.

**Unify.** `callsRunBy` is the one list. `reachedCalls` is that list kept to what names the function's own parameters,
plus the computing calls.

## Language decisions that would delete code

Each needs the human. My grep of `.ista` files in `examples`, `src` and `website` found no `is any(` or `case any(`
(one written through an alias would not show), and no annotation value naming a type parameter.

| | Rule | Deletes | Lines |
|---|---|---|---|
| **H1** | A test or pattern may not take a value out of an `any` as another `any` naming a new trait (`x is any(Goes)` on an `any(Named)`), nor test a type parameter so. The way out: ask for both traits where the value is put in. | `expansion/held-*.ts` (742), `FoundIn` and `placingRun`'s plumbing, `heldPairs`/`heldConversions`, the `read` half of `left-conversions.ts` | about −1,000 |
| **H5** | Drop the positive half of `@CompileTime`; keep `{false}`. By design it only moves where a mistake is reported, and the cycle error stays behind it. | most of `compile-time.ts` (462 in P17), `named.ts`, `layout-names.ts` | about −400 |
| **H2** | A union meets a type parameter's condition only where each member does. | errors 5156 and 5157, `any-entries.ts`, `narrowed-traits.ts` | about −150 after finding 2 |
| **H3** | An annotation's value may not name its declaration's type parameters; its type still may. | `perInstance`, `annotationValueAt`, `computeValues`, `computeRead` | about −100 |
| **H4** | The type `annotations<X, …>` asks for is one `any` or struct type, never a union. | error 5962 and the check at each instantiation | about −60 |

- **H1 is the best trade in the task.** It is the largest single piece, no program in the repository uses what it
  serves, and it also ends the open debt where `check` passes a chain a build refuses (`debts.md`, line 23, in P16's
  worktree). It takes away something that worked before the task, though.
- **H2 is the root of the family.** Generic code is checked once, but one rule of §8.2 lets a union meet a trait only
  whole, so the check isn't true of every instance. The `any` checks at instantiation exist to repair that. Check the
  std's `toJson(self: Json)` first: §8.2 says `Json` relies on the rule today.
- **H5 goes against a decision the human just made in P17.** Listed for its cost, not as advice. A middle way: refuse
  only names of computed aliases the function writes itself, never those deep in a type it names. About −100.

## Code that exists only for speed

| Code | What it buys, by whose measure | Earns its lines? |
|---|---|---|
| `tables/kept/`, `requests.ts`, `written-functions.ts` | P2: 60 tables, 16.8 s to 11.5 s; 25,140 functions lowered to 2,459 | The sharing does. Its shape doesn't (finding 1) |
| Versions of entries reading variants | Not measured apart | Unknown: measure, or drop |
| Literal reader | P3: 147 ms on a manifest command. Mine: about 1 ms a value | Doubtful (finding 3) |
| `holdsCleanCode` (P14) | Whole check at 240 fields −14% | Yes; it can replace more (finding 4) |
| `kept-twice/lives.ts` (86) | P15: 139 to 61 million blocks, with the change it is part of | Yes |
| `algebraMembers`, `keysOfFields` (P15) | 228 to 139, and 61 to 32 million blocks | Yes, small |
| `indexed.ts`, `cut-fields.ts`, `default-reads.ts` (P8, P10) | 12.9 to 4.1 times the work for 4 times the fields (P10) | Yes; each fixes the cause |
| `requestKey`'s locations (P13) | No rerun when a line moves; time not measured | The idea does; the second key doesn't (finding 7) |
| `stdReads` in `held-members.ts` | Its banner: 6.6 s of a 16 s test file | Goes with H1 |

## What cannot shrink, and why

About 2,500 lines are new things, not repeats:

- **Types from a call:** the alias, its bound, reading a `Type` back, its failures and its cycle's links.
- **The run bounded:** the worker, its supervisor and the prices of what code builds. Fuel can't see a heap.
- **One cycle mechanism** (`entries/cycles.ts`). It is already the unified one and replaced two.
- **Reading annotations by trait**, one path for the checker and lowering (`annotation-answers.ts`). It is well shared.
- **Work made linear in the fields** (P8, P10, P15), and the lambda and literal inference (P1b, P1c, P12). I read
  P1c's and P12's changes only in part and claim nothing about them.
- **The std's functions** in Ista, and the syntax for all of it.

What the task deleted (1,196 lines of value walk, the annotation tables) was smaller than what a run needs around it.

## Order

1. **Ask the human H1 first.** It decides whether about 1,000 lines are worth improving at all.
2. Finding 4, then 1 step 1, then the rest of 1.
3. Finding 2 once P16 is merged, 5 while P17 is still open.
4. Findings 6 to 9 are small and independent. Finding 3 waits for its measurement.

## Root causes

1. **Each phase was asked for one behaviour and proved it, so each built the set, walk or cache it needed.** The seven
   sets are seven correct phases. No one owned the question "what does this instance reach, and is it sound?".
2. **"Refuse exactly what would fail" was the bar for rare programs.** `held-*.ts` follows every value through every
   move so as never to refuse too much, for a feature no example uses. The project's rule for lifetimes, refuse a
   little more and give a way out, would have fit here.
3. **A program per constant is the unit of running, but a function is the unit of sharing.** Findings 1 and 4 are the
   price of that mismatch.
4. **Speed was judged by the whole, never by the part.** P2's report gives one number for four mechanisms, so nobody
   can say which to delete.
