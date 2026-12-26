---
status: done
---
PHASE p1b — done
SHIPPED:      `one(1, same fn(b): fn(n: Int): b * n)` checks and `f(2)` runs to 2, as without `same`.
              Cause: `functionFits` (types/fitting/fit/parts.ts) fitted every part exactly when either
              side had a pack, so a result became an equality with an open variable and the scope fixed
              it from the inner lambda's own written parameters (`fn(Int) -> Never`). Now the pack takes
              only parameters exactly; a result fits as with no pack. Held by
              test/conformance/08-generics-and-traits/01-generics/lambdas-giving-functions.test.ista
              (B961's form, nested `same(same …)`, branches each a lambda, two lambdas deciding one
              result, a result made an optional with the pack decided and open, a result made a
              future). B961's row is out of the tracker.
              Two structural commits first: the expectation readers moved out of system-reading.ts
              into types/inference/expectations/ (my first fix pushed the file past 400 lines; the
              move is kept, a cohesion gain the reviewer confirmed), one tsm.json exception dropped.
DEVIATED:     none. My first fix (a reader seeing through an open variable, c26f562960) was replaced
              by the writer fix on the reviewer's finding; its code is gone in 8ae466768e.
PLAN IMPACT:  Behaviour widened beyond B961: a function's result now converts through a pack as
              through none (`fn(Int) -> Int` fits `fn(...A) -> B?` and an async `fn(...A) -> B`).
              No spec line says otherwise (§6.4, §8.1); the human may want to confirm it is wanted.
              Sibling phases touching types/inference: `expectationIn`, `expectationOf`,
              `destinationIn` are now in `types/inference/expectations/expectation-reading.ts`, and
              `anonymous-struct-expectations.ts` beside it; expect import conflicts on merge there.
DEFERRED:     none
DEBT FILED:   none
QA:           skipped — no behaviour beyond the phase's own conformance suite, which the quick tier runs.
REVIEW:       Round 1, "changes required": "Fix cause, not symptom (B.4) / no double standards. The fix
              is in the reader (`toldFromAbove`, expectation-reading.ts), but the cause is the writer:
              `functionFits` in types/fitting/fit/parts.ts. With a pack on either side it fits the
              RESULT with `relation.same` too […] A test that holds the rule, not the instance."
              Round 2, verbatim:
              "REVIEW: phase p1b, re-examined at 8ae466768e
              VERDICT: approve
              Must-fix 1 and 2 and the tracker point are resolved: the cause is fixed in
              `functionFits`, the reader workaround is gone, and the conformance test holds the
              branch, two-lambda, nested, optional and future cases.
              Checked at HEAD: my own branch, two-lambda, `opt`, `optOf` and future probes run to the
              right values. Quick suite passes (14186 tests); typecheck, biome over the checker,
              citations and cohesion are clean. Not run: the slow tier, so the root's `verify` before
              merge is what covers it.
              ARCHITECTURE DOC: still accurate. No new findings, no debt."
RISK:         The slow tier and nightly were not run on the final commit (by the lead's instruction);
              I ran the whole quick tier once, on the first fix, and only the affected files after.
              A conversion of a result through a pack still open (`forwarded` in the suite) runs
              right in the one case tested; wider shapes of it are untested.
