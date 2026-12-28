---
status: done
---
PHASE p2c — done
SHIPPED:      concepts/taking-many-types, concepts/function-forms, concepts/missing-and-failing in the rewritten shape: an opening, a section for each thing with an example, the table last; 660 to 810 words of prose each, no stub. Two setup files beside them.
DEVIATED:     the shape changed mid-phase (the lead's plan change #217156): the first drafts, table first and under 400 words, were approved and then rewritten.
PLAN IMPACT:  none
DEFERRED:     none
DEBT FILED:   none
QA:           skipped: the site's build in CI compiles every example and checks every link
REVIEW:       nuti, four rounds.
              Round 1, first drafts: "VERDICT: changes required (three one-clause edits; everything else holds)": an opening that claimed every function is written with `fn`, a "So" that derived a warning from the wrong reason, a heading about types over a section without them. Fixed in 0fddc299c3.
              Round 2: "p2c recheck: approve. 0fddc299c3 fixes all three findings, and the new lambda sentence matches reference/closures."
              Round 3, the rewrite: "VERDICT: changes required (two small ones; the pages' facts hold) [...] Three parts in order, a section for each thing of design.md (`T?` has one now), table last, 807 to 939 words without fences, quick tests of website/src/docs pass. Every new sentence I checked is on the thing's page [...]
              QUALITY — must fix 1. [...] reports/p2c.md was written before the rewrite and is now false in three places [...]
              CORRECTNESS 1. missing-and-failing: three sections have no link [...]
              Nits [...] function-forms: the section declares `shipping(total: Int, free: Int = 50)`, the table row writes `fn shipping(total: Int) -> Int: …`. [...] "A total of a cart can be a function, a method or a getter". A method is that function [...]
              ROOT CAUSES
              - The report was committed (17140805b5) before the shape changed and nothing reopened it [...]
              - For the lead, about the shape and not this phase: the old shape forbade teaching so that a page and its things' pages "can't drift apart". The new one copies their examples whole (`parseAmount`, `describe`, `addressOf`, `domain`, `sum`, the `Cart`, `Button`, `logged`, `label<S in Status>`) and restates their rules, yet WRITING.md keeps the "can't drift" sentence. The fences are compiled now, which catches broken code; nothing catches a rule changed on one page only. If that is the accepted price of a page a reader can learn from, say so in WRITING.md in place of "can't drift"; if not, shorter sections that lean on the links would cut both words and copies."
              Round 4: "p2c round 4: approve. 3a233f1cf7 fixes both findings and both nits: the report now describes the rewritten pages, each section of missing-and-failing links its page, shipping has one signature, the opening no longer counts a method twice. [...] The note on the shape (copies of the reference pages vs 'can't drift' in WRITING.md) is the lead's to decide."
RISK:         the 22 examples were compiled once with the documentation checker (src/documentation's checkDocument), not by the site's build. The pages restate rules of their things' pages, and nothing but a reader catches a rule changed on one side only (the reviewer's note to the lead above). `todo()` stands inline, since its warning refuses a compiled example.
