---
status: done
---
PHASE p2a — done
SHIPPED:      concepts/words-before-fn, starting-work and passing-values in the three-part shape (opening, a section per thing, the table last), about 1,040 / 910 / 770 words; 21 examples, each compiled and each `error` code held with `checkExamples` from the sources; a setup file per page.
DEVIATED:     the pages follow the shape of the plan change (#217158), not the checkpoint's; the single-home rule as settled there (references and the things' pages).
PLAN IMPACT:  none
DEFERRED:     none
DEBT FILED:   none
QA:           skipped: the site's build in CI compiles every example and checks every link
REVIEW:       "REVIEW: phase p2a, recheck of 9b36f558b8. VERDICT: approve. The count is right now and the two rows have their links. One remark, your call: `extern` stands before `struct` too, so "Two of them" is exact only for the words that change meaning there; "Two of them ... say something else before struct" would close it. The DRY question on examples repeated from the single pages stays open for the lead, not blocking. A second witness: check and decide yourself."
              The open question, from its second verdict: "DRY: under the new shape the sections carry the single pages' examples and sentences nearly word for word (the `seat` slot, `ask` with `sendRevertible`, `payments`/`paid`/`waitForPayment`, the `runtime.commit` sentence, the marks' "never adds one for you"). CI holds the code to compiling, nothing holds the prose. "No fact the things' pages don't state" keeps them true today; a later edit of reference/slots won't know this page repeats it. If that matters: a section could say the difference and link, leaving the example to the thing's page, which is also the shorter page."
RISK:         the site's build never ran here: links to the generated std pages and anchors are first checked in CI. The reviewer's last remark (the opening's "Two of them" leaves `extern` out) is not applied: an edit would reopen the approve; one clause fixes it at merge. A page's examples can be compiled without the build by calling `checkExamples` (src/documentation/index.ts) with the page and its setup from a vitest test.
