---
status: done
---
PHASE p1a — done

SHIPPED:
- Lowering a field loop is linear in its fields. Lowering's work for `tableOf<R>()` at 240 fields is 4.0 times
  that at 60 (14.2 times before), held by `test/examples/orm-table-growth.slow.test.ts`.
- A constant's run lets go of its program: 480 generated tables of 15 columns with a query each check under
  Node's default heap (peak 2.66 GB, 254 s on the loaded machine; QA measured 2.9 GB, 95 s). Before, they
  crashed at 4 GB.
- Compiled output is unchanged: the bytes of every side program run for the constants of every example
  package, the std's modules loaded with them, hash the same before (`653be92653`) and after (`93a43919bd`).
  86 programs, each list sorted, both lists `a309c72943d9e348…` by SHA-256. The std checked alone runs no
  constant program. QA compared 107 programs by full definition bytes: identical.

Five places were quadratic, not three:
- `changedBeforeUse` (`checker/surface/flow/held-reads.ts`): walks back from the uses to the read's block,
  never forward to the function's end.
- `alike` (`lowering/flow/field-loops/aligned.ts`): a pass's shape states the registers it owns
  (`shapeOf`'s `held`), not the whole function's.
- `#isValues` (`lowering/flow/writer.ts`): a set of the registers given, beside the map.
- `layoutOf` (`lowering/flow/layout.ts`): a pass's blocks read off the dominator tree, and grouped by pass
  once. Not in the research.
- `passBody` (`lowering/functions/frames.ts`): a loop's passes indexed by field. Not in the research.

How work is counted (`test/work-counts.test-kit.ts`, indexed in `docs/reuse/testing.md`): the blocks of the
build's code a run of the built `ista` entered, by file, from `NODE_V8_COVERAGE` under `--jitless`. V8's
counts taken with the JIT on are wrong: a quadratic walk's count fell as its input grew fourfold.

DEVIATED: none from the plan's scope. Two readings of it, for the lead to know:
- The growth criterion is measured on lowering's work (the build's `compiler/lowering/` and
  `compiler/checker/surface/flow/`), as it is worded. The whole `ista check` grows 6.2 times, from work
  outside lowering, filed as debts.
- The growth test is a slow-tier test (it runs the build, three checks without a JIT, 22 s alone).

PLAN IMPACT:
- P2 and P3 edit `constant-evaluator.ts`: a run's entry is asked with `AskedRun`, a holder `compute` empties.
  A `WeakRef` doesn't work there (what one refers to is kept until the job ends, and a check is one job).
- `FieldLoops` no longer tracks scattered passes: the layout lays a pass's blocks in one piece.
- `dependency-layers.mjs` lists `surface/body/checked-iteration.ts` for lowering.

DEFERRED: none.

DEBT FILED (`debts.md`, all old, found now, for the human):
- Checking a struct's declaration is quadratic in its fields (the checker's declaration layout).
- Running a table's program and reading its value back grow faster than its fields (releases, equality).
- `memberOf` copies the function's register table once per pass of a field loop.

QA (niteva, r19), verbatim:
> QA p1a: VERDICT pass (approve recorded).
> VIOLATIONS: none.
> Verified: C1 — growth test passes; own all-dist count 240/60 past the 2-field baseline: lowering 4.0x,
> checker/surface 4.6x, definition 5.3x (before: 8.1/15.5/14.5). C2 — 480 tables x15 cols + query each: check
> passes, default heap 4192MB, 95s, 2.9GB peak RSS. C3 — 107 side programs of all examples/ packages
> byte-identical (full definition bytes) to 653be92653, same check output; std has no constant calls.
> TEST ADDED (committed 7a5901125e):
> src/compiler/checker/constructs/declarations/constants/constant-run-memory.test.ts — quick, 2s: a run's
> program is collectable, across an edit; fails on the old evaluator.
> UNCOVERED: the A3 fix (writer #isValues) is a built-in scan, so no count test can hold it.
> NOTE: debts.md cites reports/p1a.md, which isn't in the tree; make sure the report (with the C3 comparison)
> lands or drop the citation.
> ROOT CAUSES: none.

QA rechecked `fed87bb1b5`, its test reworked: approve recorded.

REVIEW (mizafe, r16), verbatim. First round, at `679b0e0b7f`: changes required, six points (a register
counter, a dead search and a walk's branch each guarding a case the flow rules out; a second spawner in the
test kit; the run's let-go in the caller; a type rebuilt around the layer list). All applied in
`93a43919bd`. Second round:
> REVIEW: phase P1a, re-examined at 93a43919bd. VERDICT: approve. Points 1 to 6 are resolved by the diff, and
> your answers settle the three questions. The invariant as a comment in writer.ts is fine: #defineTemporary
> binds only where nothing is known. I read the diff only and ran nothing on this commit. One thing to
> confirm in reports/p1a.md: that the growth test passed on 93a43919bd, since its three runs now go one
> after another under the same time limit and the count goes through NODE_OPTIONS. No new findings.

The growth test passed on `93a43919bd`, its three runs one after another: 22.5 s.

Third round, at `7a5901125e` (QA's test): changes required, one point, the test's own garbage collection
where `collectWhile` (`test/garbage.ts`) is. Applied in `fed87bb1b5`, over a `FinalizationRegistry`: a
`WeakRef` read in the helper's loop keeps what it reads. Fourth round:
> REVIEW: phase P1a, re-examined at fed87bb1b5. VERDICT: approve. The garbage-collection finding is
> resolved. I ran the test: it passes, and it fails with the let-go line removed (ran 2, held 2). You were
> right about the WeakRef: my suggested loop would have kept the programs alive, and the
> FinalizationRegistry is the better way. No open findings.

RISK:
- `writer.ts` holds the registers given in a set and doesn't assert that a value is given one only once
  (the file is at the line limit; a comment states it): the reviewer measured no second give in 185,000.
- The quick tier ran whole once, on `679b0e0b7f` before its lint fixes (14,181 passed); after each later
  change only the touched folders' tests ran. The slow tier never ran whole.
- The growth test takes 22 s alone, so near a third of its 120 s limit on a loaded machine.
