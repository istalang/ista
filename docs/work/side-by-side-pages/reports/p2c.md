---
status: done
---
PHASE p2c — done
SHIPPED:      concepts/taking-many-types, concepts/function-forms, concepts/missing-and-failing: table first, a section per choice, each thing linked to its page, under 400 words, no stub.
DEVIATED:     none
PLAN IMPACT:  none
DEFERRED:     none
DEBT FILED:   none
QA:           skipped: the site's build in CI compiles every example and checks every link
REVIEW:       first round (nuti):
              "VERDICT: changes required (three one-clause edits; everything else holds)
              Checked every cell and sentence of the three pages against the reference pages they link. Things, sections, links (all 23 targets exist), no `stub`, word limit (about 280 words of prose each, code left out) and the quick tests of website/src/docs: all fine. Unlinked rows that share the page of the row above match what p2a does, so no finding.
              1. function-forms, opening: "Every function is written with `fn`". The page's own table contradicts it [...]
              2. missing-and-failing, last section: "So `!` gets a warning outside tests, because …". The "So" derives the warning from "no catch sees a panic"; reference/optionals gives only the "because" reason. Drop "So".
              3. function-forms, heading "Written in place, it takes its types from there": the section says nothing about types [...]
              QUALITY — must fix: none. QUALITY — filed as debt: none.
              Questions, not defects
              - missing-and-failing and taking-many-types open with three or four sentences that define terms; the shape asks for one sentence, then the table. [...] Load-bearing (terms said in a clause before the reference)? If so leave it.
              - missing-and-failing: `T?` of design.md's things is in the opening, not a row. Reasonable, since a type does nothing "on none".
              For the merge review, not this phase: function-forms (extern, marks on a function's type) and p2a's words-before-fn cover the same words from two sides; check they say the same."
              recheck:
              "p2c recheck: approve. 0fddc299c3 fixes all three findings, and the new lambda sentence matches reference/closures. The two questions (long openings, T? outside the table) stay yours to decide; the words-before-fn overlap is for the merge review."
RISK:         the pages have no `ista` fence, so nothing in them is compiled: their code stands in table cells and is checked by reading only. The site's build wasn't run here. The two long openings stay: they say the reference's terms (optional, Result, type parameter, condition) that a concepts page may not assume.
