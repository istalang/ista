---
description: check of the playground UI canvas's final version against designer-feedback-3.md, and every place where it shows something design.md or plan.md does not say — read when amending the design and plan before the build, or when building the page
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, ui, review]
---

# UI design, final version: review

Source: canvas `AvpDv16g15efbJxiJPbfG3`, version `1798561143-02c5`, its 46 files under `project/`, compared with
`1798560299-e206`. Nothing was seen rendered. Texts come from running `Main`'s own script with each artboard's props against
a stub, and from pressing buttons in it. "Script" marks what appears only after a press, or is read from the source. **[ran]**
marks a point checked with the main checkout's `ista` build.

## 1. Version and changes

43 artboards, 34 to build now: Frame 7, Debugger 6, States 8, Panels 10 ("Built in" 6, "Database" 4), Components and words 3.
Future Plugins has 9. The previous version had 41 (Debugger had 4; the other pages are unchanged in number).

- **Added:** `DebugMain` "main selected: its awaits, variables and replay"; `DebugLibrary` "Library lines on the call stack".
- **Removed:** no artboard. The script lost `carryOn` (contexts going on after a crash).
- **Extended by stacking:** PanelAnswer (form open, fail, crash, empty), PanelStart (as it opens, a function open), PanelClock
  (playing, paused with timers due), PanelCalls (filled, empty), PanelLogs (filled, empty).
- **Reworded:** the crash texts, Clock's caption, "main cannot start", the paused message, the choice value, the crash row of Words.
- **New behaviour:** a timer "Due, held"; Mail's tab reads "Error" while its stand-in failed; locally, "The app did not start", and
  "Try again" starts the app; the Pause section is hidden once a run ended.
- `ista.css`, `plugins.css`, `Editor` and `PluginBlocks` are unchanged.

## 2. designer-feedback-3.md, item by item

| Item | Verdict | Evidence |
| --- | --- | --- |
| §1 next start is clean | applied | StateCrashed: "Each context is at its last save. The next start begins clean."; Words, Crash: "As after Stop, the next start begins clean." |
| §1 "Never went off", "Never answered" | applied | StateCrashed's timeline: "timer due Thu 31 Dec, 10:00, never went off"; script, To answer: "Never answered" |
| §2.1 endless loop | applied | StateLoop: `while true: ()`; it compiles and spins **[ran]** |
| §2.2 Clock | applied | PanelClock: "It moves when you move it, or by itself while playing." |
| §2.3 main cannot start | applied | Messages: "Add a library that answers it." The other advice is gone |
| §2.4 Calls grouping | partly | PanelCalls: `notify` under "mail 0.2.1", `managerOf` under "example/people 0.2.0". `askManager` stays under "This program" with "Open in Inbox", though the Inbox's library takes it |
| §2.5 paused message | applied | Script: "Nothing is held right now."; DebugPaused: "Held: one answer." |
| §2.6 Pause after the end | applied | StateStopped and StateCrashed have no Pause section |
| §2.7 one form for a choice | applied, with the wrong form | Blocks, Calls, List: `Ok{"sent"}`. Ista has no such form (§5.1) |
| §2.8 Mail's tab | applied | Script: tab "Error"; panel "The stand-in for mail did not start" |
| §3.1 `main` selected | applied | DebugMain: "Awaits, not saved", "Variables of main", "Replay, step 5 of 5" |
| §3.2 library line on the stack | applied | DebugLibrary: "syncPeople, library appkit 0.9", "run, library appkit 0.9", "init, app.ista:47" |
| §3.3 the form's other modes | applied | PanelAnswer: "Fail as expected" with "The program receives an Err it can handle."; "Crash" with "The run ends. Contexts keep their last save." |
| §3.4 empty states | applied | PanelAnswer "Nothing to answer", PanelCalls "No calls yet", PanelLogs "Nothing logged", PanelStart closed |
| §3.5 due, held | applied | PanelClock: "Due, held"; "Paused: timers you move past are due, and held until you press Forward." |

§4 is still ours. ShellDb: "# The text of the example with a database is still to come."; the picker's Order, Rollout and A timer have
no text.

## 3. Shown on the canvas, missing from or against design.md

Kind: **contradicts**, **missing**, or **vague** (design.md allows it without saying it).

### 3.1 The run and its end

| # | Canvas | design.md |
| --- | --- | --- |
| R1 | A run also ends by itself. ShellDb: `main` returned, badge "Ended", "The program is over. The next start begins clean." The script ends the run once no context awaits | **contradicts** §2 "The run": "everything since the last reset or build", so a second start would join the first. Words has the same old text ("since the last reset or build") |
| R2 | A crash ends the run as Stop does: "The next start begins clean." | **vague** §2 "Stop" says so for Stop only; §4.1 says "ends the run; the contexts keep their last save" |
| R3 | Start, while `main` runs: "It is already running. Running it again begins clean.", button live, while the header's "Run main" is disabled. "Start requestLeave" joins the run | **missing** §2 "The run": what a second start does |
| R4 | A clean start puts the clock back to the real time, and keeps Pause, the build number, typed inputs and answers. Reset: "The clock goes back to the real time." | **missing** §2 |
| R5 | StateLoop: "Running for 6 seconds", "It has not reached an await, so it may be an endless loop." | **missing** §2, §3: the session notices that the runner is busy, and since when |
| R6 | "Try again" on a failed stand-in starts the program at once (web: `main`; local: the app) | **contradicts** §4.1 and §8: a throwing `connect` "refuses every start", so nothing was started, and the base cannot know how an app starts. It can only load the runner again |
| R7 | "main did not start", "The app did not start" before any start was asked | **contradicts** §4.1, as R6: known when the hosts load, so "cannot start" |

### 3.2 Playing, paused, the clock

| # | Canvas | design.md |
| --- | --- | --- |
| P1 | "Forward: pause, and let one answer or timer through", live while playing | **vague** §2: the step exists only in Paused |
| P2 | Forward's order: held answers first, then the earliest timer, even one two days away and with calls open. "Forward lets through the timer for requestLeave, reza, Thu 31 Dec, 10:00" | **missing** §2: the order, and that a step may move the clock. The session must publish what is next |
| P3 | "Held: one answer and one timer"; a call reads "Answered, held" | **missing** §2, §3: a call has three states (open, answered and held, done), and the held queue is published |
| P4 | Moving the clock by hand: an amount, "+1 hour", "+1 day", "+1 week", "Go to a date", "Move to it", or a due mark on the timeline. "Moving past several timers sets them off in order, in every context."; "Time only moves forward."; paused, they are "Due, held" | **missing** §2 (§6 says only "moving it"): all these rules. It also passes deadlines while calls are open |
| P5 | "Moving to the timer for …", about a second before the jump | **missing** §2 |
| P6 | During a replay the clock does not jump by itself; Play leaves the replay and starts playing, even from Paused; Forward on the last step leaves the replay | **missing** §2 "Replay": whether the run goes on underneath. On the canvas answers still pass, the clock waits |
| P7 | What holds the clock is any open call: "Waiting for you: askManager and 1 more. The clock stays here until then." | **vague** §2: its last sentence, "An open answer form holds the clock", is now redundant |
| P8 | Pressing a held mark lets the *next* one through, not the one pressed | **missing** §2; confusing as drawn (§5.5) |

### 3.3 Contexts, waits, saves, replay

| # | Canvas | design.md |
| --- | --- | --- |
| C1 | `main` has "Awaits, not saved", each with a time, on its own track: "Awaiting Runtime.open, line 13", "Awaiting leave-sara, line 20" | **missing** §2 "Saves", §7: events exist only on commits, and `main` never commits. The runtime must report live code's awaits too |
| C2 | An await row: what it waits for, "since", "until", and the panel that ends it. Kinds: a call, a timer, a context, `Runtime.open`, a library's wait | **vague** §2 "where each waits", §7 row "The call site…": kinds, since and until are not listed |
| C3 | `run(app)`, "since 10:00", goes to "App" | **missing** §4.1: neither a call nor a timer, so nothing tells the base that App ends it. Either a plug-in claims a wait, or the row has no link |
| C4 | A context's name, "requestLeave, sara". Words: "listed by its function and first input", with its key beside it; "requestLeave 1" when started by hand | **missing** §2: the rule (here the first input is a struct, and its first field is shown), so contexts carry their inputs; and the hand-made key |
| C5 | States "Running", "Awaiting", "Returned", "At its last save", "Ended"; "awaiting, ended"; for `main` also "Failed" | **missing** §2: the list of states. No state for a context that panicked (§5.2) |
| C6 | A selection covers the context *and everything it started*; "5 more calls in other contexts", "Show everything" | **contradicts** §2 "The page frame": "one context, or everything" |
| C7 | A library frame shows a name and "library appkit 0.9", no line. The replay steps only on the person's lines; variables are those of the nearest own frame ("Variables of init" under `syncPeople`) | **vague** §2 "library frames included": such a frame has no location, and library statements need no record |
| C8 | Calls made inside a library are shown at the person's line: SQL at "set-left.ista:14" | **vague** §2 says this of saves only; §7 "the call site" must be the nearest line of the person's code. A log line needs it too, being a call inside `std` |
| C9 | "Replay, step 31 of 54" while earlier steps are gone: the numbers count dropped steps. Their saves stay listed, "Its steps are no longer kept" | **missing** §2: saves outlive their steps, and the count of dropped steps is sent |
| C10 | A replay starts at the beginning of the stretch between two awaits, with values beside each line, and the bar shows that stretch's time | **missing** §2: stretches and their times |
| C11 | `main`'s `sara`: "context leave-sara, no answer yet", later "returned "approved""; `reply`: "no answer yet"; `reminder`: "timer, due …"; `store`: "Store, open" | **missing** §2: such a value changes with no statement. The record needs a reference to a context, call or timer, and the page its state |
| C12 | "Variables when it returned", "returned: "approved"" | **missing** §2: the returned value is kept |
| C13 | Timeline: one column per event (not to scale), marks for save, await, returned, failed, due, held; "Hide returned" | **vague** §2 names only "timeline"; page only |

### 3.4 Calls, answers, logs

| # | Canvas | design.md |
| --- | --- | --- |
| A1 | In Calls, a database call reads as its SQL, result "1 row written", with "See in Database" at that statement; the head counts "3 statements" | **missing** §4.1: no way for a stand-in to say how its call reads (title, result, noun, item in its panel). Without one the base would know SQL, against §8 |
| A2 | The form has "Fail as expected" only where the call returns a `Result`: `error.message`, "Send the failure" | **missing** §4.1: only the crash is there. The interface must say that a return is a `Result`, and give both sides' schemas |
| A3 | Crash takes a message: "askManager crashed: service unavailable" | **missing** §4.1 |
| A4 | Each call shows when it was asked and answered: "answered …", "answered on the spot" | **missing** §4.1 (recorded: context, line, who) |
| A5 | Who answered has kinds that differ in shape and colour: "You", "You, as Omid", "Stand-in: Mail", "Real service: acme/payroll", "Nobody yet" | **vague** §4.1 `answeredBy(call, who)`: `who` must be a kind and a text |
| A6 | Logs: Debug, Info, Warn, Error with counts, a text filter, named fields (`count=4   role=all`), context, `file:line` | **missing** §2 says only "the program's logs" |
| A7 | "Copy the error", on a failed stand-in and a broken panel | page only |

### 3.5 Panels, tabs, frame

| # | Canvas | design.md |
| --- | --- | --- |
| F1 | Local tabs in groups: "Playground", "Libraries", "Platform" | **contradicts** §8 (no platform concept); **missing** §4: what puts a panel in a group |
| F2 | First visit, local: "The app is started from the platform's own panel, App."; trouble: "The app did not start" | **contradicts** §8: a text of the base names a platform panel. "The build is ready" is all the base can say |
| F3 | Locally there is no "Run main" anywhere: none in the header, and Start leaves `main` out | **contradicts** §2 "Starting `main` or a start". `examples/orm/shop/main.ista` has `live async fn main()`, so `ista dev` on it would have no way to start. Show it wherever the interface has a `main` |
| F4 | A tab shows a count, a dot when the only items are in other contexts, "Error" when its stand-in failed | **vague** §4.2 `report({ count, attention })`: no "elsewhere". "Error" is the base's |
| F5 | "This library brings no panel. It answers managerOf on the spot … It has answered 1 call." | **vague** §4: `page` is optional, but nothing says where this shows. No tab opens it |
| F6 | "acme/payments 0.3.1, a library outside Ista" | **missing** §4: no rule for "outside Ista" |
| F7 | A `file:line`, locally: "Opened request/request-card.ista at line 28 in your editor." | **contradicts** §3 (local source "shown read only"); **missing** §4.2 `openSource`, §3: the local server opens an editor |
| F8 | Local "Source" is a few lines in the debugger, with "Errors in your code, 3" above | **vague** §3: a section, not a pane |
| F9 | The page keeps typed inputs and answers ("remembers what was last typed"), filters, folded sections, open panels, theme | **contradicts** §3 "The page holds no state": it holds none *of the run* |
| F10 | "Build 3, up to date", "build 4 is ready", "behind your code"; "Stay on build 3", then "Switch to build 4" stays in the header; "Lines may have moved" on every location | **missing** §2: numbers, the stay choice, and that locations are stale when a newer build is only offered |
| F11 | "Lost the connection… Trying again.", "Try now", everything off; then "Connected again" or "ista was restarted. This is a fresh session." | **missing** §3: reconnecting from the last event number, and a session id |
| F12 | Trust lines: "Reloading the page keeps this session. Restarting ista does not."; "Runs in this tab. Nothing is sent. A reload keeps your code, not what ran." | **vague** §3 |
| F13 | "Reset…" asks first | page only |
| F14 | Code beside panels, two panels, or one, by width; nothing under 360 px | page only |

### 3.6 Website and database

| # | Canvas | design.md |
| --- | --- | --- |
| W1 | A picker of examples with a line each; "Opening “Order” replaces the code you edited, and starts clean."; "Your code"; an introduction to the example on first visit | **missing** §2, §3: examples, their introductions, the edited code |
| W2 | "Leave, with a database" has a Database tab and "Leave request" has not, so hosts differ per example | **missing** §3: "module addresses given to `createPlayground`" is one set for the page |
| D1 | "A scratch database: it starts empty" | **contradicts** §4's sample `summary`, "emptied at every build": it is empty at every clean start |
| D2 | After Stop, Database still has its three tabs, both tables and Previous/Next | **contradicts** §2, §4.1: the host half is dead, so only published rows can show, and paging needs it. Publish a bounded copy of every table, or say the rest is unavailable |
| D3 | Statements: parameters "$1 = "sara"", "1 row written, 0.4 ms", "Failed" with its error; "Rows 1 to 20 of 64"; column types with "key, to people"; "Show all 68 characters"; numbers never rounded; "No tables declared" | **vague** §6 "tables, rows, statements, schema"; numbers must cross as text |

### 3.7 Future Plugins: only what would change the base's seams

1. **Several panels from one library.** App, Inbox, Side by side, Screens and What's declared are all "From platform.". §4 gives
   `playground` one `title` and one `page`. A list of panels is the smallest change, and they share the acting person, so one state.
2. **The run's state for a panel.** Inbox: "Never answered" and no buttons after Stop; "Your answer is held until you press Forward or
   Play.". §4.2 gives a panel neither the ended or paused state nor "answered and held".
3. **Acting after the end.** After Stop, App's "Request leave" and "Set days left" still work and start a clean session (script). §2
   says read only. `session.start` may start clean; `session.call` must refuse.
4. **An answer by a rule** (Web requests, "Rule 1") is another kind of `who` (A5).
5. **A claimed wait** (C3).

## 4. plan.md, lines to change

| Where | Change | From |
| --- | --- | --- |
| Header, and design.md's | The UI's sources are this file and `designer-feedback-3.md`, not only the inventory and feedback 1 | |
| `contracts.md` list | Add: next thing up, held queue, call states, kinds of await, kinds of `who`, session id, busy since, dropped steps, references to contexts, calls and timers inside values | P2, P3, C2, C11, A5, F11 |
| P0.2 | Reconnect from an event number, and a restart seen as a new session | F11 |
| P0.5 | An event on each await of `main`; library code records calls and returns only; values that change with no statement | C1, C7, C11 |
| P1b scope | "An event on every commit" → and on every await of live code, with its kind, since and until; the call site is the nearest line of the person's code, for logs too; a context's inputs and returned value; a panicked context's message and trace | C1, C2, C4, C8, C12, §5.2 |
| P1b done | `main`'s awaits arrive as events; a call and a log made inside a library read the caller's line | C1, C8 |
| P1c scope | `needsPerson` and `manifest` are absent from its list of `connect` members; how a call reads elsewhere; the order of steps; moving time by hand; what a second start does; a run that ends by itself; busy detection; levels, fields and place of logs | R1, R3, R5, P2, P4, A1, A6 |
| P1c done | Add: a crash, and `main` returning, each make the next start clean; moving past two timers fires them in order, and paused holds them; an open call or `needsPerson` holds the clock; a failed `connect` refuses starts until the runner is loaded again; an expected failure reaches the program | R1, R2, R6, P4, A2 |
| P2a scope | The selection with what it started; the form's three modes; the page's own state; canvas texts to replace: R6, R7, F2, F3, §5 | |
| P2a done | "each state the canvas draws" → and a panicked context, which it does not draw | §5.2 |
| P2b scope | Opening a file in the person's editor; reconnecting; the session id; "Run main" when the program has a `main` | F3, F7, F11 |
| P2b done | Add: a page that lost the server catches up, and one meeting a restarted server says so; opening an editor needs the token and a file of the project | F7, F11 |
| P2c scope | `createPlayground({ hosts, source })` → a list of examples, each with its text, introduction and hosts; asking before edited code is replaced | W1, W2 |
| P2c done | Add: opening another example changes the panels to its own | W2 |
| P3 scope | Statements with parameters, rows, duration and failure; the empty states; what stays readable after Stop; how its calls read in Calls; empty at every clean start | A1, D1, D2, D3 |
| P3 done | "starts clean after a new build" → after every clean start; the shop's `main` can be started in `ista dev`; after Stop the panel shows what it last held | D1, D2, F3 |
| P4 scope | Library frames without statements; the returned value; numbering that counts dropped steps; saves kept after their steps are dropped | C7, C9, C12 |
| P4 done | Add: a variable holding a started context shows its later result | C11 |

## 5. Still untrue about the language or the run

1. **`Ok{"sent"}` and `Err{"no address"}` are not Ista** (Blocks, Calls, List, script's results). `Ok{"sent"}` gives "error 5139: A variant
   is built by calling it, as in 'Ok(…)'" **[ran]**; spec §5.3 says the same. Feedback 3 §2.7 allowed either form; it should be
   `Ok("sent")`. The kit prints values, so this is ours to get right.
2. **A context can fail on its own, and the canvas has no such state.** Blocks: "And of main, which is never saved: Running, Awaiting,
   Returned, Failed, Ended", with no "Failed" for a context. In Ista a context whose code panics is panicked, with a message and a trace,
   and can be retried (spec §17.3). design.md is silent too.
3. **Play after "Due, held" leaves due timers waiting.** Script: with calls open, Play keeps both timers "Due now", under "The clock stays
   here until then." Only a *jump* waits for the person; a timer already due needs none and should pass at once.
4. **"main did not start", "The app did not start"**: nothing was started (R7).
5. **A held mark lets something else through** (P8): with both timers held, pressing Reza's lets Sara's through (script).
6. **Words, Run:** "all that happened since the last reset or build" against "The next start begins clean" (R1).
7. **Editor:** completion `info (text: String)`; the parameter is `message`, a second form takes `fields`, and `debug` is missing.
8. **Error wording** is not the compiler's: it says "LeaveRequest has no field 'emploee'." with no suggestion, and "Expected String, found
   Int." **[ran]**. Sample content only.
9. **A struct has two forms:** arguments print `{employee: "sara", …}`, an answer prints `Decision{by: "omid", …}`. Choose one.
10. **To answer after Stop, locally:** "The program ended with nothing left open." while two `askManager` calls are open in the Inbox (script).
