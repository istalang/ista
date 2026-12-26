---
status: done
---
PHASE p1g — done
SHIPPED:      A Definition's functions, fields and type layouts have no `annotations`: the schema fields, the three
              validation paths, the fingerprints' blanking, the run projection's dropping (`runField`, `runFieldOf`,
              `typeEntries`' `fields` parameter), lowering's header and layout writers, the `annotationValues` seam and
              function are gone; the Definition format is version 31 (run tables' format unchanged: a run never read
              them). `definition.md` says it (version note, the lowering table's rows, validation's list).
              Measured, `ista build` before (653be92653) and after:

              | | before | after |
              |---|---|---|
              | `examples/orm/shop` JavaScript | 1,998,331 | 1,989,044 (9,287 fewer) |
              | `examples/orm/shop` `--release` | 1,049,105 | 1,043,722 (5,383 fewer) |
              | `hosted-app/ista/showcase` (`app.ista`) JavaScript | 3,431,282 | 3,430,617 (665 fewer) |
              | `hosted-app/ista/showcase` `--release` | 1,752,033 | 1,751,464 (569 fewer) |
              | interface JSON, both (111,302 and 72,837 bytes) | | the same but `program`, the hash |

              Tests: the three that read the columns are restated as what a read gives. Two cases added to
              `annotation-reads.test.ista` (a lambda an annotation holds called through a read; a variant's defaults
              filled); `computation/variants.test.ts` deleted, `lambdas.test.ts` and `annotations/constants.test.ts`
              keep what they check without the columns; the validation case "a handle in an annotation" and the
              vacuous half of `built-module.test.ts` deleted. `test/golden/emitted/callers.txt` re-recorded: one type
              number, 39 to 36, since an annotation's own types leave a program that never reads it.
DEVIATED:     none
PLAN IMPACT:  P2 and P3 start from a Definition at format 31 with no annotation columns. An annotation on a function or a
              constant is now read by nothing but the checker's own rules and the interface JSON (constants, externs):
              lowering asks for an annotation's value only at an `annotation` read. The clean check still checks an
              item whole, its annotations included: that edge is P3's to cut.
DEFERRED:     none
DEBT FILED:   none
QA:           skipped by the lead: no behaviour beyond the phase's own tests.
REVIEW:       First round (5666c928fe): "VERDICT: changes required (prose and one test; the code is right) … The
              deletion is clean: schema, headers, layouts, seams, validation paths, fingerprints and the run projection
              all shrink, with no compatibility leftovers. … QUALITY - must fix 1. Stale rationale … definition.md:89 …
              checker/rules/annotations/index.ts:22-24 … invalid-generic-annotations.ista:1-4 … 2. Dead test …
              built-module.test.ts:101-112 … NIT types.ts:183 … CORRECTNESS: none found. … ROOT CAUSES … When deleting a
              mechanism, also search for the claim it supported ("carries", "every instance's entry"), not only its
              identifier."
              Recheck: "REVIEW phase P1g, re-examined at 878284de83: approve. Every finding is resolved, nothing new."
RISK:         The slow tier and nightly were not run here (quick tier 14,177 of 14,177 after the golden's re-record;
              typecheck, lint, cohesion, citations and the build clean). A slow test reading a stored Definition of
              version 30 would be the place to look.
