---
status: done
---
PHASE p2b — done
SHIPPED:      concepts/value-properties, changing-and-sharing and choosing-a-data-type, in the rewritten side-by-side shape: an opening, a section per thing with a small example, the table last; 950 to 1,065 words without code. Each has a setup file. Descriptions of the last two now name every thing compared.
DEVIATED:     none beyond the lead's plan change (the new shape). value-properties has one table, the five properties; the common types stand in its sections and its "Has it" column, not in a second table.
PLAN IMPACT:  none
DEFERRED:     none
DEBT FILED:   none
QA:           skipped: the site's build in CI compiles every example and checks every link
REVIEW:       refi (r7), recheck of ba453f9ce4: "VERDICT: approve. Both nits settled: the descriptions name every thing, the count is three; quick tests pass. One optional nit, validate yourself: WRITING.md:65 wants a lowercase code word in a description to carry its noun, so "and using" could be "and a using clause" (clone, mut, esc were bare already since P1, so the lead may rule on that for all nine at merge)."
              Its approve of 877c7cb9aa: "The three pages are in the new shape ... I traced the new sentences to the single pages and the spec; none unsourced, none contradicted. QUALITY - must fix: none. Debt filed: none. Not checkable here: the two error fences (5609, 5644) and the new setup files are first built in CI."
RISK:         every example compiled here through readerText (a throwaway test, removed), error codes included; links and anchors are first checked by CI's site build. Descriptions use bare clone, mut, esc and using: one ruling for all nine pages is the lead's.
