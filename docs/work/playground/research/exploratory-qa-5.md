---
description: fifth exploratory test of the playground's page by hand in a real browser, the final QA of the next layout (icon bar, side panel, one top button, clock on the timeline, databases in the main area) — what became of the fourth test's entries, every new defect with its steps, severity and screenshot, and the causes; read before starting P6
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 5: the next layout

**Verdict: changes.** Two broken, both new; one wrong; five rough. The fourth test's B1, W1, W2 and
W3 are fixed. One entry of `debts.md` is wider than filed, and its cause is found (K1).

Tested at 67a5137c86 in Playwright's Chromium, at 1440, 1100, 800, 759, 700 and 390 px.

- **Web** is the site's page, **shop** the ORM's page, **local** `ista dev playground` on the shop,
  and on a copy of it for the edits.
- Screenshots are in `/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-5/`, named
  here without `.png`.
- **Severity:** *broken* (does not work or says something false), *wrong* (works, against the
  design), *rough* (neither, but it hurts).

## Broken

**B1. The Debugger's rows cannot be read at the side panel's own width.**
- Shop, web or local, 1440 px: Run main, select `main`, Debugger, scroll its "Awaits, not saved".
- 26 of the 48 rows show neither number nor words: both are 0 px wide, and the row is
  "connections.ista:38, library orm 0.1.0, Thu 3", cut by the panel's edge. The other 22 keep the
  number and about 60 px of words ("47 Awaiti…"). No tooltip has the rest.
- Leave, Run main: of what a context waits for, `askManager` is "askM…" and `leave-sara` "leave-s…",
  while the time beside them takes two to four lines.
- Expected: `NextDebug.dc.html` at 272 px, "2 Awaiting takePayment … 12:09" and "takePayment … To
  answer". P8a's "Done when" asks for that match. At 720 px every row reads well.
- `15-lib-s2`, `04-local-ran`, `02-Debugger`; wide: `20-saves-wide`

**B2. Under 760 px the editor's pinned line lies over the open drawer.**
- Web, 390, 700 or 759 px: Run main, open Calls. "15 live async fn main() -> Array<S" is painted
  across the panel, over the head of To answer. A press on that head reaches the editor, so the
  section does not fold.
- The Debugger loses the top of its status the same way. It is so whenever the editor is scrolled
  into a function, as a run of Leave leaves it. At 800 px, with no drawer, it is right.
- `16-390-calls`, `16-390-dbg`

## Known, wider than filed

**K1. Opening a library's file in the web says the code was edited.** `debts.md` has it from a row of
the Debugger. It needs no run:
- Shop, web, just opened: unfold "library orm", `running`, press `connections.ista`. "Build 1, up to
  date" becomes "Build 1, behind your code" and Run main becomes Build, with no tab dotted.
- Closing the tab does not undo it. A Build does, and opening that file again is then harmless.
- Local is right.
- **Cause:** a build is told by its files in the order the program holds its modules
  (`JSON.stringify([named, files, …])` in `readOf`, `src/playground/build/program-builds.ts`), and a
  module opened as a document moves up that order. Checked on the shop's 61 modules through
  `pageProgram`: the same files and digests, another order, another `told`.

## Wrong against the design

**W1. "No errors" stays at the end of the tabs over a database.** The drawing has it in the code view
only (`design-next-boards.md`, Main area). `11-logs`

## Rough

- **R1.** The clock menu's Next due names its timer "re…" once the time carries a year, so
  `requestLeave, sara` and `reza` look alike, at 1440 px too. P8b's QA saw it; it is in no debt line.
  `05-clock`
- **R2.** A failed build, its text put back, then another edit: the old error returns, and the line
  now at its number is painted red though it is right (`3` under "Expected String, found Int").
  `08-after`
- **R3.** Stopped at a breakpoint, the timeline still says "At a breakpoint" and no word that the
  program is over. The Debugger says "The program was stopped". `03-bp-stopped`
- **R4.** After Clear, Logs is empty and its tab still counts 31. `12-cleared`
- **R5.** The shop's first comment sends the person to "the library's Database panel beside it",
  which is no more (`examples/orm/shop/playground.ista`).

## Unclear in the spec

- **R2:** `design-next.md` says the list, the red tabs and the counts are the last attempt's while the
  texts are ahead. It does not say whether an attempt left behind by a put back still counts, nor
  whose the red line in the editor is.

## The fourth test's entries

| Entry | Now |
| --- | --- |
| B1 an open call out of To answer's past | fixed: both listed at places 18 to 20, the icon counts 2 |
| W1 the slider's "before its first line" | fixed: "main, returned" |
| W2 "ran on to its end" after Stop | fixed: "The program was stopped." |
| W3 a timer's row without its word | fixed: "timer" is whole at 800 and 390 px |
| R4 "Due, held" of a timer never held | not tried again |
| R5 a clock move cut in silence | fixed: "The clock's move to Thu 7 Jan, 18:24 ended at the breakpoint." |
| R1, R2, R3, R6 | open in `debts.md`; R2 and R3 seen again |

## What matches, checked

- **Top button,** web and local: an edit, a margin press and a change on disk build nothing; Build
  runs nothing; text put back reads as built; an error keeps the last build; Stop through an edit and
  an endless loop; what was held stays after Stop.
- **Icon bar and side panel:** one open at a time, closed by its own icon, ⌘B, dragged to its least
  and back by a double press.
- **Start:** a section per function, a value refused with its form, a second start beside the first.
- **Calls:** answered, failed as expected, crashed; counts on the icon and the heads, now and in the
  past.
- **Clock:** every item, a timer's mark, a time before now and one not a time refused with the reason.
- **Databases:** listed under Files, Schema first at each press, rows from the schema and by tab, the
  rows of a past place, the open one marked.
- **Logs:** statements among the lines in order, a refused one red, filter, kind, Clear, a line's
  source, 390 px.
- **Files:** made, renamed, deleted; a breakpoint in a second file, kept over a rename there and back.
- Order, Rollout, A timer; Reset; steps into the library; a reload; a lost local server; the light
  theme; the bottom bar in one row at each width.

## Not reached

- A real service's badge, paged rows, a stand-in that fails to start, a plug-in with several panels.
- The freeze on a move of 60 days, in `debts.md`, was not measured again.
- Firefox, Safari, touch and a real screen reader. No test suite was run and no test written.

## Root causes

1. **A row's end never gives way** (B1). `Row` (`playground/kit/blocks/row.tsx`) sets its end in an
   `auto` column with no wrap, so the name and the words bear the whole shortage. The Debugger moved
   from a wide dock to 272 px with the rows' words unchanged: file, library, day and time at the end
   of each (`playground/panels/debugger/saves.tsx`), where the drawing has the time alone.
2. **The main area does not keep its layers to itself** (B2). The drawer is `z-3`
   (`playground/frame/places/side/side-place.tsx`), Monaco's pinned line is 4, and they are compared
   directly. An isolated main area settles it for every layer of the editor.
3. **An order that means nothing is part of what tells a build** (K1).
4. **The phases were examined at 1440 px, and with few or short rows** (B1, B2): P8a's report says that
   widths under 760 px were not looked at.
