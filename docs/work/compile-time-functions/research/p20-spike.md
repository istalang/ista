---
description: what P2's two caches of lowered code (the snapshot's kept entries, the written JavaScript) buy, measured each alone, why one program per snapshot was not built, and which unifications of the kept code were tried and why they do not hold — read before reshaping or deleting anything under lowering/tables/kept, codegen/written-functions.ts or cli/commands/side-runs
owner: p20 (gevi)
status: active
applies_to: ista
---
# P20 spike: a lowered function as an entry by key

## Answer first

- **Step 1 landed** (`18aa1d3f17`): an entry reading an `any` type's variants is kept by no layer. **−154 lines** net
  of non-test source; 60 tables +1.1% work (564.2M → 570.2M blocks), `examples/orm/shop` unchanged (363.3M).
- **The premise behind steps 2 and 3 doesn't hold as the reviews wrote it.** What P2 built is two caches, and I
  measured each alone. On a real project they buy almost nothing; on the 60-table benchmark they buy a third.
- **So the cheapest large saving is deleting them, not reshaping them.** The reshaping (one program per snapshot)
  needs a new way for emitted code to link functions and is a replacement of comparable size: I stopped before it.

## What each cache buys (measured)

One build with two switches, `ista check`, CPU time (user + system, median of 5 interleaved rounds, machine load
about 24) and blocks run (jitless, deterministic):

| | 60 tables in constants | | `examples/orm/shop` | |
|---|---|---|---|---|
| | CPU | blocks | CPU | blocks |
| both caches (today, after step 1) | 15.4 s | 570M | 9.48 s | 363M |
| no written text (E off) | 19.6 s (+27%) | 725M | 9.65 s (+2%) | 373M |
| no snapshot layer (D off) | 23.1 s (+50%) | 880M | 9.88 s (+4%) | 379M |
| neither (the std's layer alone, as before P2) | 24.1 s (+56%) | 923M | 9.83 s (+4%) | 382M |

Blocks count the toolchain's own work, not V8 compiling the code it writes; CPU time has both.

- The 60-table module is the benchmark P2 was built for (60 tables and 60 queries, each a constant, sharing 2,200
  functions). The shop has 8 tables: the data says the caches buy nothing at 8 tables and a third at 60, since the
  gain grows with how many constants share code.
- On one measure, CPU time against a one-line check (1.6 s): 9.6 times today, 15 times with neither cache. (The
  "13 times" the human accepted was elapsed time, P3's 10.3 s.)
- Not measured: an editor's recheck after an edit to a library function, where every constant reaching it is
  computed again in one snapshot, the case the snapshot's layer is for.

## The options, with lines

Counted where I did the work, estimated (by the files and symbols that go) where I didn't.

| | What goes | Lines | Cost |
|---|---|---|---|
| 1 (done) | versions of entries reading `any` variants | −154, counted | 60 tables +1% |
| A | written text kept per function: `codegen/written-functions.ts` (186), `definition/run/written-functions.ts` (40), `side-runs/slot-numbers.ts` (34), the slots in `protocol.ts`/`runner.ts`/`worker-runner.ts`, `KeptCode`/`#slots`/`writtenSlots` in `tables/kept` and `tables.ts`, `Emitting.written` | about −350 | 60 tables +27%, shop +2% |
| B | the snapshot's layer: `snapshot-lowering.ts` (97), `lowering-reads.ts` (63), `named-modules.ts` (101), the snapshot half of `kept-reuse.ts` and `kept-entries.ts` (`over`, `made`, `logged`, the questions), `CleanQuestion`/`repeats` in `requests.ts`, `RecordedClean`'s `sharing`/`again` in `checked-reading.ts`, the evaluator's hand-off | about −550 | 60 tables +50%, shop +4% |
| A + B | both: lowering's tables as they were before P2, the std's layer alone | about −900 | 60 tables +56%, shop +4% |
| F | one program per snapshot (below) | unknown, a replacement | — |

With B gone, a constant lowers its whole program inside its own entry again, so what it depends on is logged by the
entries layer itself: no reads to log by hand, no clean questions to ask again, no `GoneRead`. That is why B deletes
cleanly. P14's `holdsCleanCode` stays, with one reader fewer (P18 is working there).

## Why not F (one program per snapshot), the reviews' larger idea

Both reviews proposed removing the renumbering by giving a snapshot one set of tables. I read the path end to end:

1. **Emitted code links functions as closures of one scope** (`codegen/emit.ts`: `function f12…` in one
   `new Function` body, calls spelled `f12(…)`). A program per constant is a module per constant, which V8 parses
   again each time; a shared program means adding functions to a live scope, which this shape can't do. It needs a
   second linking shape (calls through a table), for side programs alone or for every build.
2. **An `any` type's variants are numbered by name order**, so a later constant's conversion moves the indexes an
   earlier one's functions named. In shared tables every reader is lowered again at each growth, snapshot-wide,
   and a kept run's value, read back by variant index, goes stale. The run's key would have to cover the variants.
3. **A run's key is its Definition's bytes.** Shared tables have no Definition per call; a hash over what the start
   reaches, by key, is new code (about 60 lines), and the edit-moves-nothing property of P13 has to be rebuilt on it.
4. **A lowering stopped by a mistake leaves its tables unfinished**, which is harmless for a program of one
   constant and poisons a shared one: entries need a "mistaken" state and each start a check of what it reaches.
5. **The renumbering by key stays anyway:** the std's layer is shared across snapshots and predates the task
   (431 lines), so `#toKeys`/`#fromKeys` and `requests.ts` remain whatever a snapshot does.

design.md's three reasons against F are answered as the Fable review says (fuel and failure are a run's; the
lifetime is the snapshot's). The reasons above are others, and each is new code. I judge F a rewrite of the side
program path that would not end clearly negative, so by the lead's rule I did not build it.

The middle step the Opus review names (step 2, the lowered function as the value of its revision entry) has the
same catch as 5 and one more: a value in an entry must hold no checker object, while a kept entry asks for callees
"made of an object its snapshot's layer keeps" (`made`), because a key alone can't be lowered from.

## Recommendation

I recommended A + B. **The human ruled that both caches stay** (they matter in larger codebases) and asked for the
kept code to be made DRY instead, with no new mechanism. What that found is below.

## The unifications looked for, after the ruling

| Pair | Verdict | Why |
|---|---|---|
| The written text names a function, type or dictionary by key and a constant by its place among the entry's references | **Not a repeat; tried and reverted** | Naming all four by place (61 lines fewer) fails `test/written-functions.test.ts` on `["floats", "sums"]`: one kept entry holds a different number of references in two programs, since `body` is set only where another member of its family is in the program (`FunctionTable.#bodies`). Keys are what every program agrees on; a constant has none. |
| `KeptEntries.#toKeys`/`#fromKeys` against the written text's `ProgramNumbers` | Not a repeat | One renumbers IR through numbers of the cache's own (a reference field is a number, and a constant's value nests references); the other fills text by the Definition's key numbers, in another thread, with only the Definition. Neither side has what the other reads. Both predate nothing: the first is the std's layer, from before the task. |
| `side-runs/slot-numbers.ts` | Not a renumbering | It names a mutable object of the caller's thread across a message, and tells the worker when it is collected. A key can't stand for it: two snapshots keep different code under one key. Writing the text on the caller's thread would remove it (about −45), by a second hand-off of emitted code beside the Definition: a new mechanism, not built. |
| `tables/requests.ts` against the entries layer's logged reads | Not a repeat | A request is an effect on one program's tables (number this key here), not a read of the revision; the entries layer replays reads by comparing answers and has nothing to compare. From before the task, for the std's layer. The questions half is P18's (`RecordedClean`). |
| `SnapshotLowering`'s table of `true`s, `GoneRead` | Stays | An entry can't hold the value: what is kept of a lowering is decided once its whole program is lowered (`keptOwners`: closed under what each asked), after the entry computed; and an entry outlives its snapshot, so holding the lowered code there would keep every snapshot's (the module's banner). |
| `KeptEntries.function`/`type` hand-over, `#keepMade`'s two branches | **Unified** (`66c62f449d`, −5) | The same object built twice. |

So beyond step 1 the kept code holds one small repeat. Its size is what two caches with different lifetimes, in two
threads, over tables each program numbers its own way, take; the reviews' −600 assumed F.

Not done: no build or count of A or B on real code (the plan gives the human the decision first); the estimates
come from the files and symbols listed. Wall time was not usable at this load.
