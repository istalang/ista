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
  functions). The shop is the one real ORM program in the repository: there the two caches together are worth 4%.
- The human accepted "60 tables at 13 times a one-line check" for P2. With neither cache that is about 15 times by
  CPU time here (24.1 s against 1.6 s).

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

**A + B.** It is the only option here whose lines are surely saved (about −900 beyond step 1, the task's P2 undone
but for the std's layer it generalised), and its cost falls on a synthetic benchmark, not on the one real program.
If the 60-table figure matters more than the lines, **A alone** is the weaker trade (−350 for +27%), and B alone
makes little sense: it leaves the written text keyed to entries nothing keeps.

Not done: no build or count of A or B on real code (the plan gives the human the decision first); the estimates
come from the files and symbols listed. Wall time was not usable at this load.
