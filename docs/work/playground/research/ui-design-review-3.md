---
description: final check of the playground UI design's third version against designer-feedback-2.md, the truth of what it shows, how ready the canvas is as an implementer's source, and what in it design.md and plan.md do not cover — read before building the page or answering the designer again
status: active
last_updated: 2026-12-29
tags: [playground, ux, review, research]
---

# UI design, third version: review

Source: canvas `AvpDv16g15efbJxiJPbfG3`, version `1798560299-e206`, all 44 files under `project/`, compared with version
`1798558343-c698`. Nothing was seen rendered (no `support.js`): the texts come from running `Main`'s and `PluginApp`'s own
scripts with each wrapper's props against a stub, and from pressing buttons in it. Layout is read from the CSS only.
Points marked **[ran]** were checked with the main checkout's `ista` build. "Script only" means the state exists in the
component and appears after a press, but no artboard opens in it.

## A. The feedback, item by item

### §1.2, two run states: yes

- The bar's pill is "Playing" or "Paused" ("Replay" while replaying; none when nothing runs or an endless loop spins).
- Words: "Answers pass as they come. When only a timer is left and nothing waits for the person, the clock moves to it." and
  "Nothing passes. Forward lets one answer or timer through."
- With a call open, Play does not move the clock: "Waiting for you: askManager and 1 more. The clock stays here until then."
  An open Inbox task counts too. With none open: "Moving to the timer for requestLeave, reza, Thu 31 Dec, 10:00", then it jumps.

### §2, still untrue

| Item | Verdict | Evidence |
| --- | --- | --- |
| 2.1 the wrong thing fails | ADDRESSED | StateCrashed: "The run ended", main "failed" at line 20, both contexts "at its last save"; form: "As if the service broke. The run ends. Contexts keep their last save." (the form's Crash mode is script only) |
| 2.2 "Failed" among saves | ADDRESSED | The Saves list filters it out; Words: "A stretch that fails is never saved." The timeline keeps a failed mark on `main` only |
| 2.3 after Stop | ADDRESSED | StateStopped: "awaiting, ended" with both awaits; Clock "Was due", "Never went off"; Back, replay and variables work. App as Omid shows his task without buttons (script only); PluginInbox shows two "Never answered". See D for App's live buttons |
| 2.4 `sara` after return | ADDRESSED | `main` selected: `context leave-sara, returned "approved"` (script only) |
| 2.5 `managerOf` on the stack | ADDRESSED | Line 32 has only `requestLeave` on the stack; the call is in Calls, "answered on the spot" |
| 2.6 `boss` outside its `case` | ADDRESSED | DebugLimit, line 30: `req`, `reply`, `reminders`, `reminder`. Removed at each turn of the loop and in `finish` |
| 2.7 StateLoop | PARTLY | A two-line program, no line lit, as asked. That text does not compile (B1); our own wording asked for it |
| 2.8 stand-in failed to start | ADDRESSED | "The stand-in for mail did not start, so the program did not start either.", "Try again"; every start disabled |
| 2.9 no number of steps | ADDRESSED | "Earlier steps are no longer kept. A context keeps its latest steps." |
| 2.10 refused start | ADDRESSED | Start panel: "Nothing can start until something answers managerOf.", both buttons disabled (script only) |

### §3, small

| Item | Verdict | Evidence |
| --- | --- | --- |
| 3.1 moved by itself | ADDRESSED | Messages: "Nothing had run, so the page moved to build 4 by itself." |
| 3.2 lines may have moved, local | ADDRESSED | StateBrokenLocal: "Source, request/request-card.ista. Lines may have moved"; the note in each panel's head; links dotted and muted |
| 3.3 lost connection, marks | ADDRESSED | The timeline and panels get `pointerEvents: none`; every run control is off (script only; the artboard is the strip) |
| 3.4 picker asks first | ADDRESSED | "Opening “Order” replaces the code you edited, and starts clean.", "Open Order", "Keep my code" |
| 3.5 Debug level, fields | ADDRESSED | PanelLogs: "Debug 1"; "People synced", `count=4   role=all` |
| 3.6 trust line on a phone | ADDRESSED | Words, dropped at 360 to 760 px: "the line that says where the program runs" |
| 3.7 one name per action | ADDRESSED | "Run main" in header and Start; local header has no run button; "Start the app" is in the platform's panel |
| 3.8 name of a context started by hand | ADDRESSED | DebugMany: "requestLeave 1" to "requestLeave 20" |
| 3.9 a choice value | PARTLY | Blocks: `Ok, with "sent"`. Calls and the List block still print `Ok{"sent"}`: two forms for one kind |

### §4, wanted back

| Item | Verdict | Evidence |
| --- | --- | --- |
| 4.1 local, a context selected | ADDRESSED | ShellLocal: "requestLeave, sara", Source at line 28, "Variables of requestLeave" |
| 4.2 context started by another | ADDRESSED | ShellLocal: `requestLeave`, `setLeft`, `daysLeft` under `init` (two levels, not the old three) |
| 4.3 database on the website | ADDRESSED | ShellDb, "Website, an example with a database". Code pane: "# The text of the example with a database is still to come." Ours to send |

### §6, fewer artboards

| Item | Verdict | Evidence |
| --- | --- | --- |
| 6.1 later plug-ins apart (agreed: a page, not a canvas) | PARTLY | Page "Future Plugins", with own component, blocks and CSS. `Main` still carries traces of them (C) |
| 6.2 one per layout or state | ADDRESSED | 66 to 41: 32 to build now, 9 later |
| 6.3 none for tokens or tables | ADDRESSED | Half carries the light theme; the tablet artboard is gone |
| 6.4 messages as one list | ADDRESSED | Messages: ten strips |
| Frame (5) | ADDRESSED | All five, plus ShellDb (§4.3) and the picker: 7 |
| Debugger (4) | ADDRESSED | DebugPaused, DebugReplay, DebugLimit, DebugMany |
| States (7) | ADDRESSED | 8: "does not compile" is three artboards, as listed |
| Built-in panels (6) | ADDRESSED | PanelAnswer, PanelStart, PanelClock, PanelCalls, PanelLogs, PanelTrouble |
| Database (4) | ADDRESSED | DbRows, DbStatements, DbSchema, DbEmpty |
| Others (3) | ADDRESSED | ShellPicker, Editor, Blocks and Words (two artboards) |

## B. Truthfulness

**Text.** The program in `Main` and in `PluginApp` is identical to designer-feedback-1.md §1.1, 42 lines. No differences.
**Lines.** Every line quoted for it is derived from the text and right: 8, 13, 20, 23, 24, 27 to 34, 37 to 42. Blocks' typed-in
lines (24, 33, 34) are right too. Local mode reuses these numbers for `request/request-card.ista`, sample content only.

**Untrue:**

1. **StateLoop's program does not compile [ran].** `live async fn main():` / `  while true:` gives "error 2010: Expected a body on
   the same line or an indented block", while the page says "No errors" and "Build 3, up to date". designer-feedback-2.md §2.7
   asked for exactly this. `  while true: ()` compiles.
2. **Clock: "It started at the real time and moves only when you move it."** Play moves it by itself (§1.2; Words says so).
3. **"main cannot start": "… or declare it extern live async fn."** That alone does not compile [ran]: "ista code calls nothing
   live: 'managerOf' is live". The call at line 32 must change too, to `await runtime.delegate managerOf(…)`.
4. **After a crash, "Run main" asks only the crashed call again** (pressing it on StateCrashed: a second `askManager` for Sara, Reza's
   unchanged). In fact every unanswered call is made again: both were asked **[ran]**. `main` also starts from its first line, so its
   await at line 13 happens again; the canvas shows only line 20.
5. **After a crash, "Never went off" and "Never answered"** on timers and calls that "Run main carries on". True after Stop only.
6. **Calls: "under the library that answers it".** Once a reminder has run, `notify` ("Stand-in: Mail") and `managerOf`
   ("Stand-in: people") are listed under "This program" (script only; PanelCalls opens before either).
7. **Paused: "Nothing has arrived since you paused."** also right after Forward let an answer through (script only).
8. **Stopped, and crashed: the Pause section still says "Answers pass as they come."** Nothing runs.
9. **Editor, unchanged:** completion `info (text: String)`. The parameter is `message`; `debug` is missing from the list.
10. **Error wording** (StateBroken and others) is not the compiler's, which says "Expected String, found Int." Sample content only.

True and checked: saves and their reasons, awaits with since and until, `main` "not saved", variables per scope, `finish` over
`requestLeave`, the crash landing on `main`, Stop and new builds starting clean.

## C. The canvas as an implementer's source

| Page | Artboards |
| --- | --- |
| Frame | 7 |
| Debugger | 4 |
| States | 8 |
| Panels ("Built in" 6, "Database" 4) | 10 |
| Components and words | 3 |
| Future Plugins | 9 |

- **Base:** Frame, Debugger, States, Components and words, and "Built in" on Panels. **Database panel:** "Database" on Panels, ShellDb, Blocks.
- **Files to read for both:** `Main` 84,024 bytes, `Blocks` 19,626, `ista.css` 27,996, `Words` 5,923, `Editor` 15,845. The other
  build-now files are wrappers of 0.7 to 2 KB whose props say which state they show.
- **Later plug-ins:** `PluginApp` 41,248 bytes, `PluginBlocks` 17,886, `plugins.css` 2,794. None is needed for what is built now.
- **Separation is real but not complete.** `Main` no longer draws App, Inbox, Mail, Screens or Web requests, but keeps:
  - local tabs "Mail", "App", "Inbox", which open "Later. This panel belongs to its library. It is drawn on the page Future Plugins.";
  - `claimed()`, a rule by name that sends `askManager` to the Inbox;
  - sample people, `init`, `setLeft`, `daysLeft`, `yearlyReset`, needed by the local and database artboards.
  These are sample data, not things to build.
- **Copied, not shared:** 176 of `PluginApp`'s 227 longer lines, and 55 of `PluginBlocks`' 65, are the same as in `Main` and `Blocks`.
  A later change to one will not reach the other.
- **Duplicates:** none that differ only in sample data. Closest: StateBroken and StateFirstBroken (asked for).

**Unclear for an implementer:** where two of PanelTrouble's panels live. In v2 "people" (under "No panel") and "Payments" were local tabs;
now no tab opens them. The stand-in's error panel is not on the Mail tab either: with the stand-in failed, that tab says "Later".

**States of design.md §2–§4 with no build-now artboard:**

1. `main` selected: "Awaits, not saved", its variables, its replay (§2 "saved and unsaved code alike"). v2 had it.
2. Library frames on the call stack (§2). Script only: replay `init` to its database call.
3. The page while `main` cannot start, while a stand-in failed, and while the connection is lost: strips only.
4. A due timer held while paused: badge "Due, held" (§2), script only.
5. The answer form's "Crash" and "Fail as expected" modes (§4.1), script only.
6. Empty To answer, Start as it opens, empty Calls and Logs, script only.

## D. New in this version

| New | Implies | Against design.md, plan.md |
| --- | --- | --- |
| "At its last save", a state of a context | contexts outlive a crashed run | COVERED (§4.1) |
| After a crash "Run main carries them on", same tracks, calls and clock kept | the store and the record survive the crash; a start is not always clean | UNCLEAR: §4.1 keeps the saves; no text says the next start uses them (feedback 2 §1.1 does) |
| After a crash, "Start requestLeave" silently starts clean and drops both contexts | two starts, two meanings | UNCLEAR |
| Crash with no `main` (started by hand): "Each context is at its last save.", yet the next start is clean | saves shown that nothing can carry on | UNCLEAR |
| "Forward: pause, and let one answer or timer through" | Forward while playing also pauses | UNCLEAR: §2 has the step only in Paused |
| Play during a replay leaves it and starts playing, even if it was paused | | UNCLEAR |
| "Moving to the timer for …", about a second before the jump | the session announces a jump, then makes it | NOT COVERED |
| "Paused: timers you move past are due, and held until you press Forward." | moving the clock by hand while paused | COVERED in effect (§2 "nothing passes"); not stated |
| "Try again" on a failed stand-in | a new runner on request | COVERED (§4.1, feedback 2 §2.8) |
| Asking before an example replaces edited code | the page knows the code was edited | COVERED (plan P2c), page only |
| Log fields and `file:line` | each log event carries both | NOT COVERED: §2 says "the program's logs" (accepted in feedback 2 §3.5, §5) |
| "See in Database", "Open in Inbox", "Open Calls" | | COVERED (§4.2 `session.open`) |
| Calls under the library that answers | the host file's package | COVERED (§4) |
| "Hide returned" (was "Hide ended") | | NOT COVERED, page only |
| "requestLeave 1" | the base names hand-started contexts | NOT COVERED (accepted in feedback 2 §3.8) |
| Future Plugins: after Stop, Sara's "Request leave" and Lena's "Set days left" still act and start a clean session | a panel that acts after Stop | CONTRADICTS §2 "read only" (later work) |

## E. Removed without being asked

1. The Keys table in Words. We said we would choose the keys, so nothing is lost.
2. The artboard with `main` selected (C, state 1).
3. Artboards of empty To answer, empty Logs and Start closed. §6.2 asked to stack a panel's empty state, not to drop it.
4. The tabs of "people" and "Payments" (C, unclear).
5. A full local artboard with a real service: it is now only inside PanelCalls.

## F. Notes addressed to engineers

No questions; canvas.json's notes are the headings "Built in" and "Database". Statements to act on:

- ShellDb: "# The text of the example with a database is still to come." Ours.
- Example picker: Order, Rollout and "A timer" have "no text on this canvas yet". Ours.
- Editor: "Token names must match the ones your grammar gives." Settled as ours in feedback 2 §5.
- Web requests: "Later. Sample content."
