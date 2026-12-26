---
status: done
---
PHASE p1c — done
SHIPPED:      An array literal of many lambdas with no result type checks in about its length: 200 lambdas ask 4.0
              times the fits and widenings of 50 (29.5 times before, measured at 15 against 60), and check in 286 ms
              where the tracker had about 50 s. Cause: each placeholder's expectation joined every sibling judged
              before it, for every placeholder still waiting, at each step. Fix, two parts: `loweredTypes` gives a
              join each alike lower bound once (`givesAlike`), and `waitsOn` takes what the others give as a thunk,
              read only where the inputs reach a variable still open. Held by
              `constraint-scope/many-placeholders.slow.test.ts`. Tracker P81 removed. Commit 74ebd3459e.
DEVIATED:     none
PLAN IMPACT:  none
DEFERRED:     none
DEBT FILED:   none
QA:           skipped by the brief: no behaviour beyond the phase's own tests; the whole quick tier passed unchanged
              (662 files, 14,178 tests), typecheck and cohesion clean, lint clean on the touched folders.
REVIEW:       VERDICT: approve

              QUALITY — must fix: none
              QUALITY — filed as debt: none

              CORRECTNESS: no defect found. What I checked:
              - Criterion met. Counted work (fits + widenings) at 50/100/200/400/800 lambdas:
                2355/4705/9405/18805/37605, so linear; 200 is 4.0x of 50.
              - The test holds both halves of the fix. In a scratch copy, with eager waitsOn and the dedupe kept, it
                fails (128009, limit 92190); with lazy waitsOn and the dedupe reverted, it fails (486609, limit
                225144).
              - Dedupe is sound by reading: givesAlike compares every field loweredTypes reads (type, fresh, joined,
                numeric), the first spelling is kept in order, and all three readers of the result (sameTypeOf,
                unionOf, joinOf) are indifferent to repeats.
              - test/conformance and src/compiler/checker/types, quick tier: 5139 passed, 1 skipped, none failed.
                Root tsc reports nothing.
              - Not checked: lint (biome ignored the paths when I called it directly on the files), the rest of the
                slow tier.

              NOTES (no action asked)
              1. Elapsed time is not as linear as the count: one run each, 200 = 376 ms, 400 = 875 ms, 800 = 2832 ms
                 (7.5x for 4x the lambdas). Something the test doesn't count still grows faster at 800; I did not
                 profile it. It is outside the criterion, and 200 lambdas went from the tracker's ~50 s to under half
                 a second.
              2. Reuse is right: distinctItems with its key, sameNormalForm and typeKeys are the existing units, used
                 as join.ts already uses them.

              ARCHITECTURE DOC: nothing in this diff changes a layer or a contract.

              ROOT CAUSES
              The scope asks each waiting placeholder afresh at every step, so any per-placeholder read of all the
              others multiplies. The phase makes those reads cheap or skips them, the simple choice here; note 1 may
              be what is left of that shape.
RISK:         The count test is in the slow tier: in the quick tier, whose files share one module graph, its
              `vi.mock` spies were sometimes not applied (it counted nothing and failed once in a batch run). The
              other quick tests using `vi.mock` may share that hazard; not examined. What still grows faster than
              length at 800 lambdas (2.4 s) is cheap scans: each step's join reads every bound given so far, since
              bounds are kept one per use. The full lint ran before my last test edit; after it, biome on the touched
              folders only. Slow tier beyond the one file not run, per the human's instruction.
