---
description: exploratory test of the playground's page by hand in a real browser against the UI canvas, in the web, the shop and `ista dev` — every defect with its steps, severity and screenshot, what matches, and the causes; read before fixing the page or changing its timeline, debugger, Start or examples
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 1: the playground's page

Tested at 16e673fdf8 in Playwright's Chromium, at 1440, 1100, 900, 800, 760, 390 and 320 px.

- **Web** is the site's page, **shop** the ORM's page, **local** `ista dev playground` on the shop.
- **Leave** is the canvas's own program typed into the web editor, with `managerOf` made
  `ista fn managerOf(employee: String) -> String: "omid"` since the page has no host for it. It is
  the only way to reach an open call: no example offered has one.
- Screenshots are in `/private/tmp/claude-501/s/303734207638/scratchpad/exploratory-qa-1/`, named
  here without `.png`; the canvas rendered is in its `design/`. The canvas ships without its
  runtime (`support.js`), so a small stand-in for it drew the artboards.
- **Severity:** *broken* (does not work or says something false), *wrong* (works, against the
  design), *rough* (neither, but it hurts).

## The human's seven points

| # | Verdict | Extent | Entry |
| --- | --- | --- | --- |
| 1 | confirmed | Wider: the web editor marks no line in any state, not only in a replay. Local marks it in the Debugger's five-line excerpt alone | B3 |
| 2 | confirmed | The line never moves in a replay and selecting leaves the replay. **On the canvas the line does move, but stepping is per context there too:** a step across contexts is new design | B4, D1 |
| 3 | confirmed | Worse: past awaits are erased, so "A timer" ends with an empty track. **The canvas draws awaits, saves and ends only;** execution states are new design | B2, D1 |
| 4 | confirmed | A press on a save's mark in the timeline does the same | B5 |
| 5 | confirmed | **The canvas draws this combobox** (ShellContext), so removing it is a design change | D1 |
| 6 | confirmed | The introductions were deleted from the examples by 16e673fdf8, the commit tested | W1 |
| 7 | confirmed | Runs end 36 to 181 ms after the press, and no example leaves a call open | B6 |

## Broken

**B1. Start fails for every `ista` function.**
- Web, Order: Start, `order`, customer `bob`, amount `12`, "Start order". Same for `rollout` and Leave's `requestLeave`.
- Observed: a start "order 1, not saved, failed" and no call made. Selected, it says "'/pkg/main.order(String, Int)' is ista code, which a host calls into a context." The Start panel itself says nothing.
- Expected: a context begins, named "requestLeave 1" (Words, Context; PanelStart). In the examples only `main` can be started.
- `start-5-debugger`, `start-8-why`, `start-9-rollout`, `start-12-debugger`

**B2. The timeline erases its past.**
- Web, "A timer", Run main: the track ends with no mark. Paused, three Forwards: each time exactly one past mark, the present wait, and the labels restart.
- Leave: letting Sara's answer through takes the past from seven columns to five. Shop, paused: six Forwards and the timeline looks the same after each.
- Expected: one lasting mark per await, plus Returned and Failed marks (DebugReplay, DebugMain, StateCrashed). None of the ends is drawn: a returned or crashed `main` has a short stub and no mark.
- Two more: one `select` draws a save and a mark per wait, three columns for one moment, where the canvas has one; a context's awaits get `main`'s square.
- `timer-3-end`, `timer-9-fwd-end`, `hold-3b-debugger` then `hold-4-fwd3`, `shop-15-fwd`, `crash-3-main`

**B3. No line is ever marked in the web editor.**
- Any example, select a context, step back. The editor holds no decoration of the page's in any state: replay, awaiting, failed.
- Expected: the replayed line boxed, lines already run bright and the rest dim, each changed value beside its line (DebugReplay); the awaited lines (ShellContext, DebugPaused); the failed line in red (StateCrashed).
- Local marks its excerpt, but has no values beside lines, and loses the box once the code is newer than the build.
- `web-03-order-back-3`, `leave-4-sara`, `panic-1b-main-selected`; local `local-5-back7`, `local-8-newbuild`

**B4. A replay has no place in time.**
- "A timer", select `main`, step back from 29 to 16: the clock says 07:38 throughout, though those steps ran minutes earlier. No mark is emphasised and the vertical line stays at the present.
- Expected: the line and a white mark at the stretch replayed, the clock at its time (DebugReplay: 10:35).
- `timer-5-first`, `web-03-order-back-3`

**B5. A save cannot be looked at.**
- Order after a run, select `order`, press save 2, or its mark: the cursor goes to line 14 and the variables stay those of the end.
- Expected: the replay stands there (canvas: "Replay up to here").
- The rows say only `main.ista:14`, where the canvas says "Awaiting notify, line 40". The last has no words at all ("3"), where the canvas says "Returned". `main` has no "Awaits, not saved" section (DebugMain).
- `web-05-order-saverow`, `web-05-order-savemark`

**B6. An example is over before it can be seen, and cannot be paused first.**
- Run main to "The program is over": Order 181 ms, Rollout 149 ms (three hours of clock), A timer 36 ms.
- Before a run, Play and Forward are disabled and the Debugger has no Pause section. Main.dc draws that section on the first visit, with its box live. The only way to step an example is to run something slower, pause it, and rely on pause being kept.
- The canvas stays about a second at "Moving to the timer for …" before a jump; here it cannot be read.
- "To answer" never fills: `charge`, `tell` and `deploy` each have a stand-in that answers at once. Yet the page says "Press Run main, then answer the calls that wait for you.", for "A timer" too, which makes no call.
- `web-01-first-visit`, `rollout-3-end`, `timer-8-kept-pause`

**B7. A context that returned is never "returned".**
- Leave: approve Sara, answer her `notify`. `main` goes on to wait for `leave-reza`, yet Sara stays "waiting", the pill says "3 waiting", and no returned value is shown. When the run ends she becomes "ended", in grey.
- Expected: "returned", green, "returned: "approved"" (DebugReplay). So "Hide returned" is not offered while contexts have returned, and in a long run nobody can tell who is done: with twenty contexts, the pill says "21 waiting" after two returned.
- `fail-7-sara-returned`, `web-02-order-ran`, `many-4-debug`

**B8. "Hide returned" says nothing ran.**
- Order after a run, press it: "Nothing has run yet" in the timeline and in Contexts, beside "Calls 2" and the times still on the ruler. `main` is hidden with everything under it, contexts that are "ended" included.
- `order-hide-returned`

**B9. The call stack and the steps are not the person's code.**
- **Names cut wrong:** a library frame reads `Receipt<>,String>>`, `Live<>>`, `Decimal<>}>`. The package and version are missing (DebugLibrary: "library appkit 0.9").
- **Frames lost:** Order's step 7 has `lambda main.ista:20` alone, `order` gone, then `order` is back in step 8. Step 1 is a `lambda` with no line. (`debts.md` has the neighbouring case for `_serveInstance`.)
- **"Forward goes to its next line" is untrue:** one line takes up to three presses, the first ones changing nothing visible: "A timer" has 29 steps for some ten lines run.
- `web-03-order-back-3`, `web-03-order-back-first`, `replay-2-sara-first`

**B10. Start lists the library's insides.**
- Shop, Start: 146 functions, private ones (`_marked`, `_condition`), operators (`op_add`, three times) and other packages' among them, `main` near the end, under "The functions of this program you may call."
- Expected: the program's own (PanelStart).
- `shop-12-start`

**B11. Forward can be spent on nothing.**
- Leave, paused: answer Sara, move the clock a week, Forward. Her `select` is decided and she waits for `notify` alone, yet Clock and the timeline keep her old timer "Due, held". The next Forward lets it through and nothing changes.
- Expected: the timers something awaits. The canvas takes them from the awaits.
- `hold-4-fwd1`, `hold-4-fwd2`

**B12. Values are not written as Ista writes them** (README, Page rules).
- A `Decimal` variable reads `total: Decimal`, its value nowhere; returned, it is a text: `total: "84.8"`.
- `none` reads `None` in Variables (`note: None`), and in Calls the field is left out: `Decision{approved: true, by: "omid"}`.
- A runtime reads `shared {_host: an object, _serving: #/std/prelude.Future<Unit,#/std/prelude.Live<>>(a future)}`; canvas "Store, open".
- `reply: a future` and `reminder: future of a timer`; canvas "no answer yet" and "timer, due Thu 31 Dec, 10:00".
- Fields are in alphabetical order, not the struct's.
- `local-5-back7`, `shop-10-main`, `hold-4-fwd3`, `crash-3-main`

**B13. After a crash, an open call disappears.**
- Leave with Reza's `notify` and `askManager` open, crash `askManager`: To answer says "The program ended with nothing left open."; Calls says "Let go" of `notify`.
- Expected: "Never answered", counted on the tab (StateCrashed). After Stop it is right.
- `crash-1-toanswer`, `crash-5-calls`

**B14. A failed stretch is shown as a save.**
- A context that panics after a timer gets a second "Saved" mark at the moment it failed. Words: "A stretch that fails is never saved."; it should be a failed mark.
- `panic-2-context`, `panic-2b-bad-selected`

## Wrong against the design

**W1. The example picker** is the browser's own select, with no description per example and no "Opening another example replaces the code and starts clean." (ShellPicker). Leave request, the first example and the only one that needs a person, does not exist. `web-01-first-visit`

**W2. The question before edited code is replaced** opens inside the header, pushes the whole page down by 95 px and is unstyled. It leaves out "and starts clean". Expected: the strip under the header, "Open Order", "Keep my code". `pick-1-ask`

**W3. The code pane has no head and no error list.** No file name, "No errors", "2 errors" or "Lines may have moved" over the code; no list of errors under it (StateBroken, StateFirstBroken). In the web an error can be read only by hovering its squiggle, and the lines are not red. `err-1-broken-running`, `err-3-reload-broken`

**W4. A context's name is its whole first input:** `requestLeave(LeaveRequest{days: 3, employee: "sara", from: "2026-03-09"}) · leave-sara`; canvas `requestLeave, sara` with a muted `leave-sara`. It runs over its own state in Contexts at every width, is cut to the same `requestLeave(LeaveRequest{da…` for every context in the timeline and to `requestLeave(LeaveRequest{days: 3,` in the header, and fills the sentence beside Forward. `leave-4-sara`, `w390-panels`

**W5. The timeline does not follow the present.** With twenty contexts it is 8,272 px wide and stays at its start; the present and every mark of the context selected are off screen. On a phone two contexts are enough. The canvas scrolls to both (DebugMany, Phone). `many-5-last-selected`, `w390-a`

**W6. The ruler's labels overlap:** "Wed 30 Dec, 07:3407:34". The canvas leaves the weekday out. Seen at every width and in every run. `web-03-order-back-3`, `hold-3b-debugger`

**W7. Words.** "waiting" where Words chose "awaiting" ("3 awaiting", "Awaiting"); "call askManager", "a timer", "context leave-sara" where the canvas has the bare name. After Stop "ended", not "awaiting, ended"; after a crash "ended", not "at its last save". "1 more calls in other contexts", "1 more lines". `leave-3-waiting`, `stop-1`, `crash-2-debugger`

**W8. Geist is never loaded.** The page asks for "Geist" and no font file is served (the site's own is named "Geist Variable"), so everything is in the system's font; the editor is Menlo 12/18 px, the canvas Geist Mono at about 13/23. The web header is 70 px high, not 56. `web-01-first-visit` beside `design/Main`

**W9. The answer form for an optional field** asks twice: "its default / a value", then "none / a value", then the text. `Decision.note` declares no default. Canvas: one field, "String, optional". A struct is also wrapped in a "value Decision" level the canvas has not. `hold-0-form-note`

**W10. A struct in Variables cannot be opened;** the canvas has ▸ and a row per field. A long one is cut with no way to see the rest. `local-5-back7`, `shop-10-main`

**W11. Clock:** no "Started …" line, no card around the time, no "unit" label. A timer links to the line that waits (28), not the one that set it (27). `leave-5-clock` beside `design/PanelClock`

**W12. Calls, in the shop:** 52 entries, half of them plumbing (`connect`, `begin`, `commit`, `dispose`, `failureOf`, `db`). A statement is written twice, the second time escaped inside its arguments. No "See in Database" (review-4, A1). In the site's examples the group is `site:/hosts/releases.ts`, an address of the bundle. `shop-7-calls`, `rollout-6-calls`

**W13. Database:**
- Times are numbers, `1798616873580`; canvas `2026-12-29 10:00`.
- It opens on the library's `_orm_done` (open question in `debts.md`).
- Statements have no time, and parameters as `(1, 'paid')`, not `$1 = …`; the tab "Statements" has no count.
- The schema's lines start and end beside the boxes and pass behind them, and nothing says in words what points to what.
- The caption leaves out "A scratch database: it starts empty…".
- `shop-5-Tables`, `shop-5-Statements`, `shop-5-Schema`

**W14. The run button with no build:** absent until a first build works, where the canvas shows it disabled. `err-3-reload-broken`

**W15. Local frame:** the open panels have no background in the list, only brighter text; the group's name is cut by the list's edge (`github.com/istalang/ista/exam`); below 1100 px two tabs are underlined while one panel shows (Half has one). `local-3-demo`, `local-w800`

## Rough

- **R1. The time is UTC** and only the Clock panel says so: at 10:33 the page says 07:33. The canvas starts at the person's own time. `web-01-first-visit`
- **R2. The Tab key is caught by the editor:** from the header it enters the code and types there; nothing says how to leave, so the panels cannot be reached by Tab.
- **R3. After an edit, "Run main" on an ended run runs the old code,** since the new build is only offered. That is `design.md` §2.1 as written; with nothing alive to lose it surprises. **For the human to rule.** `panic-2-context`
- **R4. Local, an edit takes 5.3 to 6.2 s to show,** and nothing says a build is being made. Putting the text back offers another build equal to the one running.
- **R5. Local, the Source panel** opens at `main.ista`, which this program does not run, and does not follow the replay. Its twenty-odd files are one row of tabs. `local-6-source`
- **R6. Local, an error names its line and not its file** ("Line 18"), in a project of many. `local-8-newbuild`
- **R7. Going to a line** puts the cursor on `await`, so every `await` of the file lights up and the line itself barely does. `web-05-order-saverow`
- **R8. A crash's trace** is raw (`at /std/runtime._runJob (/std/runtime:382:24)`) and links nowhere. `crash-3-main`
- **R9. Two variables of one name** (the shop's `all`, one inside the `match`) show as two equal rows, and React logs a duplicate key. `shop-10-main`
- **R10.** A second start is numbered among all starts: "requestLeave 2" with no 1. The person's new start is not selected, as the canvas does.

## New design, not defects

**D1.** Points 2, 3 and 5 go past the canvas, which steps within one context, draws no execution
states and has the combobox. A step across contexts needs one order over all streams, which the
record does not have today (below). B2, B3 and B4 are defects whatever is decided.

## What matches, checked

- Playing, Paused, Replay and the sentences beside the clock; Forward's order, answers first; a held answer and a due timer in Contexts, Calls, Clock and the timeline.
- Answering with a value, with an expected failure, and with a crash, each reaching the program; "Choose true or false"; "Leave it waiting".
- The clock by amount, by date, to a timer and by its mark; its three refusals; timers let through in order; Play letting due timers through with calls open.
- An endless loop: "Running for 6 seconds", the page alive, stopped in 0.3 s. A panic in `main` and in a context, each with its reason.
- `main` refused for a synchronous extern nobody answers, with the canvas's words.
- Builds: broken with a run alive, broken at first, offered, stay, switch, "Lines may have moved".
- Stop, Reset with its question, a clean second run, pause kept across runs.
- A reload keeps the code and drops the run (web), and keeps the session (local).
- The selection's scope, the dot for what is elsewhere, "Show everything". Logs: levels, counts, filter.
- Light theme. No sideways scroll of the page at any width; Code or Panels below 760 px.
- Another file opens read only with a way back. The Database's three views and its empty states.

## Not reached

- The connection lost and `ista dev` restarted: the services were not to be stopped.
- A stand-in that fails to start, a panel that breaks, a real service's badge: nothing served has one.
- Earlier steps no longer kept (DebugLimit): the loop recorded 435,061,760 steps, and its first kept one was not walked to.
- A failed statement and more than one page of rows: the shop has neither.
- Firefox, Safari, touch and a screen reader.

## Root causes

1. **The timeline has no history to draw** (B2, B4, B5, B14, W5). `playground/frame/timeline/timeline-model.ts` builds the past from `viewed.saves` and each one's *present* waits, so a wait that ends leaves the past. The protocol tells no "awaited", "returned" or "failed" moment, and a `save` carries a context, a time and a site: no step, no reason, no outcome. So a mark cannot open a replay, a step has no time, and a failing commit looks like a save. One list of moments, each tied to its stream and step, would serve the marks, the saves, the clock of a replay and a step across contexts alike.
2. **The editor is not part of the view** (B3, W3, R7). The web shell's only link from a run to the editor is "go to this line" (`playground/web/source-lines.ts`), which moves the cursor. There is no channel for marked lines, values or errors, and nothing recorded it as owed. Local has its own reading of the same facts in the excerpt.
3. **A context "at rest" stands for two things** (B7, B8). A context that finished what it was begun for can still be called, so the runtime tells it `waiting` with no waits, and `contextStanding` (`src/playground/session/run/starts-and-contexts.ts`) passes that on. "Returned" and "waiting for a call" need two states.
4. **Two kinds of start share one command** (B1, B10). The interface lists what a host may start *and* what it may call into a context, of every package; the panel offers all of it and sends `start` for all. `startOf` (`src/runtime/host/entries/starts.ts`) refuses every `runs: 'context'`. The interface does say which is which (`mark`, `live` or `ista`), and the panel reads neither that nor whose package a function is, though both rule what it may offer.
5. **Names and values are reduced by text** (B9, B12, W4). `functionName` (`playground/kit/words/function-name.ts`) drops all up to the *last* dot, which in `delegate<…Result<…>>` is inside the type arguments. `contextWords` prints a whole value where a short name was designed. Values have two writers, which `debts.md` already lists.
6. **The examples show the machinery, not the product** (B6, W1). Each host answers at once, so there is no person's turn; and play has no pace a person can follow. The plan asked for examples with introductions and never for one that waits.
7. **Tests check that words are present, not that the page is right.** Component tests run without layout or stylesheet, over scripted events. A scripted context can be `finished`; a real one never was here. No test holds a rendered state against its artboard, which is how W2 to W6 and W8 passed.
