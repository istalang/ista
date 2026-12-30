---
description: third exploratory test of the playground's page by hand in a real browser, after the stepping redesign, the panels at the place looked at and the second test's fixes — what became of each entry of the second test, every new defect with its steps, severity and screenshot, and the causes; read before fixing the page or starting P6
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 3: the playground's page

**Verdict: changes.** Four broken, six wrong, six rough. All ten broken and all eleven wrong
entries of the second test are fixed, two of them with a remainder (below).

Tested at 0b82de4902, the build of d82f985e9c, in Playwright's Chromium at 1440, 900 and 390 px.

- **Web** is the site's page, **shop** the ORM's page, **local** `ista dev playground` on the shop.
- Screenshots are in `/private/tmp/claude-501/s/303734207638/scratchpad/exploratory-qa-3/`, named
  here without `.png`.
- **Severity:** *broken* (does not work or says something false), *wrong* (works, against the
  design), *rough* (neither, but it hurts).
- Left out: breakpoints, file tabs and sizes (they come later), and the drag not reaching the fine
  places between two marks (being changed).

## Broken

**B1. Looking back, a variable holding a call or a context says how that stands now.**
- Leave, Run main, let some reminders pass, answer Sara on 7 Jan, then Step back in
  `requestLeave, sara`: `reply: answered` at every line back to line 26 on 30 Dec, in Variables and
  beside line 25. To answer says "Nobody yet" of the same call at the same places.
- `main` on line 22, awaiting `leave-sara`: `sara: context leave-sara, returned "approved"`.
- Expected: `no answer yet` until it was answered ("One place is looked at, and the whole page is
  of it", `plan.md`). `design.md` §2.4 still says "as it is now": one of the two texts is old.
- `web-81-inline`, `web-90-main-past`

**B2. After Stop, `main` is shown where a context's call was made, with that context's values.**
- Leave, Run main, Stop, select `main`. It awaited at line 22; it now says "running, ended", its
  wait is gone, no line is marked for it, its last row is "Ended, line 25", and Variables are of
  "block in requestLeave", `request: LeaveRequest{employee: "reza", …}`, over a stack through the std.
- Expected: `awaiting, ended`, at `[await sara, await reza]`, as its contexts say it. It is the
  second test's B6, fixed for a crash and not for Stop.
- `web-41-after-stop`, `web-32-stopped`

**B3. A call asked again is shown in the past, before it was asked.**
- Leave, Run main, let reminders pass, answer Sara on 7 Jan. Reza's open `askManager` (2) is "Let
  go", and the same is asked anew (20). Select Everything and look at 1 Jan: Calls and To answer
  hold 20 beside the others, "Since Thu 7 Jan, 21:40", with Answer offered, six days early. In
  Calls, 2 and 20 are both "Nobody yet"; To answer lists 20 in place of 2.
- Expected: one open call of Reza's on 1 Jan, asked on 30 Dec.
- `web-20-sara-3jan-everything-Calls`, `web-20-sara-3jan-everything-Toanswer`; asked anew while
  playing too: `web-22-second-ask`

**B4. What a step said stays up after it stops being true.**
- Leave, select `main`, Step back past its first line: "This is the first line it ran." It is still
  there on lines 19 and 22, and in the shop through a new run and twenty more steps.
- Rollout, Step over: "The step stopped: deploy for rollout, 2.4 waits for your answer." Open A
  timer and run it: still there, in a program with no `deploy`.
- Only Dismiss, or another message, ends it. Expected: gone with the next move, run or program.
- `web-14-dragging`, `shop-26-db-mid`

## Wrong against the design

**W1. On a line, a variable already has what the line is about to write.** `let total = 0`, then
`total += 1`, `total += 10`: standing on the second, Variables say `total: 1`, on the third `11`. A
line that makes a call shows the value of before. The code shows no value beside the line stood on,
and Logs does not have its log. Expected: as those two, "what that line did is not there yet, as its
variables are not" (`contracts.md` §7.4). In Leave, `reminders` on line 33. `web-52-vars-mid`

**W2. The first save of a context started by hand reads "Awaiting timer, a job";** the row above it
says `askManager`, and so does the next save. `web-44-started-one-dbg`

**W3. In the past, Clock leads to the line that waits, not to the one that set the timer:**
`main.ista:30`, where the present says `main.ista:29`, for every timer that has gone off since.
`web-20-sara-3jan-Clock`

**W4. Dragged to the left edge, the line runs away.** With more than one screen of places, the track
scrolls under a still pointer: the handle lands 500 px from it and six places go by at once (10 to
4, then 1), so what is past the edge cannot be stopped at. Seen in Leave after 22 places.

**W5. The line's slider is half a slider by keyboard.** Left, Right, Home and End work; Up, Down,
PageUp and PageDown do nothing. Its spoken value is the moment's alone (`main, 30 Dec, 21:40`), the
same for each line of a stretch, so most presses say nothing. `plan.md`: "as a slider does".

**W6. At 900 px, looking back, the timeline's toolbar does not fit:** "Hide returned" is cut after
its "H", and the words for where one stands (`demo, line 20`) are gone. `half-01`

## Rough

- **R1.** The message of a step pushes the whole page down by 49 px, the code under the eye with it.
- **R2.** Local, a step out at the end that lets the run go on shows "main, before its first line"
  and "Nothing is recorded of it yet" for about half a second, then line 20. In 3 of 3 tries.
- **R3.** Next context goes to `main` on the shop's line 20 three times in turn: each is a wait of
  the same line resumed, and nothing on the page moves but the clock's order.
- **R4.** To answer at a run's first line: "Every open call is being answered by a stand-in, or
  belongs to another panel", when no call was made yet.
- **R5.** Making the page narrower leaves the line stood on out of the code's view until the next
  step; at 390 px the toolbar breaks after a separator that then stands alone. `phone-01-replay`
- **R6.** "Why it failed" of a panic ends with `main` twice, at the line of the call and at the line
  `main` is declared on. `web-63-panic`

## Unclear in the spec

- **Next context at the end** "lets through what is next, and stands where that ran" (`plan.md`).
  With `requestLeave, sara` on line 33 and her own `notify` next, it stands on Sara again; the
  same section says only this button leaves the context. Which holds?

## Seen, and already in `debts.md`

`main` shown on lines 25, 36 and 42 of its contexts at the end of its track (P5b QA, the start's
stream); a `Decimal` quoted in Logs; a value a `case` binds; no place of its own for a `saved`.

## The second test's entries

| Entry | Now |
| --- | --- |
| B1 local Database | fixed |
| B2 no line marked outside `main.ista` | fixed |
| B3 the awaited variable names another context | fixed in Leave; the list of 24 was not tried again |
| B4 a context started by hand not selected | fixed |
| B5 To answer after a crash or Stop | fixed |
| B6 a crashed call at the wrong line | fixed for a crash; the same after Stop (B2) |
| B7 `main`'s library places | fixed: stack, values and every line, in and out |
| B8 "Hide returned" | fixed |
| B9 errors with no build | fixed, a far line's row too |
| B10 contexts started by hand alike | fixed |
| W1 the link's mark | fixed |
| W2 a library not marked | fixed |
| W3 the run's start time | fixed, web and local |
| W4 a long wait under its state | fixed |
| W5 what a context returned | fixed at the present; in the past too early (B1) |
| W6 while the first build compiles | fixed |
| W7 a stopped loop | fixed; its words now also said of a `main` that waited (B2) |
| W8 the crash's sentence | fixed |
| W9 a value in two boxes | fixed; the `case`'s value is a debt |
| W10 390 px | fixed, as `design.md` §10 now has it |
| W11 the raw key in a failure | fixed |
| R1 a track's first place, R2 scrolling to a new wait, R3 hollow marks | fixed |
| R4 `main` first in Start, R6 widths in Database, R8 the form's type, R9 made narrower, R11 the group's name | fixed |
| R5 Logs | the filter is fixed; the `Decimal` is a debt |
| R7 the rows' times, R10 the shop's sentence | as ruled, as in `debts.md` |

## What matches, checked

- **The eight buttons,** in the past and at the end, web, shop and local: over, into and out of
  `finish`; into, over and out of the library four frames deep; "Step into libraries" on and off; a
  step stopping at a call for the person, and through a context awaited; other contexts running
  meanwhile; To the end and Play from a replay.
- **The keys** F8 to F11 and with Shift, on the page, with the editor focused, and local.
- **The line:** dragged over 22 places, each selecting its context; the ruler pressed, its right end
  the end; Home, End, Left and Right.
- **The panels of the place:** Logs, Calls, To answer with its answers, Clock, the tree of contexts,
  Database with its tables of then and "No longer kept", at the first line, in the middle and at the
  end, with one context and with Everything; the tabs' order and counts, but for B3.
- Rollout holds at `deploy`, Order at `deliver`; a week moved fires at 1, 3 and 5 Jan; an endless loop
  stopped; a panic; the light theme.
- **The console:** no error or warning of the page's.

## Not reached

- Pause pressed while a step is under way; a Next context pressed in the same time.
- Local: edits and builds, a lost server and the light theme (all right in the second test).
- As in the second test: a stand-in that fails to start, a real service's badge, a failed statement,
  paged rows; Firefox, Safari, touch and a screen reader.

## Root causes

1. **The panels follow the place, the words of values do not** (B1). The Debugger's variables take
   `futureWords(session.now)` (`playground/panels/debugger/frames/frames.tsx`), so the record's value
   is of then and what it refers to is of now. Nothing in the types tells a view of the place from
   one of the present, so the wrong one is as easy to pass; `lookedMarks` is given its words the
   same way.
2. **`main`'s stream still stands for the work of all its contexts** (B2, the second test's cause 4).
   The crash was given a frame of its own; `ended(…, { kind: 'unsettled' })`
   (`src/playground/session/run/starts-and-contexts.ts`) clears what the start waited for and names
   no frame, so the page reads the record's last step, which is a context's. Contexts left open keep
   their waits, so the two kinds of one state are ended by two rules.
3. **A job's place is used for each call the job makes** (B3). `askedWhere` is where the `delegate`
   stood (`contracts.md` §7.4), right for its first call; a call made anew after the first was let
   go is given the same place. The rule needs the later of the two.
4. **A message has no owner and no end** (B4, R1). `say` puts a note in the page's state
   (`noteKey`, `playground/frame/frame.tsx`), and it ends by a press on Dismiss alone. What is true
   of a place, of a run and of the connection share one slot, in a strip that moves the page.
5. **Two readings of when a line's work is done** (W1). The record folds what a statement wrote into
   the statement's own step; the code and the logs correct for it (`statementsOver`, `Where`), and
   the Variables read the step as it is. `debts.md` has the first half (the record's contract); one
   reading of "over by this place" would serve all three.
6. **What is known late is not said again of what was told before** (W2, W3). A moment is immutable,
   so a save told before its job's call is known keeps "a job"; and a timer's line lives on the
   timers still waiting, so one gone off falls back to its wait's.
