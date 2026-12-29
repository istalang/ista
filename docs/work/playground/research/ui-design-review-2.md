---
description: item-by-item check of the revised playground UI design against designer-feedback-1.md, the truth of what it shows about the example program, and what in it design.md and plan.md do not cover — read before answering the designer again or building the page
status: active
last_updated: 2026-12-29
tags: [playground, ux, review, research]
---

# UI design, second version: review

Source: canvas `AvpDv16g15efbJxiJPbfG3`, version `1798558343-c698`, all 68 files under `project/`, compared with the
first version. Nothing was seen rendered (no `support.js`): the texts come from the source and from running `Main`'s own
script with each wrapper's props against a stub. Layout is read from the CSS. Points marked **[ran]** were checked by
running the example with the main checkout's `ista` build (`0960a86ece`) and a host module written for it.
Ids NC, CT, U and M are those of `ui-design-inventory.md`.

## A. The feedback, item by item

### Section 2, cannot work as drawn

| Item | Verdict | Evidence |
| --- | --- | --- |
| 2.1 example text; the refusal | ADDRESSED | Text identical (B). StateRefused: "main cannot start", "Nothing answers managerOf. It is an extern fn, so it must answer on the spot, and you cannot be asked."; line 8 marked. Its Start panel still offers "Start requestLeave", which needs `managerOf` too |
| 2.2 `main` unsaved | ADDRESSED | ShellMain: "main", "not saved"; section "Awaits, not saved"; hollow square marks (`.ex.await`), none of kind `save`. Words: "It never gets a save." |
| 2.3 a called function is a stack line | ADDRESSED | ShellFinish: "finish, leave.ista:40" over "requestLeave, leave.ista:29"; "Variables of finish"; `findCover` is gone |
| 2.4 after Stop | PARTLY | StateStopped: "Stopped", "Panels show what they last held. The next start begins clean."; Mail, Database, Inbox and Calls keep their content. Remains: Clock drops its timers ("Nothing is due", "The program has ended."), App as Omid says "Nobody needs a decision from you." while his Inbox shows two "Never answered", and the debugger drops what each context awaited |
| 2.5 mechanical save reasons | ADDRESSED | "Awaiting askManager, line 23 and timer, due Thu 31 Dec, 10:00", "Awaiting notify, line 34", "Returned", "Failed" |
| 2.6 one dot per await | PARTLY | Right on the website: "Saves, one per await". Every local artboard gives `init` two dots on one line: "Awaiting db, line 47" and "Awaiting run(app), line 47". The person wrote one await there; the first is inside appkit |
| 2.7 lines on rows, one action | ADDRESSED | Calls, Statements, Logs, To answer, Clock, Mail and Inbox rows link to `file:line`, where the call was made. Blocks: "Each entry goes to its line in one press" |
| 2.8 statements under their library | ADDRESSED | PanelCalls: heading "db 1.4.0", "4 statements", each with "See in Database" |
| 2.9 no seed | ADDRESSED | "A scratch database: it starts empty and holds only what the program wrote." |
| 2.10 "Written by" | ADDRESSED | Column and tinted rows gone; Statements links each to its context |
| 2.11 Shift F5 | ADDRESSED | Words: "Shift F8, Stop the program" (see C on Monaco) |
| 2.12 panels are React | ADDRESSED | Blocks: "Plug-in authors write a panel as a React component and build it from them. A panel may also hold something of its own." |

### Section 3, simplifications

| Item | Verdict | Evidence |
| --- | --- | --- |
| 3.1 drop "Every save" | ADDRESSED | One toggle: "At every await", "in the whole program" |
| 3.2 one run | ADDRESSED | Select and tree start at "Everything"; Words: "One run at a time." |
| 3.3 Go to, later | ADDRESSED | Words: "Ctrl K, Later: go to a panel, context, table or person by name" |
| 3.4 who answers, rules, later | ADDRESSED | Gone from Calls. Web requests: "Later. Sample content. Rules, and choosing to answer a call yourself, belong to this library." |
| 3.5 "Undo that edit" | ADDRESSED | StateBroken's strip has no action |
| 3.6 events in order | ADDRESSED | Equal columns of 84 px, each labelled: "29 Dec, 10:00 · 10:00 · … · 31 Dec, 10:00". CSS: "events in order, a track per context" |
| 3.7 dim, "lines may have moved" | PARTLY | Website: marks lose their fill (`.cl.old`), "Lines may have moved". Local: the note sits only in the website's code pane, so the Source section and every `file:line` link carry no warning |
| 3.8 lost connection, one state | ADDRESSED | StateLost, then "Connected again." or StateRestarted: "ista was restarted. This is a fresh session." |

### Section 4, rules

| Item | Verdict | Evidence |
| --- | --- | --- |
| 4.1 pause and step, whole program | ADDRESSED | ShellPaused with "Everything" selected; "Forward lets through the answer to askManager for requestLeave, sara" |
| 4.2 call stack, library lines | ADDRESSED | At every wait and step; `init` at its database call: "syncPeople, library appkit 0.9", "run", "init". One frame is false (B5) |
| 4.3 switching builds | ADDRESSED | StateStayed: "Switch to build 4" in the header (it reopens the strip, so two presses). "follows every save" is gone. That a page where nothing ran switches by itself is not written anywhere |
| 4.4 replay limit | ADDRESSED | ShellLimit: "Earlier steps are no longer kept. A context keeps its latest 24 steps, and this one has run 54."; dashed marks "Its steps are no longer kept" |
| 4.5 forms empty, remembering | ADDRESSED | PanelStartOpen fields empty; Blocks: "It opens empty and remembers what was last typed."; typed values survive a reset |
| 4.6 forms | ADDRESSED | No new design, as asked |
| 4.7 values in words | ADDRESSED | Blocks: "timer, due Thu 31 Dec, 10:00", "no answer yet", "2 days", "[3, 5]", a record, "none". A choice is not among them; elsewhere it is printed as `Ok{"sent"}` |
| 4.8 clock from the real time, year | ADDRESSED | "Tue 29 Dec 2026, 10:00", "Started Tue 29 Dec 2026, 10:00", "It started at the real time and moves only when you move it." |
| 4.9 who answered | ADDRESSED | Badges "You", "You, as Omid", "Stand-in: Database", "Real service", "Nobody yet"; "“You, as Omid” comes from the library that knows who Omid is." |

### Section 5, missing

| Item | Verdict | Evidence |
| --- | --- | --- |
| 5.1 errors | ADDRESSED | StateBroken: list under the code, "Line 34 …", each a link. StateFirstBroken: "No build yet". StateBrokenLocal: "Errors in your code, 3" with "Open" |
| 5.2 example picker | ADDRESSED | ShellPicker: four examples, "Opening another example replaces the code and starts clean." |
| 5.3 time by any amount or to a date | ADDRESSED | Clock: "Move forward" (amount; minutes, hours, days), "Go to a date" |
| 5.4 many contexts | ADDRESSED | ShellMany: twenty tracks, scrolling; "Hide ended" |
| 5.5 database | ADDRESSED | PanelDbRows "Rows 1 to 20 of 64", "Previous" / "Next", "Show all 296 characters"; PanelDbFailed; PanelDbNone |
| 5.6 since when | ADDRESSED | "timer, since 10:00, until Thu 31 Dec, 10:00" |
| 5.7 what one step is | ADDRESSED | In the bar, always: "Forward lets through the timer for requestLeave, sara, Thu 31 Dec, 10:00" |
| 5.8 real service; three cases | ADDRESSED | ShellReal: `contractDays`, "Real service: acme/payroll". Trust: "by a library's stand-in, by your project's real connection, or by nobody, and then it waits for you." |
| 5.9 no panel; stand-in failed | ADDRESSED | PanelNoPanel: "This library brings no panel". PanelStandinFailed: "The stand-in for mail did not start" |
| 5.10 reload, local | ADDRESSED | "Reloading the page keeps this session. Restarting ista does not." |
| 5.11 Monaco colours | ADDRESSED | Editor: both themes, by Monaco key: text, selection, errors, completion list, hover card, token rules |

## B. The example program

**Text.** Identical, 42 lines, byte for byte. No differences. The line numbers the script looks up are derived from it, and
so does every line quoted in the UI (8, 13, 20, 23, 24, 27 to 34, 37, 38, 40, 41, 42), Blocks and Editor included.

**True to §1.2 to §1.6.** `main` has no saves. Contexts are `leave-sara` and `leave-reza`, named "requestLeave, sara" with the
key beside it. Only `askManager`, `notify` and timers wait on the outside; `managerOf` is "answered on the spot" and never
waits. `main` awaits "leave-sara", then "leave-reza", both on line 20. Its three broken lines do not compile, at the lines
shown **[ran]** (the compiler's wording differs: "This '(' is never closed by a ')'.", "Expected String, found Int.").

**Untrue:**

1. **A crashed call fails the wrong thing [ran].** StateFailed: "requestLeave, sara, failed", "Failed at line 28", while `main` is
   still "awaiting"; the form says "As if the service broke. The context fails." In fact `delegate` runs the call in live code,
   the runtime `main` opened. A rejected `askManager` panics **`main`**: the run ends with
   "The host's /pkg/leave.askManager rejected: service unavailable". Neither context fails: both stay at their last save, and
   starting `main` again over the same store asked both again and finished both. Neither the feedback nor `design.md` says this.
2. **"Failed" listed under "Saves, one per await"** (StateFailed, row 2). A stretch that panics is never saved (spec §14, atomic segments).
3. **`init` has two save dots for one await** (2.6).
4. **`main`'s variables never change:** with Sara's request returned (`done`, `main` selected), `sara` still reads
   "context leave-sara, no answer yet".
5. **`managerOf` in the call stack** when replaying line 32: "managerOf, library example/people" over "requestLeave". It is a
   call to the outside with no Ista frame, and at that step it has already answered (`boss = "omid"`).
6. **A variable outside its scope:** ShellLimit at line 30, and every later wait at line 28, show `boss: "omid"`, declared in the
   `case reminder` of an earlier turn of the loop.
7. **StateLoop contradicts itself:** `main` lit at line 13, `await Runtime.open(…)`, with "It has not reached an await". The leave
   program has no endless loop to show.
8. **Editor's completion and hover:** `info (text: String)`; the parameter is `message`. `log` also has `debug` (C).
9. **Local mode reuses the website's line numbers** for `request/request-card.ista` ("request-card.ista:23"), so its Source section
   shows the website's text under another file's name. Sample content only.

## C. New in this version

| New | Implies | Against design.md, plan.md |
| --- | --- | --- |
| Example picker (ShellPicker) | several example programs; opening one replaces edited code without asking | COVERED (plan P2c), except losing edits: UNCLEAR |
| `main` track, "Awaits, not saved" | awaits of live code as events | COVERED (§2; plan P4). The await events of `main` themselves are not named: "An event on every commit" gives none for it |
| "At every await" toggle beside Play / Pause | the same state as the Pause button | COVERED (§2), two controls for one thing |
| A third state, neither playing nor paused: answers pass at once, timers wait | the default at start | UNCLEAR: §2 has play, pause and one step |
| "Play: … until something needs you" stops only at a **new** open call | with calls already open it goes on. In local, with two tasks in Omid's inbox and Mail answering `notify`, it never stops (forty presses of Forward reach 7 Feb 2027) | UNCLEAR: §2 "until something needs the person" |
| "Answered, held", amber diamond | a held answer is an event the page sees | COVERED (§2 pacing) |
| Move by an amount, to a date; "Moving past several timers sets them off in order" | passes many timers and does not stop at a new question; while paused it stops at the first | COVERED (plan P1c "moving time"); what stops it: UNCLEAR |
| "Time is held here", "Put the answer aside" (kept from v1) | a timer waits while its context's call is being answered | NOT COVERED |
| Bar text naming the next answer or timer | the session tells what is next | COVERED in effect; no message is named |
| "Hide ended" | filter in the frame | NOT COVERED, page only |
| "since", per wait | when each wait began | COVERED in part (§2 "its wait"); the time is not named |
| "Replay, step 31 of 54", "keeps its latest 24 steps" (the script's default is 500) | the record counted in steps | CONTRADICTS §2 and plan P4: kept "up to a size" |
| Error list on the website; "Errors in your code" in the local debugger | diagnostics sent to both | COVERED (§2) |
| "main cannot start", with Run main disabled before any press | the refusal is known from the build, not at the start | CONTRADICTS §4.1 and plan P1c, which refuse the start; no message for it earlier |
| "Switch to build 4" in the header | | COVERED (§2) |
| Stopped: badge "Stopped", "Never answered", "Run main again" | | COVERED (§2) |
| Stopped: Back, replay and variables still work | the record outlives the runner | UNCLEAR: §2 keeps "what they last published" |
| Stopped: App's "Request leave" still works and starts a clean session | a panel that acts after Stop | CONTRADICTS §2 "read only" |
| Calls grouped by library and version, "This program" | the package that declares each external call | NOT COVERED: §4 gives the package of the **host file** |
| "See in Database" | open another panel at one item, from a built-in panel | NOT COVERED: `session` has no such member, and the base would name a plug-in |
| "Open in Inbox", "askManager, Inbox" | which panel ends a wait, and opening it | NOT COVERED (was NC5) |
| "people", group "No panel", "Stand-in: people" | a stand-in with no page | CONTRADICTS §4: a module without `playground` is a real service; `page` is not said to be optional |
| "The stand-in for mail did not start"; its calls fall to To answer; "tried again at the next start" | `connect` or loading may fail and the program still starts | NOT COVERED |
| "Real service: acme/payroll" | the answerer's package | COVERED (§4) |
| Database paging, long text, failed statement, "0.4 ms", rows read | the driver's result and time per statement | COVERED (plan P3); failure and time not named |
| "No tables declared" | | COVERED (§5) |
| Logs: `file:line`, a row goes to its line | the line of each log call | NOT COVERED: §2 says "the program's logs"; §7's call sites are of host calls |
| Logs: Info, Warnings, Errors only | | CONTRADICTS the std: `log` has `debug` and every function takes `fields`; neither is shown |
| Inbox: "Its next timer is due Thu 31 Dec" | a panel reads another wait of the context | NOT COVERED: not on `session` |
| "The playground's time" real start, "Reset: The clock goes back to the real time" | | COVERED (feedback 4.8); design.md does not say it |
| Editor: token rules | Monaco colours code by a grammar | UNCLEAR: §3 names the language server only; `research/runtime-control.md` lists its semantic tokens |
| Keys F9 (back), F8, Shift F8 (stop), F10 | page keys while Monaco has the focus | NOT COVERED. In Monaco F8 and Shift F8 already go to the next and previous problem (from knowledge, not checked: Monaco is not installed) |
| The trust line hidden at phone width (`.trust{display:none}`) | | CONTRADICTS the brief §5.7 and feedback 5.8; Words' "Dropped" column does not list it |

## D. Removed without being asked

1. The clock's seven-day ribbon with its clickable marks. "Due next" and the timeline carry the same facts.
2. "spawned by …" at the foot of the call stack, one press to the parent. The tree still nests.
3. "no longer needed, not saved" on variables (the brief asked for it). Dropped names now vanish.
4. A log row no longer selects its context; it goes to the line and the context is plain text.
5. Database from the website's tabs (six remain). Follows from the text without tables, but plan P3 shows it in both shells
   and no website artboard does.
6. The local Source section and any selected context in local mode: every local artboard has "Everything" selected. The script still has it.
7. An artboard of a context started by another in a chain of three (ShellChild).
8. Badge "Rule" from Blocks, still used in Web requests and Screens.
9. "Withdrawn" tasks, now "Never answered".
10. Play's label in a replay, "Leave the replay and play". Play still leaves the replay, without saying so.

## E. Old items still true and unsettled

- NC3: the "•" (only other contexts have something) and the amber count; `session.report({ count, failed })` has neither.
- NC5: which panel ends a wait, and opening it.
- NC15: "Running for 6 seconds" needs real time measured; adopted in feedback §6, absent from design.md.
- NC20: the keys are still "Proposed".
- U4: replay, variables and saves after Stop (C).
- U7: `askManager` is drawn as a call the Inbox answers ("You, as Omid"); design §6 has the Inbox answer with `app.call`, which is no call's result.
- U11: "Run app" starts `init`, a saved context, not `main`; which function `ista dev` runs is not said.
- U12: while the connection is lost the timeline's marks still act (pressing a due timer moves the clock), against "Nothing can be … moved".
- M3: who the page acts as is visible only inside the platform's panels.
- What a context started from the Start panel is called: "started by you", with no key shown or asked for.
- Two words for one thing: "Run main" and "Start main", "Run app" and "Start init"; "App" is the program and a panel.
- "Held while you answer" is only in the brief.

## F. Notes addressed to engineers

No questions. canvas.json's notes are headings only ("Built in", "Database, from db", "Platform: the app, by person",
"Platform: inbox, screens, manifest", "Other libraries"). Statements to act on:

- Editor: "Colour names are Monaco's own keys. Token names must match the ones your grammar gives."
- Words, keys: "Proposed. The artboards do not respond to these yet; Tab, Enter and Space work."
- Example picker: "“Order” has no text on this canvas yet, so the leave request stays open." Three programs are ours to write:
  Order, Rollout, A timer.
- Web requests: "Later. Sample content."
- Blocks: "A panel may also hold something of its own."; numbers "are never rounded".
