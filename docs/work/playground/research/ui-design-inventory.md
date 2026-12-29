---
description: factual inventory of the delivered playground UI design (frame, artboards, panels, debugger, copy), each implied capability checked against the brief, design.md, plan.md and the later decisions — read before amending the plan or answering the designer
status: active
last_updated: 2026-12-29
tags: [playground, ux, inventory, research]
---

# UI design inventory

Source: the design folder's `Main.dc.html` (one component), its wrappers, `Blocks`, `Words`, `ista.css`, `canvas.json`.
The folder lacks the `support.js` its pages load, so nothing was seen rendered: the texts below were read from the
source and by running `Main`'s own script, with each wrapper's props, against a stub. Layout is read from the CSS.

"Brief" is `design-brief.md`, "design" `design.md`, "review" `plan-review-r1.md`, "decisions" the facts settled after
those files. "Spec" and "runtime-control" are cited only where the repository itself settles a point.
Function names in brackets (`pClock`) are in `Main.dc.html`.

## 1. The frame

Rows, top to bottom, in both modes: header, strip, body, timeline. No sidebar, no resizing, no settings.

**Header.** Brand, linking to istalang.com. Title: "Example: leave request" (web), "Leave" (local). Build badge.
"Context" select, present once something has run, listing "Run 1, everything" and every context, indented by parent,
with its state. Buttons: "Run main" (web) or "Run app" (local), "Reset…", and the theme ("Light" or "Dark").

**Strip.** One message at a time with its actions: reset confirmation, lost connection, compile error, new build, or a note
("Opened … in your editor.", "Connected again.") with "Dismiss".

**Body, website.** Code left (`leave.ista`, "No errors" / "1 error" / "Checking…"), one panel area right (at least 430 px).
Seven panels as a row of tabs: Debugger, To answer, Start, Clock, Calls, Logs, Database.

**Body, local.** No code pane. A 186 px list of 15 panels in three groups, and two panels beside it:

- Playground: Debugger, To answer, Start, Clock, Calls, Logs
- Libraries: Database, Mail, Web requests, Payments
- Platform: App, Inbox, Side by side, Screens, What's declared

Defaults: Debugger, plus App in local. Opening a panel puts it in the first slot and moves the previous first one to the
second. "Side by side" takes both. More than seven panels turns tabs into the list, in either mode.

**Tab badges.** A count for the selected context and what it spawned; amber on To answer and Inbox; "•" when only other
contexts have something; "Error" on a broken panel.

**Panel.** Name, one line saying where it comes from ("From db. …"), a list of blocks. App, Inbox, Screens and What's declared
have a row of people on top; Side by side has one per half. Trust line at the foot of the panel area.

**Timeline.** Always there, full width: run controls, time and note, day ruler, one track per context (84 to 140 px, then scrolls).

**Selection filters most panels.** To answer, Clock, Calls, Logs and Database's Statements show the selected context plus its descendants, and say
"N more … in other contexts" with "Show the whole run". Database's rows are tinted, not filtered. Inbox filters without saying so. App and Mail
ignore the selection, though Mail's tab count follows it.

| Width (Words, CSS) | Website | Local | Dropped |
| --- | --- | --- | --- |
| Over 1100 px | code and one panel area | list and two panels | nothing |
| 761 to 1100 | the same, panel area at least 360 px | one panel; the list becomes tabs, no group names | second panel; every other day label |
| 360 to 760 | "Code" / "Panels" switch | one panel | Reset, theme, "Ista"; context select on its own row; controls above tracks; 44 px targets |
| Under 360 | "Not supported" | "Not supported" | |

## 2. Artboards (51)

Defaults: `scenario=fresh`, `mode=web`, `theme=dark`, actor Sara.

**Page "Playground"**

| Artboard | Props | Shows |
| --- | --- | --- |
| Main | none | First visit. "Nothing has run yet"; "Press Run main. You play the outside world from the other tabs." |
| ShellWaiting | `waiting` | Main finished; Sara's and Reza's requests awaiting, each on `askManager` and a timer. Line 27 lit |
| ShellChild | `child` | Two days later: Sara approved, her finished request spawned `findCover`, which is selected |
| ShellPaused | `paused` | "Every await" on; answer given; "Paused at an await", "The answer arrived. Step or play runs this context to its next await." |
| ShellReplay | `replay` | "Replay, line 5 of 9" of Sara's third save; values beside lines; inverted timeline |
| ShellPlugin | `done`, `panel=log` | Logs open, filtered to the selected context: 4 of 6 lines |
| ShellLight | `child`, light | ShellChild in light |
| ShellLocal | `child`, local | List, Debugger with a five-line Source, App as Sara |
| ShellLocalOmid | `waiting`, local, `actor=omid` | The same acting as Omid: 2 open tasks |
| ShellRun | `child`, `all=1` | Whole run selected: "2 contexts awaiting", totals on tabs, no Variables, Call stack or Saves |

**Page "States"**

| Artboard | Props | Shows |
| --- | --- | --- |
| StateLoading | `loading` | "Compiling build 1", "Checking…"; controls disabled |
| StateBroken | `broken` | Line 34 underlined, "Build 3, behind your code", strip with "Undo that edit" |
| StateNewBuild | `newbuild` | "Build 4 is ready", with switch or stay |
| StateFailed | `failed` | "Failed at line 28", "askManager crashed: service unavailable"; Reza's context goes on |
| StateLoop | `loop` | "Running for 6 seconds"; Stop enabled; no line, variables or stack |
| StateLost | `lost`, local | "Lost the connection to ista on this computer"; body dimmed |

**Page "Narrow"**

| Artboard | Props | Shows |
| --- | --- | --- |
| PhoneCode | `waiting` (390) | Code view |
| PhoneDebug | `child`, `view=panels` (390) | Debugger |
| PhonePlugin | `answering`, `panel=answer` (390) | Answer form while time is held |
| HalfLocal | `child`, local (800) | One panel, tabs |
| TabletWeb | `child` (1024) | Code and one panel area |

**Page "Plug-in panels"** (`only=` one panel, no frame)

| Artboard | Props | Shows |
| --- | --- | --- |
| PanelAnswerOpen / Form / Empty | `answer`; `waiting` / `answering` / none | Two open calls / form open, 4 days on / "Nothing to answer" |
| PanelStartClosed / Open | `start`; none / `open=requestLeave` | Three functions closed / one open with its form |
| PanelLogsAll / Empty | `log`; `done` / none | 6 lines / "Nothing logged" |
| PanelClockDue / Held | `clock`; `child` / `answering` | Two timers due / "Time is held here" |
| PanelCalls | `calls`, `done` | 9 calls, newest first, and "Who answers notify?" |
| PanelDbRows / Empty / Statements / Schema | `db`; `done` / `waiting` / `dbtab=stm` / `dbtab=schema` | A row / columns and "No rows in leaves" / 3 statements / diagram |
| PanelAppSara / SaraForm / Omid / Lena / LenaSet | `use`, local, `actor`, `nav` | Her page / Request leave form / a task, no pages / Team leave / Set days left form |
| PanelSideBySide | `side`, local | Sara and Omid at once |
| PanelInboxOmid / Sara / Withdrawn | `inbox`, local; `ended` for the last | Two tasks, one open / empty and why / two withdrawn after a stop |
| PanelScreens | `screens`, local | One screen alone with sample inputs |
| PanelDeclared | `app`, local | Pages, services, schedules, roles |
| PanelWebRequests | `web`, local | Requests, reply form, rules; "Sample content for this later panel." |
| PanelMail | `mail`, local, `done` | Three messages, "Caught" |
| PanelBroken | `pay`, local | "This panel stopped working" |

**Page "Components and words":** Blocks, Words.

## 3. Panels

**Debugger.** Section 4.

**To answer** ("Calls that no library stands in for."). Per call: number, function, "Nobody yet" or "You are answering", "Asked …, 4 days ago",
arguments as JSON, link to the context.
- "Answer" opens a form: title, "Returns Decision", modes "Answer", "Fail as expected" (only for a `Result`), "Crash".
- "Send answer", "Send the failure" or "Crash the call"; "Leave it waiting".
- Fields: text, and a two-way choice for `bool`. An optional is a text field marked "string, optional".

**Start** ("The functions of this program you may call."). `main`, `requestLeave`, `findCover`, closed at first, one open at a time;
prefilled typed fields, "An int, like 3", "Start requestLeave", "It takes no inputs."

**Clock** ("From time. It moves only when you play or skip."). Time, a seven-day ribbon with clickable marks, "+1 hour", "+1 day", "+1 week".
"Due next": date, "In 1 day, giveUp", "Skip to it", context link. While held: "Time is held here", "Put the answer aside".

**Calls** ("Everything the program asked for, newest first."). Number, function, time, arguments → result, who answered, context link,
"Go to To answer". On top: "Who answers notify?", "Applies from the next call.", "Rule: always “sent”" (local: "Stand-in: Mail") or "I will".

**Logs** ("From log. What the code wrote, oldest first."). All, Info, Warnings, Errors with counts; text "Filter"; time, level, message, context.
A line selects its context.

**Database** ("From db. A scratch database, emptied at every build.").
- Tables: a tab per table with its row count; columns with "bigint, key", "text, to people", "text, unique", "text, optional"; rows;
  "written by" linking to a context; "Rows 1 to 1 of 1."; the selected context's rows tinted. No editing, no paging control.
- Statements: SQL, parameters, time, "1 written, 0.4 ms", context link. Newest first.
- Schema: boxes and lines, and the references in words.

**Mail** (local). Text, recipient, time, "Caught", context link. No action.

**Web requests** (local). Requests with "Nobody yet" or "Rule 1"; "Reply", "Fail", "Write a rule"; status and body; rules table (matches, replies, used), "Add a rule".

**Payments** (local). The panel in error: "Reload this panel", "Copy the error".

**App** (local). As the chosen person: Pages, Services, Inbox, and the app's own screen, which works: requesting leave, approving, setting days left.
Acting starts the app if it is not running. "None for Approvers" when a person has no page.

**Inbox** (local). Open tasks: title, since when, next reminder, "Open task", context link; the task's own screen; why this person has it. "No longer open": answered
("You, as Omid", "Gone from every inbox.") or "Withdrawn".

**Side by side** (local). App twice, each with its own person.

**Screens** (local). Three screens; "320 wide" / "Full width"; "Light screen" / "Dark screen"; editable inputs; "What the screen did"; badge "Sample inputs, not the running app".

**What's declared** (local). By kind, "Sara can open" / "Not for Sara", description, "Line 20"; roles with their people.

## 4. Debugger, timeline and replay

**Debugger sections** (each collapses): a state pill with a sentence, then

| Section | Content | Action |
| --- | --- | --- |
| Runs | Runs, contexts nested by who spawned them, and under each awaiting context every call it awaits with the panel that ends it ("askManager → To answer", "time.delay → Clock, Wed 4 Mar") | select a run or context; open that panel |
| Source (local only) | Five lines around the current line | none |
| Variables | Name and value; structs open one level; "no longer needed, not saved"; `returned` | open a struct |
| Call stack | Functions with `file:line`; library frame ("Table.insert, library db") in a replay; "spawned by …" | go to the line; select the parent |
| Saves | Number, reason, time, newest first | replay the stretch that ended there |
| Pause at | "Every await", "Every save": two exclusive checkboxes for the whole session | toggle |

**Controls**

| Control | As drawn |
| --- | --- |
| Back, "Step back through what ran" | Enters the replay at the last line of the selected context's last save, then one line back, crossing saves to the context's start. Off when a whole run is selected |
| Play, "Play: move from one moment to the next" | Lets paused contexts go, then jumps to the next due moment every 1.5 s. Halts when a context pauses, time is held or nothing is due |
| "Pause" (Play while playing) | Stops that automatic movement of time. It does not hold a context |
| Forward, three meanings | "Next line" in a replay; "Step to the next await" when something is paused (all paused contexts under the selection at once, or all anywhere if none is); else "Skip to the next moment" |
| Stop, "Stop every run" | Ends every live context, withdraws open calls. No confirmation |
| Time | Opens Clock |

**Replay.** `{context, save, line index}`. The current line has a dashed outline, lines passed keep their values beside them, the rest is dimmed; pill
"Replay, line 5 of 9", "This already ran. Nothing is running now."; time and needle go to the save's time. Variables and stack follow the line. Other panels keep showing the present.
Stepping past the last line, or Play ("Leave the replay and play"), leaves it.

**Timeline.** One axis from the session's start to the later of five days, two days past now, or half a day past the last timer. Per context: a bar while alive,
a dot per save ("… Replay it"), a dashed line to a diamond where its timer is due ("… Skip to it"), a needle at now. Contexts outside the selection are grey. No zoom.

**Whole run selected.** "Run 1, everything": all counts, no lit line, no Variables, Call stack or Saves, no Back.

**Data this needs**

- Contexts: function, first input, parent, run, state, since, outcome, error with line.
- Every wait of a context at once, each with its call or timer, due time and the panel that ends it.
- Every save: time, line, a reason in words.
- For **every** stretch of **every** context, kept for the session: the lines in order with the values each changed.
- Variables by name at any replayed line, not only at saves; call stack at any line, library frames included.
- A trace is grouped by save, so a stretch still running (the loop) has nothing to replay.

## 5. Implied capabilities

### Covered

| Control or copy | Where |
| --- | --- |
| "Run main", "Start requestLeave" and typed forms | brief §5.2; design §2; plan P2a |
| "Stop every run", also in a loop | brief §5.2; decisions (kills the runner) |
| "Reset…", "Reset everything" / "Keep it" | brief §5.2 |
| Several runs, contexts with states; "Failed at line 28" | brief §5.2, §5.3. Design §2 speaks of "the run" only |
| The lit line where a context waits | brief §5.3; design §7 |
| "Build 3, up to date", "Build 3, behind your code"; using build 3 while the code is broken | brief §5.1; design §2 |
| "No errors" / "1 error", underlined text | brief §5.1; plan P2c |
| "Answer", "Fail as expected", "Crash", "Leave it waiting" | brief §5.4; design §2 |
| List of calls: arguments, result, context, who answered | brief §5.4; design §4.1. The panel itself is not among design §2's three |
| Time, "Next …", "Skip to it", "+1 day"; timers in order | brief §5.5; plan P1 |
| "Held while you answer", "Time is held here" | brief §5.5 only; design and plan do not mention it |
| "Every await", "Every save" as step sizes | design §2; plan P4 (but U1) |
| "Next line", "Step back", values per line, "This already ran" | brief §5.6; decisions; plan P4 (but U3) |
| Variables by name; "no longer needed, not saved" | brief §5.6; plan P4 |
| Links to lines; "Opened … in your editor" | brief §3; design §3, `openSource` |
| Trust lines | brief §5.7 (but NC16, U10) |
| "Lost the connection…", "Trying again" | brief §5.7; not in plan P2b |
| Database: tables, columns, rows, statements, schema, scratch | brief §7.1; plan P3 |
| "This panel stopped working" in its own area | brief §6 |
| Light and dark | brief §9 |
| Web requests, App, Inbox, Side by side, Screens, What's declared | brief §7.2 to §7.5, "later"; no phase |

### Not covered

| Id | Control or copy | Capability implied |
| --- | --- | --- |
| NC1 | Play: "move from one moment to the next", F8 | Time advancing by itself, a jump every 1.5 s, until something needs the person. The documents have only skip and move by an amount |
| NC2 | Most panels filter to the selected context; "2 more lines in other contexts", "Show the whole run"; context links in rows | A plug-in's panel reads and changes the page's selection. Design §2 gives the selection to the frame; `session` in §4.2 has no member for it |
| NC3 | Tab counts, amber counts, "•", "Error" | A panel reports a number, overall and per context, to the frame |
| NC4 | "From db. A scratch database…", "From acme/payments 0.3.1", groups "Libraries" and "Platform" | A plug-in declares title, source library, version, summary and group. The contract has `id`, `connect`, `page` |
| NC5 | "askManager → Inbox", "Go to To answer" | The base knows which panel ends each wait, and can open it |
| NC6 | "Who answers notify?": "Stand-in: Mail" / "I will", "Applies from the next call." | The person takes a call over from a host module while it runs. In design §4.1 only the module itself can `hold` |
| NC7 | "Rule: always “sent”" | A rule for a call no module implements. Design §2 allows "a form or a rule", but no phase builds rules and the UI has no way to write one here |
| NC8 | Call stack, with "Table.insert, library db" | The stack at a wait and at each replayed line, library frames included. The documents give a line and a function name |
| NC9 | "spawned by requestLeave, sara", nesting everywhere | Parent of each context in the protocol. (Spec §17.1 names an instance `<parent>/<n>`, so it can be derived) |
| NC10 | "requestLeave, sara"; Words: "named after its function and first input" | A naming rule for contexts. Here "sara" is the first **field** of the first input |
| NC11 | Save reasons: "Sent a reminder, awaiting again", "The app is running" | A sentence about what the program did. Only "reached an await" and "returned" can be known |
| NC12 | Logs panel: levels, counts, "Filter", context per line | No document mentions the program's log |
| NC13 | "written by" on each row, tinted rows of the selected context | Which context wrote a row. The brief ties statements to contexts, not rows |
| NC14 | "Filled by the stand-in when the build started." | Seed data in the scratch database |
| NC15 | "Running for 6 seconds", "it may be an endless loop" | The session measures real time spent without an await |
| NC16 | "A reload keeps your code, not your runs." | The website stores the edited code in the browser |
| NC17 | "Undo that edit" | One action back to the last text that compiled |
| NC18 | "Reload this panel", "Copy the error" | Remounting a failed panel; clipboard |
| NC19 | Source section, local | The session sends source text to the page. Brief §3 says only that the person's editor opens |
| NC20 | "Ctrl Enter", "F8", "F10", "Shift F10", "Shift F5" | A keyboard map ("Proposed"). The brief says only that keyboard use matters |
| NC21 | Mail and Payments panels | Two stand-ins the brief does not list |

### Contradicts

| Id | Control or copy | Against |
| --- | --- | --- |
| CT1 | Blocks: "A panel is a list of these blocks. Plug-in authors pass data; the frame draws it." | Design §4.2 and decisions: a panel is a React component that returns its own tree from shared components |
| CT2 | "Switch to build 4" / "Stay on build 3 for now" | Design §2: a reset on every rebuild. Here the new build waits for a click and the old one goes on. It also conflicts with the design's own local copy, "This page follows every save in your editor." After "Stay", no control switches later |
| CT3 | `extern fn askManager(…) -> Queue<Decision>` and `extern fn notify(…) -> Result<string>` left open and answered by hand | Decisions: a synchronous call nobody implements refuses the start. Both are declared without `async`; the central example would not start on the website |
| CT4 | `main` as a context with a save, replay and "finished"; `init` with "The app is running" | Review finding 3: `main` is live code and never commits. Spec §17.1: live code is no context, and cannot `spawn` |
| CT5 | After "Stop every run": rows, mail and clock stay, and the next start goes on over them | Design §3 (the host half runs where the program runs) with the decision that stop kills the runner: a plug-in's state dies with it |
| CT6 | Statements and calls without their line; Blocks: "A plug-in does not know the line." | Brief §5.4 and §7.1 ask for the line. Design §4.1 records it for every call and §4.2 gives it to the panel |
| CT7 | Ctrl K: "Go to a panel, context, table or person by name" | Design §4.2: panels are a plug-in's only page contribution; §8: the base knows no tables or people |
| CT8 | Calls lists "people.get", "leaves.insert" | Design §4: the database's external call is the driver's `perform(sql, parameters)`, so Calls would list SQL |

### Unclear

| Id | Control or copy | Question |
| --- | --- | --- |
| U1 | "Every await" and "Every save" | How they differ. The artboards behave the same for both; Words says an await **is** the save point; the pill says "Paused at an await" for both |
| U2 | "Paused at an await": "The answer arrived." / "The timer went off." | The pause is drawn after the wait ends and before the code goes on. Plan P4 pauses at a commit, before the wait. One context pauses while others go on, and Play stops for all |
| U3 | Step back through every save of every context | Whether a trace is kept for all that ran, or for the last stretch only. Memory, and long loops |
| U4 | Replay, Variables and Saves on stopped, finished or failed contexts | Whether the session keeps them once the runner is gone. A finished context is drawn with all its variables |
| U5 | Forward with several paused contexts | It steps all under the selection at once, or every one anywhere if none is there |
| U6 | "Stand-in: Database" against "Real service" | Nothing in the contract says whether a host module is a stand-in; design §8 knows module, rule, person |
| U7 | "You, as Omid" on `askManager` | How a plug-in tells the base who answered. In design §6 the inbox answers with `app.call`, so the answer is not that call's result |
| U8 | Clock starts at "Mon 2 Mar, 09:00"; Reset returns to it | What the first time is: fixed, or the real time. The year is never shown |
| U9 | Timeline of days | How milliseconds, or months, are shown: one linear axis, no zoom, saves at one moment on top of each other |
| U10 | Local: "Calls a library stands in for stay here, others use your project's real connections." | Calls nobody implements are held, a third case the line leaves out |
| U11 | "Run app" running `init` | Which function is run: design §2 says `main`. Also whether `ista dev` runs it by itself (design §7: "watch, rebuild, run") |
| U12 | "Lost the connection…" "Trying again" | Whether the same session comes back, or `ista` restarted and everything is gone. Timeline marks stay clickable, against "Nothing can be … moved" |
| U13 | "Queue, empty", "Timer, Wed 4 Mar, 09:00", `App, "Leave"` | Who turns the runtime's and libraries' own values into words |
| U14 | Start forms prefilled ("lena", "2026-03-23", "2") | Where first values come from |
| U15 | StateBroken lights line 27 of the edited text for a context on build 3 | How a stale build's lines map to changed text |

Not drawn at all: sharing, saving or exporting a session, going back and answering differently, editing rows, adding people, breakpoints on a line, settings,
panel resizing or pinning, stopping one run, retrying a failed context. Search exists only as the Logs filter and Ctrl K.

## 6. Required, not shown

| Id | Required | In the design |
| --- | --- | --- |
| M1 | From which line each call came (brief §5.4), and each statement (§7.1) | Context only |
| M2 | One action from a row, call or task to its line (brief §6) | Two: select the context, then its line, which is where it is now, not where the call was made |
| M3 | Who the page acts as, "always visible" (brief §7.2) | Only inside App, Inbox, Side by side, Screens, What's declared. Not in the header |
| M4 | Every error leading to its line (brief §5.1) | One error in a strip. On the website it names line 34 without a link. No list for several |
| M5 | Completion and explanations on hover (brief §5.1) | Not drawn; the code pane is static text |
| M6 | A first build that fails, with no last good one | Not drawn |
| M7 | Broken code in local mode | The copy exists ("Open in your editor"); no artboard |
| M8 | "Writes **or picks** a small program" (brief §2) | One example, no picker; one file, no file list |
| M9 | Move forward "by an amount" (brief §5.5) | Three fixed amounts, no free amount or date |
| M10 | Rows "paged, with a total" (brief §7.1) | The total only; no way to the next page |
| M11 | Statement failures; long text (brief §7.1) | Not drawn. Large numbers and decimals are, in Blocks |
| M12 | "No tables declared" (brief §7.1) | Not drawn; only a table without rows |
| M13 | Until when a context waits, and since when (brief §5.3) | Until: yes. Since: only on the call in To answer |
| M14 | Whether anything survives a reload (brief §5.7) | Website only; the local line does not say |
| M15 | What one step is, always (brief §5.6) | In the button's tooltip and, when paused, the message; not visible otherwise |
| M16 | "Real service" (brief §5.4) | Only as a badge in Blocks; no artboard shows a real call |
| M17 | What happens when a synchronous call has no implementation (decisions) | No refused-start state |
| M18 | Forms for lists, maps, enums, nested structs, absent optionals (brief §5.2, §5.4) | Text and `bool` only |
| M19 | A plug-in with no panel to show, or whose host half fails (design §4) | Only a panel failing to draw |
| M20 | Many tracks, contexts and runs (brief §6 asks for scale in panels) | At most four contexts of one run; the timeline shows about five tracks |

Shown as required: trust line, who answered, stale build, variables by name, "no longer needed", why a panel is empty, which database, library of origin,
and held against waiting (amber "Paused…" against ice "Awaiting").

## 7. Vocabulary

| Brief | Designer | Brief | Designer |
| --- | --- | --- | --- |
| Run | Run | Start | "Start requestLeave", panel Start |
| Context | Context | Commit | Save |
| Wait | Await, awaiting | Build | "Build 3, up to date" |
| External call | Call | Panel | Panel |
| Held call | To answer; badge "Nobody yet" | Plug-in | not shown; "From db" |

**Two words for one thing**

- "Run main" (header) and "Start main" (Start panel). Words settles on "Run main".
- Awaiting: also "Leave it waiting", "Waiting for a reply", "not waiting for a time".
- A held call: "To answer", "open calls", "open question", "Nobody yet"; "Open" for a task.
- "Paused at an await" (pill), "paused" (tree), "Paused by you" (Blocks).
- The next time: "moment", "due", "timer", "Next".
- "Stopped" (context), "ended" (run), "Withdrawn" (its calls).
- "What's declared" (panel), "manifest" (canvas heading). "Replaying one execution" (artboard title), "stretch"/save elsewhere.

**One word for two things**

- Pause: stop time moving by itself (Play's other face), and hold a context ("Pause at").
- Step: a line in a replay, or on to the next await; the same button also skips time.
- Run: the noun, and the verb of "Run main".
- Save: the program's save point, "every save in your editor", and a button in Lena's screen.
- Library: what the program imports, what stands in for a call, and a group of panels that leaves out Platform's.
- App: the program ("Run app"), and a panel.
- "Withdrawn" sits in the who-answered badge, though nobody answered.

## 8. Component set

| Block | Variants | For |
| --- | --- | --- |
| `badges` | who answered: you (filled amber), rule (amber outline), stand-in (dashed), real (green), nobody yet (amber tint); state: running/awaiting, paused, finished, failed, stopped | who answered, states |
| `form` | plain, amber; modes; text and choice fields; field error | forms from a type |
| `table` | column types, right-aligned numbers, link cells, tinted row, foot | rows |
| `list` | number, badge, sub-line, code, actions, links; tinted | calls, statements, tasks |
| `kv` | value, "gone" | details |
| `acc` | open, closed; signature | functions |
| `logs` | info, warn, error; level switch; filter | log lines |
| `clock` | marks, grey marks | time ribbon |
| `empty`, `error` | with actions | why empty; a failed panel |
| `diagram` | boxes, straight lines, fixed positions | schema |
| `tabs`, `head`, `text`, `actions` | | structure |
| `code` | awaiting, paused, error, replay, passed, dimmed; values beside a line | source |
| `nav`, `screens` | people, light, dark, width | the app's pages and screens |

Blocks' own page shows the first ten rows; `tabs`, `head`, `actions`, `code`, `nav`, `screens` are defined but not presented. Frame parts outside the set: buttons
(plain, primary ice, amber, red outline, ghost), pill, strip, timeline, people row, debugger rows.

**Fonts:** Geist and Geist Mono, from Google Fonts. **Base:** 14 px.
**Tokens** (`oklch`, on `.ista`): surfaces `bg pane code card raise hover`; lines `line line2 line3`; text `ink text mute on`; colours `ice amber ok err fn`, each of the first
four with a tint `-t`, and `-l` lines for ice, amber, err.
**Themes:** dark is the default ("the ones the site already uses"), light by `data-theme="light"` ("derived from the same hues"). No system preference.
**Meaning:** "Ice marks the program: its saves and timers. Amber marks the outside world: whatever you answer, or whoever you act as." Paused also uses amber. App screens have a look of their own.

## 9. Notes to engineers

The design holds no question to engineers. Statements that work as assumptions:

- Words, keys: "Proposed. The artboards do not respond to these yet; Tab, Enter and Space work."
- Blocks: "Plug-in authors pass data; the frame draws it." (CT1)
- Blocks: "A plug-in does not know the line." (CT6)
- Blocks: numbers "are never rounded".
- Words: "The language guide already calls await the save point."
- Web requests: "Sample content for this later panel."
- Canvas headings put Logs and Calls under "Built in", beside the three of design §2.
- `ista.css`: "a screen of the app: the platform's look, deliberately not ours".

Two facts about the sample code: it is not Ista as the spec has it (`async fn main()`, `import … from 'time'`, `string`, `spawn` in `main`), and the local mode's `app.ista` differs from
the website's program.
