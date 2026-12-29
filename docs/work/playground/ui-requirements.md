---
description: high-level UI requirements for the Ista playground, by the person's goal — what must be visible, doable and never misleading, which states exist, which requirements depend on which candidate ideas, and the contradictions to settle first; read before designing any page of the playground
status: active
last_updated: 2026-12-29
tags: [playground, ux, requirements]
---

# Playground: UI requirements

What the page must show and allow. It prescribes no layout, look or component. The design isn't decided: several ideas per axis are open.

**Marks.** **[core]** holds whichever ideas are chosen. **[if X]** applies only if idea X is chosen; "X or Y" means either is enough, "X + Y" that both are needed. Ids are those of `ideas.md`. Ideas the evaluations added are written *execution-B9* to *B14*, *product-M1* to *M8*, *inboxes-E6* to *E10*, *data-F5* to *F8* and *delivery-A6*, *A7*.
The list of waits (B1) and movable time (B6) are in all three product shapes the product evaluation proposes, so their basic requirements are marked core. Dropping either idea reopens them.

## Terms
| Term | In plain words |
| --- | --- |
| Program | Ista code. It can run for days, because it can stop, be saved and go on later. |
| Host | Whatever runs a program and connects it to the world. In the playground the page is the host, so the person can play the outside world. |
| Await / wait | A place where a program stops until something happens: an answer, a message, a moment in time. |
| Waypoint | A name the author gave to a wait, such as "approval". |
| Durable / live code | Durable code is saved at each await and survives a crash. Live code is ordinary code: it isn't saved and is gone when the process ends. |
| Segment / commit | A segment is the work between two awaits. A commit is the save at its end, all or nothing. |
| Instance / case | One running copy of a durable function, with its own state. A "case" is an instance seen as business: one leave request. |
| Start | A function the host may call, to begin an instance or to deliver something to a waiting one. |
| External call | A call the program makes to the outside: pay, send mail, ask a manager. Its result comes from the host. |
| Real host module | The project's own code that really performs external calls. Exists only when running locally. |
| Session | Everything on the page since the last reset: runs, answers, time, history. |
| Scenario | A saved list of what the person did (starts, answers, time moves), which can be replayed. |
| Fork | A second run that begins at an earlier moment of the first and goes differently. The first is kept. |
| View / preview | A view is a piece of app UI written in Ista. A preview is a view with sample inputs, shown alone. |
| Role, person, seat | A role is a named group ("Approvers"). A person holds roles. A seat is the page acting as one person. |
| Task / To do | A task is a question a program puts to people. A person's To do is the tasks they are asked. |
| Build | One compiled version of the code. Different instances may run on different builds. |
| Panel | An area of the page about one subject, built in or contributed by a library. |

## 1. The two audiences

### Newcomer, on the website
Arrives from a link or a docs page with nothing installed, asking "is this real, and is it for me?". Succeeds by seeing a function wait for days, answering it, killing it, seeing it go on, and changing a line.

- **R1** [if A1] Run something durable without installing, signing in or configuring.
- **R2** [if A1] Choose among a few examples; the first is about waiting for a person. One action runs it.
- **R3** [if A1] Read a landing or docs page at no extra loading cost; heavy parts load only when first needed, with progress shown.
- **R4** [if delivery-A6] Run a ready-made example at once; the wait for the compiler comes at the first edit, and is shown.
- **R5** [if A1] On a docs example that can run, run it in place, and see on request the whole program that ran, hidden setup included. Fragments and examples of errors offer no run.
- **R6** [if A1] Meet no word from the platform's vocabulary (page, service, seat, case) and no empty panel about it. The person is simply "the outside world".
- **R7** [if A1] See the startable functions of the file, the entry function first, each with its documentation.
- **R8** [if A1] Go from a demo on the landing page to the same program in the playground.
- **R9** [if H4] A landing demo that plays a recording is not presented as a live run.

### Platform app developer, locally
Has a project, an editor and an app with views, processes, roles and data. Asks "show me my app as each of its people, now, after my edit".

- **R10** [if A2] Get from an empty folder to a running app with a cast of people, and move one request through it, within minutes.
- **R11** [if A2] See what the app declares, by kind: pages, services or processes, schedules, views, roles, tables. Each has its title, description, who it is offered to, and a way to its source.
- **R12** [if A2] Pages, services and roles listed here are exactly those the platform would list.
- **R13** [if A2] A kind of thing the page doesn't know, coming from a library, still appears with its name and fields.
- **R14** [if A2] Find out why something is missing: not marked, private, in a library, broken, or not registered yet.
- **R15** [if C5] A list learned by running the app says so, says when it was read, and says that a restart is needed to refresh it. If the app failed while starting, the failure is shown, never a blank list.
- **R16** [if C1 + C5, C2 + C5 or C3 + C5] Tell apart a thing declared in code but not registered by the running app, and the reverse.
- **R17** [if C1, C2 or C3] An entry the code computes appears like any other; opening its source goes to where it is computed, with no promise of an exact line.
- **R18** [if A2] See all cases across the app: what started each, for whom, where it waits, on which build.
- **R19** [if A2] See the connection to the local program: connected, reconnecting, restarted, died; and what was kept.
- **R20** [if A4] Go both ways between a wait on the page and its line in the developer's editor.

## 2. Writing code and errors

- **R21** [if A1] Edit the program in the page, with errors as they type, explanations on hover, and completion.
- **R22** [core] See the errors of code that doesn't compile first, each leading to its place.
- **R23** [core] While code is broken, the last good program and lists stay usable, clearly marked as not the current text. A thing whose own code is broken is marked, not removed.
- **R24** [core] Always know which program and which build is shown.
- **R25** [core] From any place that names source (a wait, a log line, a failure, a listed thing) go to that line.
- **R26** [core] Typing never resets anything. State is dropped only by a deliberate action.
- **R27** [core] After an edit, see for each waiting instance whether it went on with the new code, stayed on its old build, was restarted, or can't be carried over, and why.
- **R28** [if A2] Restart an instance on the newest build.
- **R29** [if product-M4] Learn before relying on a change which waiting cases it would strand.

## 3. Starting and stopping a run

- **R30** [core] Start a chosen function, with its inputs in a form made from their types.
- **R31** [core] In every form, fields have inputs of their kind (dates, durations, exact decimals, choices) and invalid values are explained in place. A type with no derivable form accepts raw data and says why.
- **R32** [core] See each run's state: running, paused, waiting (for what, since when, until when), finished (with its result), failed (message, trace and place), stopped, or ended by the page.
- **R33** [core] Stop a run at any time, and start it again.
- **R34** [core] An endless or oversized run ends with a message saying why and, where known, at which line. The page never freezes, and the session outlives the crash of what ran in it.
- **R35** [core] Read logs in order, each tied to the step and instance that wrote it.
- **R36** [core] Reset the session to nothing; reset is never implicit.
- **R37** [if product-M1] Kill the program as a crash would, start it again over what was saved, and see that durable code goes on and live code doesn't.
- **R38** [if execution-B10] Turn on "crash at every await" and see which external calls happened twice.
- **R39** [if product-M1 or execution-B10] Reach a demonstration of failure from the first example, so nobody leaves believing nothing ever fails.
- **R40** [if B8] Set, before a run, the values the program reads from its environment and the answers to calls that can't wait; see and change them later, and run again.
- **R41** [if execution-B9] Answer any named function by hand, with a notice that the program then isn't exactly the one that ships.
- **R42** [core] With no instances, the empty state offers the starts that can begin one.

## 4. What is waiting, and answering it

- **R43** [core] See every pending wait as one item: what is asked, with which data, by which instance, from which line (shown in the source), since when. A timer shows when it is due.
- **R44** [core] One line of source is one item, named by its waypoint or its source text. The language's internal waits don't appear among the person's own.
- **R45** [core] Answer a wait with a typed form, with raw data as a fallback.
- **R46** [core] Tell apart, and choose between, answering with a failure the program expects and making the call crash.
- **R47** [core] Leave a wait pending, let it time out, or fire a timer now.
- **R48** [if product-M2] Where a wait is answered by calling another function of the program, that function's form is offered at the wait.
- **R49** [if A2] Let the real host module answer, for one call or for all calls of a kind. Where no real host exists, the choice is absent, not shown as broken.
- **R50** [core] See for every answer who gave it: you (as whom), an automatic or preset answer, a scenario or replay, or the real host.
- **R51** [core] An automatic answer is always visible with its value, and can be changed and run again. No result is ever invented silently.
- **R52** [core] A wait the program withdrew (deadline passed, cancelled, another branch won) is shown as withdrawn with the reason, not as vanished.
- **R53** [core] See what the program sent out that returns nothing (notices, mail, reminders), including what a time jump caused.
- **R54** [core] States: nothing waiting because all finished; nothing waiting because it is running; waiting only for time; waiting for the person.

## 5. Time

- **R55** [core] The session's current time and the next moment something will wake are always visible, and it is clear this isn't real time when it isn't.
- **R56** [core] Skip to the next wake, or move forward by an amount. Moving past several timers fires them in order.
- **R57** [core] See, and change, whether time is held, moves by itself when nothing else can happen, or runs for real.
- **R58** [core] Time never passes a deadline while the person is filling the form for that wait.
- **R59** [core] Every move of time is an entry in the session's record, with what it caused.
- **R60** [core] There is one time per session, the same for every instance, seat and panel.

## 6. History, rewind and fork

- **R61** [if B2] See every saved step of each instance in order, with what caused it; time moves are among them.
- **R62** [if B2] Select a step and see the state then: variables by name, queued messages, timers, started instances. Compare two steps.
- **R63** [if B2] A variable the program no longer needs reads "no longer held", so it doesn't look like a bug.
- **R64** [if B2] Continue differently from any step ("answer this differently"), keep both runs, and switch between them.
- **R65** [if B2] Always know whether the page shows the present or a past step, and which run.
- **R66** [if B2] Before forking, see what a fork doesn't undo: real external effects, and database rows if they don't travel with it.
- **R67** [if B2 or B7] A fork or replay never calls a real system by default: it uses recorded answers or asks. Replayed calls are marked.
- **R68** [if B2] For a program with no durable code, no empty timeline: the page says live code isn't saved, and why.

## 7. Stepping

- **R69** [if B3] Advance one step at a time, stopping at awaits already satisfied too; run on until the next real wait.
- **R70** [if B3] A paused run looks different from a waiting one: one is held by the person, the other by the program.
- **R71** [if execution-B12] Run until a named waypoint.
- **R72** [if B4] Step line by line, forward and back, through a recorded segment, with each variable's value at that line. The language's internals are hidden by default.
- **R73** [if B4] It is clear that this replays something that already happened. A variable that can't be shown has an explanation.
- **R74** [if B5] Pause a live run at a line, and see that it is really held there.
- **R75** [core] Whatever the step size, the page says what one step is.

## 8. Views and previews

- **R76** [if D1] See all previews grouped by view, each with its name and source; open one alone.
- **R77** [if D1] See it at a chosen width, in light and dark, with any dialog it opens drawn over it as in the app.
- **R78** [if D1] See and edit its inputs; a change redraws it without losing what was typed in the view. Reset it to its first state.
- **R79** [if D1] Read in order what the view did: responded (with what), called or asked for (with what), dismissed, notified. Entries can be copied.
- **R80** [if D1] For each thing a view asks for: answer by hand, fail it, leave it loading, or pass it to the running app. The choice is remembered per preview.
- **R81** [if D1] A view that has responded is visibly finished, with its response, and can be started again.
- **R82** [if D1] After an edit the preview restarts with the same inputs; if the code is broken, the last good drawing stays, marked stale, with the error.
- **R83** [if D1] A view alone doesn't pass for the app: hand-given answers are marked, and the page says the real process might refuse a call that works here.
- **R84** [if D1] A view with no preview offers a form of its inputs, or says "no preview"; one that needs data says which data is missing.
- **R85** [if D4] An unknown UI element shows as a named placeholder, never a blank page.
- **R86** [if D3] For any view on screen, know which process shows it, and to whom.

## 9. Acting as a person: roles and tasks

- **R87** [if D3 or E4] See who the people are and which roles each holds. A cast exists from the first minute, with one person per role and one with none.
- **R88** [if D3 or E4] Always see who the page is acting as; switching takes one action and keeps the others' state.
- **R89** [if D3] Hold two or more people at once, each with their own pages, To do and followed items as they would really get them.
- **R90** [if D3] Know when a seat's content may be out of date, and refresh it.
- **R91** [if D3 or E4] Switching person changes the identity the app itself sees, not only what the page displays.
- **R92** [if D3 or E4] Add a person, give or take a role, and see the effect.
- **R93** [if D3 or E4] Start what a person may start, as that person, to produce tasks.
- **R94** [if E1, E2 or inboxes-E7] See each role with its title and the tasks waiting for it, tasks addressed to one person, and all tasks whoever they are for.
- **R95** [if E1, E2 or inboxes-E7] For each task: title, audience, what it is about, which process asked and from where, since when, due time and next reminder.
- **R96** [if E1, E2 or D3] Open a task and answer it as the current person.
- **R97** [if E4] See why a task or page is or isn't visible to this person: its audience, their roles, and the permission checks the app made with their results.
- **R98** [if product-M8] Try what a person isn't offered, and see whether the app refuses. "Not listed" is never presented as "protected".
- **R99** [if E1, E2 or D3] After an answer: who answered, when, with what, what the process did next, and that the task left everyone else's list.
- **R100** [if E1, E2 or D3] Go from a task to its process and the asking line, and from a process to its open tasks.
- **R101** [if E1, E2 or D3] Leave a task unanswered and move time to its reminder or deadline.
- **R102** [if E1, E2 or D3] An empty To do says who does hold tasks; "this role has no tasks" differs from "this app has no roles".
- **R103** [if inboxes-E10] See which kinds of task can land with each role before anything has run.

## 10. Data

- **R104** [if F1] See the app's tables with their columns: name, type, optional, key, unique, generated, default, reference. Follow a reference to its row.
- **R105** [if F1] Page through rows with a total count; sort by a column and filter by a simple condition.
- **R106** [if F1 or F3] Long text, structured values, decimals, large integers and times are exact, never silently rounded or cut.
- **R107** [if F1 or F3] Always see which database this is, and whether what is shown may be stale; it can be refreshed, and updates after a run writes.
- **R108** [if F1] If edits are allowed: add, change and delete rows, with errors in place. Each edit is marked as bypassing the app's rules and appears in the session's record. If they aren't, read-only is visible.
- **R109** [if F1] The library's own bookkeeping tables are hidden or read-only, since an edit there can break running cases.
- **R110** [if F1] What a kind of storage lacks (a schema, deletion) isn't offered for it.
- **R111** [if F3] Write a query in Ista against the app's tables with the editor's help; run it; see rows as a table and other values as values. An error never looks like an empty result.
- **R112** [if F3] Know before running whether a query can write; keep a history and save queries.
- **R113** [if F3] Know that a query runs beside the app on the same data and can't see inside a running instance.
- **R114** [if data-F5] See the statements a run sent, in order, with parameters, rows changed, duration and failure, linked to the process and step; from a row, see what wrote it when known.
- **R115** [if F1, F2 or F3] Reset the data and load seed data. An empty table says how to fill it.
- **R116** [if B2 + F1, B2 + F2 or B2 + F3] Know whether a rewind or fork takes the data with it.
- **R117** [if data-F8] See whether the database matches the code's schema, what differs, and what to do.
- **R118** [if F1, F2 or F3] An app with no database gets a plain statement of that, and nothing else about data.

## 11. Panels from libraries

- **R119** [if G1 or G2] Find the panels that the app or its libraries contribute, apart from the app's own pages, each naming the package it comes from.
- **R120** [if G1 or G2] A failing panel shows its error in its own area; the rest keeps working.
- **R121** [if G1 tier 3 or 4] A panel that runs third-party page code is marked as such, and never loads from a shared link without asking.
- **R122** [if D4 or G4] What a panel shows can be read and copied as text.
- **R123** [if G4] Copy the command that does what an action on the page just did, so a script or a coding agent can repeat it.
- **R124** [if G4] Actions taken by a script or agent in the same session appear like the person's own, marked with who did them.

## 12. Sharing and scenarios

- **R125** [if A1] Share the program by link.
- **R126** [if B7] Name, save, reopen and share a session with its answers, the people who gave them, and its time moves.
- **R127** [if A1 or B7] Opening a shared link shows the code first and runs only on the person's action.
- **R128** [if B7] Replay a scenario at a chosen speed. Repeating it gives the same run.
- **R129** [if B7] When a scenario no longer fits edited code, the replay stops and names the step that didn't match; it never goes on silently.
- **R130** [if B7] Turn a scenario into a test: choose which observations it checks, get its text, or learn which line prevents it.
- **R131** [if execution-B14] Open an existing test and watch it run with the page's controls.
- **R132** [if product-M6] Export and import the session's whole state, and seed a new one.

## 13. Trust and safety cues

- **R133** [core] Say in plain words where the program runs and what follows: "in this tab, nothing is sent" or "on this computer, with your project's real connections".
- **R134** [core] Know whether the session survives a reload or restart, before losing it.
- **R135** [if A2] An action that reaches a real system never looks like one that answers from a mock, before or after it is taken.
- **R136** [if A2] Set the session so that nothing leaves the machine, and always see whether that is on.
- **R137** [core] What this setting can't do is absent or explained, never shown as broken.
- **R138** [core] Private and library things and internal waits are never mixed unmarked with the person's own.
- **R139** [core] One word for one thing across the page, and never one word for two (see "Vocabulary" below).
- **R140** [core] Every waiting period (loading, compiling, starting, reconnecting) says what is happening; every failure says what was kept.

## Open, to be decided before design

Contradictions between the evaluations, or within one:

1. **Role inbox.** Show the tasks waiting for each role and let a role filter lists (inboxes, discovery) / a role isn't an identity: today a person given the role later doesn't see earlier tasks, so a role's inbox would show what nobody really sees; act only as people (product).
2. **How a task is answered.** By a form made from the answer's type, which newcomers get for free / through the app's own view, since a form bypasses the app's UI and its checks. The inboxes evaluation suggests "either"; the product evaluation leaves it open.
3. **When time jumps by itself (newcomer).** Only when no wait is pending at all (execution) / when everything waits and nobody is typing, so a pending question may time out (product).
4. **Calls nobody answered.** The person is asked for each (delivery) / calls returning nothing are answered automatically and visibly, or answers come from the example (options in product).
5. **Database calls.** Every external call is a pending wait (execution) / database statements go to the real database by default and belong in a log, not among the waits (data).
6. **Waiting cases after an edit.** They stay on their old build, as in production, with an offer to restart (delivery) / they continue on the new code where possible (execution; product wants the edit loop to keep its state).
7. **What one step is for a newcomer.** An await is enough, lines teach the wrong lesson (product) / line by line with values is what people expect of a language playground (execution).
8. **History of live code.** Say it isn't saved and show no timeline (product) / record the person's inputs, so live code can be rewound too (execution).
9. **Private functions, library things, internal waits.** Never listed (product) / hidden by default, with a way to show them, marked (discovery; execution for internals while stepping).
10. **Where the app's list comes from.** What the running app registers, so it always agrees with the platform (product) / what the code declares, so it exists before a run, survives broken code and leads to source (discovery, which also offers a form serving both).
11. **Field and column order.** Declared order (product, discovery) / that order is lost today; key first, then by name, is the fallback (data).

Undecided, and the pages depend on it:

12. **One page or two.** One page with a mode, two frames sharing panels, or a studio plus run buttons in the docs; and which audience comes first.
13. **Editing locally.** No editor in the page, read-only source with "open in editor", a scratch buffer, or a full editor.
14. **Editing table rows.** Read-only, checked edits, or raw edits.
15. **Data and forks.** A fork copies the database, or forks are offered only for runs without outside state.
16. **What is kept.** A newcomer's work: only in a link, saved under an address, or not at all.
17. **The clock's start.** A fixed instant (repeatable), the real now frozen, or the person's choice.
18. **Startable functions in a newcomer's file.** Every public one, or only the entry function and those marked.
19. **Views without a preview.** Listed as "no preview", or absent.
20. **Vocabulary.** "Inbox" names two different things today; choose also between process, instance and case, and between start and service.
