---
description: fourth exploratory test of the playground's page by hand in a real browser, the final QA of the closed phases with breakpoints, file tabs, sizes and the drag — what became of each entry of the third test, every new defect with its steps, severity and screenshot, and the causes; read before starting P6
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 4: the playground's page

**Verdict: changes.** One broken, three wrong, six rough. Of the third test's sixteen entries fifteen
are fixed, and B3 has a remainder, which is the broken one here.

Tested at 7ddf6f47c9 in Playwright's Chromium, at 1800 to 390 px.

- **Web** is the site's page, **shop** the ORM's page, **local** `ista dev playground` on the shop,
  and on a copy of it for the edits.
- Screenshots are in `/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-4/`, named
  here without `.png`.
- **Severity:** *broken* (does not work or says something false), *wrong* (works, against the
  design), *rough* (neither, but it hurts).

## Broken

**B1. Answering one call takes another, open one out of To answer's past.**
- Web, Leave, Run main. Move the line to place 18 of 20: To answer lists 1 (sara) and 2 (reza). To
  the end, answer Sara, Play, back to place 18: it lists 1 alone, and its tab counts 1. Calls, at
  the same place, still says "Nobody yet" of both.
- It is so at every place where 2 was open: with a week moved first, places 17 to 92 of one run,
  read with and without the answer. With `requestLeave, reza` selected it says "Nothing to answer".
- After the answer, while Sara goes on (places 93 to 103), it says "Every open call is being
  answered by a stand-in, or belongs to another panel", with Reza's open.
- Expected: "a call still open then is shown with no form" (`plan-built.md`, Panels at the place).
  `contracts.md` §7.5 says "only one the program let go of is nobody's", true from where it was let
  go, not before.
- `web-80-before`, `web-81-after`

## Wrong against the design

**W1. The timeline's slider says "main, before its first line" of a `main` that ran.** Select
`main` at the end of a run that is over (shop, web and local), after Stop, or where it waits at line
22: its spoken value says so, and stays. Nothing on the page shows it; a screen reader hears it alone.

**W2. Stopped at a breakpoint, then Stop: "The program ran on to its end."** Leave, a breakpoint on
line 27, Run main, Stop. It was stopped, with `main` awaiting. `web-82-stopbp`

**W3. At 900 px and less, a timer's row in the Debugger loses its word "timer",** squeezed to no
width: an icon, then "since 12:44, until Sat 2 Jan…". `web-50-900`, `web-51-timerword`

## Rough

- **R1.** The first breakpoint pressed in a library's file, in the web, shows nothing for 3.7 to
  4.0 s (three pages), then its dot; the next takes 50 ms. A second press meanwhile was not tried.
- **R2.** The three edges tell a value that is not their size until dragged: Files says 140 and is
  220 wide. They tell no greatest one.
- **R3.** The words for where one stands name a library's file and not one of the person's: "main,
  line 29" is `purchase.ista:29`, "main, line 2" was `greet.ista:2`.
- **R4.** Looking back at a run that played, Clock says "Due, held" of the second of two timers of
  one instant. Nothing was held.
- **R5.** Clock's "+1 week" with a hit on the way stops at the hit's day, as it should, and the rest
  of the week is dropped: after Play the clock stays at 2 Jan, and no word says so.
- **R6.** Neighbouring places can look the same but for the step's number (`main`, line 22, places
  32 to 34 of Leave after an answer), so a key pressed there seems to do nothing.

## Unclear in the spec

- **A move of the clock cut by a breakpoint** (R5): goes on with Play, or ends there? No text says.

## The third test's entries

| Entry | Now |
| --- | --- |
| B1 values of now in the past | fixed, in Leave and with 24 contexts |
| B2 `main` after Stop | fixed: awaiting, ended, line 22, its own variables |
| B3 a call asked again, shown early | fixed in Calls; in To answer the first one is now missing (B1) |
| B4 a step's message staying | fixed: gone with the next step, selection, stop and run |
| W1 a line's write shown before it | fixed |
| W2 "Awaiting timer, a job" | fixed |
| W3 Clock's line in the past | fixed: line 29 |
| W4 the drag at the left edge | fixed: it scrolls on while held, and the places can be reached |
| W5 the slider's keys and value | fixed, but for W1 here |
| W6 900 px | fixed |
| R1 the page pushed down, R3 Next context, R6 `main` twice | fixed |
| R2 the local flash | fixed: 70 ms, once, of the slider's spoken value alone |
| R4 To answer's empty sentence | fixed; the old one is false in one case (B1) |
| R5 narrower | fixed: the line stays in view |

## What matches, checked

- **Breakpoints:** set and taken away in the web's editor, in a library's file and local; moved to
  the next line with a statement; a hit in two contexts, in each pass of a loop, twice in a stretch
  and in the library (`database.ista:33`); Play from each to the next; a step stopped by one; one
  off, all off, removed; kept over an edit above, an error, a new build, a new run and a reload,
  local edits on disk too; "no statement here"; the word that a long loop may have passed one.
- **Files and tabs:** new file and folder, a path typed as a name, names refused with the reason,
  rename, delete asked first, `main`'s file with no delete; preview, kept and closed tabs, an undo
  in a tab left and come back to; two files built, run and stepped across; an error's link; the
  library's files read only; ⌘B; local, which lists and opens alone; the drawer at 390 px.
- **Sizes:** the three edges dragged, by keyboard, at their least and most, back on a double press,
  kept over a reload; the local panels side by side when wide.
- **The drag, the slider's keys and the eight buttons,** into and out of the library, in the past
  and at the end; Step over, Pause and Next context pressed at once.
- Database at a place, the 24 contexts, Rollout, Order, A timer, a panic, an endless loop stopped, a
  lost local server, the light theme. No console error of the page's own.

## Not reached

- A stand-in that fails to start, a real service's badge, a failed statement, paged rows.
- Firefox, Safari, touch and a real screen reader. The file renamed before the first answer after a
  reload, in `debts.md`, was not tried. No test was run or written.

## Root causes

1. **What a call was is overwritten by what became of it** (B1). `withdrawn` sets `toAnswer` to
   false on the call itself (`src/playground/session/run/calls.ts`), and `callThere`
   (`src/playground/page/held/run-there.ts`) reads that flag for every earlier place. Whose a call
   was needs to outlast its end; "nobody's now" follows from its state and `endedWhere`.
2. **One absence, two meanings** (W1). `stoodWords` (`playground/frame/timeline/pace-words.ts`) takes
   "no line stood on" for "before its first line", and a stream at its end has none either.
3. **"Not live" read as "ran to its end"** (W2). `atBreakpoint` (`playground/panels/debugger/status.ts`)
   asks only whether the run is live, where how it ended is known.
