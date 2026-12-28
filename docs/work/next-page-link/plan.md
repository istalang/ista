---
description: plan of next-page-link — the Next card back at the end of a docs page, beside Related
status: active
last_updated: 2026-12-28
---

# next-page-link

Process: one phase, built in the lead's session (a few lines of site code), one cold review of the
whole diff, no QA (the quick tests of `website/src/docs` cover the list; the card is Starlight's own).

## P1 · The Next card beside Related

Starlight's pagination is on again, so every page ends with the cards of the pages before and after
it in the sidebar. The "Related" list holds only the pages a page's front matter names, and refuses
the page right after it in the page list, in any section, since the card links it. `inOrder` leaves
the page list: nothing else reads it. A tutorial's "Related" heading is no numbered step.

Done when: `related-pages.test.ts` shows a list of the named pages only and the refusal; no written
page names the page after it; lint is clean on `website/src/docs`; README says what ends a page.
