---
description: second exploratory test of the playground's page by hand in a real browser, after Round 2 and Library lines — the human's nine requirements, every defect with its steps, severity and screenshot, what became of each entry of the first test, and the causes; read before fixing the page or starting the phase after Round 2
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 2: the playground's page

**Verdict: changes.** Ten broken, eleven wrong, eleven rough.

Tested at 058baa2cd5 in Playwright's Chromium at 1440, 900 and 390 px, dark and light.

- **Web** is the site's page, **shop** the ORM's page, **local** `ista dev playground` on the shop;
  edits, a lost server and a restart were tried on a copy of the project with its own `ista dev`.
- Screenshots are in `/private/tmp/claude-501/s/303734207638/scratchpad/exploratory-qa-2/`, named
  here without `.png`; the canvas rendered is the first test's (`exploratory-qa-1/design/`).
- **Severity:** *broken* (does not work or says something false), *wrong* (works, against the
  design), *rough* (neither, but it hurts).
- Left out, as the lead asked: what Forward and Back should do and their icons, dragging the line,
  panels showing the run's end while looking back, the tabs' order, a history of answers.

## The human's nine requirements

| # | Web | Shop | Local | Entry |
| --- | --- | --- | --- | --- |
| 1. The editor shows the line stood on | looking back: yes; failed line wrong | looking back: yes; **at the present: no** | yes | B2, B6, W1 |
| 2. Libraries passed over, the toggle adds them | no library | passes over: yes; toggle: in `demo`, **not in `main`'s migrations** | passes over: yes; toggle not walked | B7 |
| 3. A row goes to its line and moment, a library's marked | yes | goes: yes; **the mark is cut off** | goes: yes | W2 |
| 4. Another context reached is selected everywhere | yes | yes | yes | |
| 5. The time is the place's | yes | yes | yes | (W3: the run's start is not the real time) |
| 6. The timeline shows every context and where one looks | yes | yes | yes | |
| 7. Rollout holds at `deploy`, Order at `deliver` | yes | | | |
| 8. The clock moved a week fires timers at their times | yes: 1, 3 and 5 Jan | | | |
| 9. The example picker | yes | not opened | | |

## Broken

**B1. Local: the Database panel never loads.**
- Local, open the page. The list shows `Database Error`; the panel says "This panel could not be loaded. process is not defined". "See in Database" in Calls leads to it too.
- Expected: the panel, as in the shop. Worse than `debts.md` has it (P3, "types only"): the rule is broken now, and the bundle served is 8.6 MB.
- `local-02-database-error`, `local-03-ran`

**B2. Web: at the present the editor marks no line outside `main.ista`.**
- Shop, tick "At every await", Run main, Forward some times, select `main`. The Call stack says `apply.ista:113`; the editor stays at line 1 of `main.ista`, nothing marked. The same for the person's own second file: `demo` waits at `purchase.ista:26`, selected, and no line is marked.
- Expected: requirement 1. Local shows the library's line in the same state (`dev-01-paused-library`).
- `shop-12-present-main`, `shop-18-present-other-file`

**B3. The variable awaited names the wrong context.**
- Leave, Run main, select `main`: `sara: context leave-reza, no answer yet`, the same as `reza`. So at every place and after the end, when `sara` returned "approved".
- With 24 contexts begun in a list, only the one awaited (`all[0]`, `job-0`) is wrong, and it reads as the last begun, `job-23`.
- Expected: `context leave-sara, returned "approved"` (DebugMain).
- `web-26-main-vars-present`, `web-29-ended`

**B4. A context started by hand is selected as nothing.**
- Web, fresh page, Start, `requestLeave`, fill, "Start requestLeave", then Debugger. No row is selected, Variables and Call stack say "Nothing is recorded of it yet", its track is grey, and To answer, Clock, Calls and Logs show a dot, as if all of it were elsewhere.
- Expected: the context begun is selected.
- `web-48-started`, `web-49-two-started`

**B5. After a crash or Stop, "To answer" says nothing was left open.**
- Leave, Run main, Stop (or crash Sara's `askManager`). To answer: "The program ended with nothing left open.", with no count. Calls says "Never answered" of the same calls.
- Expected: the open calls listed and counted, the waits linking to To answer (StateCrashed; `design.md` §10, "counts open calls as the calls panel does"). The first test's B13; after Stop it was right then.
- `web-39-leave-crash-answer`, `web-42-stopped-toanswer`, `web-43-stopped-calls`

**B6. A crashed call is shown at the wrong line, with another context's values.**
- Leave, Run main, crash **Sara's** `askManager`. Select `main`: line 25 is red and "Variables of block in requestLeave" says `request: LeaveRequest{employee: "reza", …}`.
- Select `requestLeave, sara`: the red line is 16, in `main`, and its stack is `block in main` alone. It was waiting at line 30, as its last save says.
- Expected: `main`'s `[await sara, await reza]` in red (StateCrashed), and Sara where she waited.
- `web-40-leave-crash`, `web-44-crash-sara`, `web-45-crash-main`

**B7. `main`'s library places have no stack and no values, and the toggle finds no line there.**
- Shop, Run main, select `main`, press "3 Awaiting begin". The library's line is boxed, but Variables and Call stack say "Nothing is recorded of it yet", still after 4 s. The same at each of the eight of its library awaits pressed (1, 2, 3, 5, 9, 14, 20, 24). With "Step through libraries" on, the walk through the migrations stops at the awaits alone, never at a library's line.
- The record let those steps go (`contracts.md` §4, two windows); the page says they are still to come. Expected: "Earlier steps are no longer kept" (DebugLimit), or steps enough for the one example that has a library. While the run is paused there, and in `demo`, all of it is right.
- `shop-06-library-line`, `shop-07-row-library`, right in `shop-08-demo-library`

**B8. "Hide returned" still says nothing ran.**
- "A timer", run to the end, press it: "Nothing has run yet" in Contexts and in the timeline, under a ruler with four times and beside "Logs 4". The first test's B8.
- `web-85-hide-all`

**B9. With no build yet, the errors are not in the code and their rows do nothing.**
- Web, break the code, reload. The list under the code is right, but no line is red, and pressing a row moves nothing. The line pressed is remembered and marked once a build works.
- Expected: StateFirstBroken. With an earlier build standing both work (`web-59-far-error-pressed`).
- `web-53-first-broken`, `web-54-error-line`

**B10. Two contexts started by hand cannot be told apart.**
- Start `requestLeave` twice. Both are `requestLeave`, in Contexts beside `/pkg/main.requestLeave(/pkg/main.LeaveRequest)#1` and `#2`, in the timeline beside nothing.
- Expected: `requestLeave, lea`, `requestLeave 1` (Words, Context; DebugMany).
- `web-49-two-started`, `web-50-started-selected`

## Wrong against the design

**W1. A line gone to stays marked as an awaited one.** Leave, Logs, press `main.ista:26`. The line keeps the blue of an awaited line after the answers, after the program is over and through the next run. `web-60-link-mark-stays`

**W2. A library is not marked where one reads it.** In the Call stack a library's frames are `_done apply.ista:113`, drawn as the person's own; DebugLibrary has them muted, with `library appkit 0.9`. In the awaits the mark is after the SQL, so it is cut off in every row of a statement. `shop-12-present-main`, `shop-08-demo-library`

**W3. A run starts at the time the page was opened.** Shop opened at 17:31, first Run main at 17:48: the clock, the logs and the calls say 17:31, the rows written say 17:48. Local, 27 minutes behind. After Reset it is right. Expected: "It started at the real time". `shop-03-db`, `local-03-ran`

**W4. A long wait runs under its state.** "create table "customers" … not nu**Answered, held**", and its "since" is gone, in the shop and local. `shop-12-present-main`, `dev-01-paused-library`

**W5. What a context returned is not in the variable that holds it:** `context leave-reza, returned`; canvas `returned "approved"` (DebugMain). `web-29-ended`

**W6. While the first build compiles** the code says "No errors" and Contexts "No build has worked yet"; canvas "Checking…" and "Waiting for the first build" (StateLoading). `web-80-loading-1`

**W7. A loop that was stopped reads "awaiting, ended",** having never reached an await. `web-66-loop-stopped`

**W8. The crash's sentence contradicts the list:** "Each context is at its last save", above a context that is "failed"; and a panic of `bad` reads "main panicked". `web-38-crash-debugger`, `web-64-panic-bad`

**W9. A value beside a line breaks in two:** `approved: true, no` and `te: none}` in two boxes; and it stands on the line of `await select`, not of the `case` that binds it. In the local excerpt a long value is wrapped into a column six lines high. `web-27-inline-values`, `local-07-source-back`

**W10. At 390 px the head over a library's file loses the file's name** and cuts "No errors", and "Step through libraries" and "Hide returned" are not shown at all; the canvas's list of what that width drops has neither. `phone-04-replay-code`

**W11. A failure names the host's key:** "The host's /pkg/main.askManager rejected: x", in the row and in "Why it failed". The debugger's own sentence says `askManager crashed: x`. `web-45-crash-main`

## Rough

- **R1.** A context's track begins with a place where no line is boxed ("It had run no line yet at this moment"), once per context.
- **R2.** At a run's present with Everything selected, the editor does not scroll to a line newly awaited: Sara at line 42 is below the view. `web-16-sara-returned`
- **R3.** While looking back, the other contexts' marks are filled grey; the canvas has them hollow. `web-04-back1`
- **R4.** Start lists alphabetically in Leave (`finish`, `main`, `requestLeave`); the canvas has `main` first.
- **R5.** Logs: the filter is over the levels, the canvas has it under; a `Decimal` is quoted, `total="84.8"`.
- **R6.** The groups of buttons in Database are as wide as the panel; the canvas's are as wide as their words. `shop-03-db`
- **R7.** The rows' times are the database's own clock, not the program's: moving the clock never shows in them.
- **R8.** The answer form says "Returns Result", not of what. `web-32-rollout-form`
- **R9.** After the page is made narrower, the timeline no longer shows the present until something moves. `dev-08-w390`
- **R10.** "Press Run main, then answer the calls that wait for you." for the shop, which holds none (`debts.md` has it, P5d).
- **R11.** The group's name in the local list breaks inside a word, `github.com/istalang/ista/ex|amples/orm/library`. `local-01-first`

## The first test's entries

| Entry | Now |
| --- | --- |
| B1 Start fails | fixed; what it starts is badly named and selected (B4, B10) |
| B2 the timeline erases its past | fixed |
| B3 no line marked in the web editor | fixed looking back; not at the present in another file (B2), nor for a first broken build (B9) |
| B4 a replay has no time | fixed |
| B5 a save cannot be looked at | fixed |
| B6 over before it can be seen | fixed |
| B7 never "returned" | fixed |
| B8 "Hide returned" | **not fixed** (B8) |
| B9 stack and steps not the person's code | names, frames and one press a line fixed; a library's frame has no package or version (W2) |
| B10 Start lists the library's insides | fixed |
| B11 Forward spent on nothing | fixed; `saved` beside `awaited` is `debts.md`'s |
| B12 values not as Ista writes them | fixed in Variables and Calls; left: W5, the `Decimal` in Logs (R5) |
| B13 an open call disappears after a crash | Calls fixed; To answer **not fixed**, and wrong after Stop too (B5) |
| B14 a failed stretch as a save | fixed |
| W1 picker, W2 the question before replacing | fixed |
| W3 head and errors over the code | fixed with a build standing (B9) |
| W4 names | fixed for contexts a program begins (B10) |
| W5, W6 the timeline follows, labels apart | fixed |
| W7 words | fixed, but W7 above |
| W8 fonts, W9 optional field, W10 a struct opens | fixed |
| W11 Clock, W12 Calls | fixed |
| W13 Database | fixed in the shop; none of it can be seen locally (B1) |
| W14 Run with no build, W15 the local frame | fixed; the group's name is whole, broken inside a word (R11) |
| R1 zone, R2 Tab, R3 Run takes the newest build | fixed |
| R4 local edits | says "compiling build 2" after 0.2 s, ready after 6.9 s; text put back offers nothing: fixed |
| R5 Source, R6 an error's file, R7 the caret, R8 traces | fixed |
| R9 two variables of one name | fixed: `all` shown once, no key logged |
| R10 "requestLeave 2" with no 1, not selected | changed, not fixed (B4, B10) |

## What matches, checked

- Main, ShellContext, ShellPicker, ShellDb, DebugPaused, DebugReplay, DebugMany, DebugLimit, StateBroken, StateBrokenLocal, StateLoop, StateStopped (but To answer), PanelAnswer in its three modes, PanelClock, PanelCalls, PanelStart, DbRows, DbStatements, DbSchema, DbEmpty (a table with no rows), Half and Phone, except as listed above.
- Answers and timers let through one at a time in order; a held answer and a due timer in every place that shows one; a week moved while playing.
- A walk through all of the shop, back to its first line: every line boxed, its file opened, its context selected.
- Builds offered, stayed on, switched to by Run; broken with a run alive; put back.
- An endless loop: the page alive, stopped in 0.14 s. A panic in a context. An extern nobody can answer.
- 24 contexts at once: the timeline follows the present, the one selected and the place looked at.
- The server lost and restarted: "Lost the connection", then "a fresh session".
- A reload keeps the code and drops the run (web), keeps the session (local).
- **The console:** no error or warning of the page's in any run; only the refused connections while the server was stopped.

## Not reached

- A stand-in that fails to start, a real service's badge, a call "Answered by" a real connection: nothing served has one. The panel that breaks was seen by B1.
- A failed statement, more than one page of rows, a cell cut at its length, a program with no tables.
- Local: Leave's flows (a held call, two contexts), since the project served makes no call for a person; the light theme; the walk with the toggle on.
- Library awaits of `main` numbered 3 to 26 other than those pressed (1, 2, 3, 5, 9, 14, 20, 24) or walked (up to 21).
- Firefox, Safari, touch and a screen reader.

## Root causes

1. **The two shells keep two rules for the code at the present** (B2, B9, W1). `playground/web/source-lines.ts` opens another file only for a position looked back at or a link; at the present it draws marks on whatever file is open. The local excerpt reads the line stood on, whichever file it is in. In the same file a line is gone to only through the build in use (`fileOf(…, build?.taken)`), so with no build an error's row returns early; and the line a link asked for is kept as one more standing mark, with nothing that ends it. One "line stood on", the present's included, would serve both shells; a link's line needs a mark and a life of its own.
2. **"Ended" and "hidden" are read as "nothing there"** (B5, B8). `openCalls` (`playground/view/calls.ts`) keeps calls in state `open` alone, so P5a's new state `unanswered` empties the panel, and `emptyWhy` then words it as a fact; Calls reads the new state and this one does not. The empty list after "Hide returned" is worded as an empty run in the same way. An empty state should be worded from why it is empty.
3. **A start's kind is known to the session and guessed by the page** (B4, B10). Start now begins a context for an `ista` function, but `playground/panels/start/start.tsx` still selects `{ start: name }`, and the context's name is the session's key, shown as if a program had given it. The answer of `start` should say what it began, and the event that a person began it.
4. **`main`'s stream stands for the work of all its contexts** (B6, B7). It makes their calls, so its last frame at a crash is whichever block ran last, not the one that failed; and the library's work it does for them fills its window of library steps, which is why the shop's early ones are gone. A failure needs the frame it came from, as a wait names its own.
5. **A dropped step and one not recorded are told alike** (B7). The page has one sentence for no stack, "Nothing is recorded of it yet"; `authorsFrom` tells of the person's window only, and nothing tells of the library's.
6. **What a future is of is decided more than once** (B3). Only the future awaited is wrong, and it takes the name of the last context begun: its cause as a wait and its cause as a value disagree, since the row beside it says `leave-sara` rightly. Where it is overwritten was not found.
7. **Nothing runs the page as shipped before a merge** (B1). The panel's rule, "types only", is written in `contracts.md` and kept by nobody: `examples/orm/library/host/playground/statements.ts` imports the value `untyped` from the package's whole entry. The tests that would open it are nightly. A check where `ista dev` bundles a panel, or an entry safe in a browser, would have refused it.
8. **A clean state is taken as a run's beginning** (W3). The clock is set as the session becomes clean, not as the first start comes, and a page may stay open for hours between the two.
