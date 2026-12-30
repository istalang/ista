---
description: what each phase of the playground task was built to, first version and Rounds 1 to 3, all merged — read for the criteria a merged phase was held to; what is still to do is plan.md
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, plan]
---

# Playground: the phases as built

What is built: `design.md`. The UI: the designer's final canvas
(`research/ui-design-review-4.md`); where it and the design disagree, `design.md` §10 and
`designer-feedback-3.md` are followed. Why, and what was set aside: `options.md`, `ideas.md`, `research/`.
Reviews of this plan: `research/plan-review-r1.md`, `research/plan-review-r2.md`.

## Process

- **Spikes first (P0, done: `reports/p0.md`), then eleven phases** on `contracts.md`. The design is unbuilt and crosses the compiler, the
  runtime, the CLI, a new UI workspace and an example.
- P0 was five independent spikes, documents only merged; their patches are kept in
  `research/spike-patches/` as evidence, redone properly by the phase that owns each.
- `contracts.md` holds everything two phases share, each with its owner. A phase that needs a
  contract changed asks the lead, who decides and tells the others; consumers stub against it
  and never wait.
- Owners of every shared surface are in `contracts.md` §1 and §5 only; later phases add their
  own lines to a shared file.
- P1b stays one fork: the paced run, the events and the lines share `runtime/host`; the two
  constant changes are a few lines beside them.
- Every phase after P0 is a fork with a cold review and QA. P1a, P1b, P1d, P1e and P4a run in parallel;
  then P1c; then P2a, P2b, P2c and P4b in parallel, in worktrees of their own.
- **Each of P2a–P2c is done on its own surface** and skips end-to-end: none runs whole until all
  three are merged. End-to-end is the lead's (below).
- **Why no thin slice first:** from P1c on the whole base runs under test with no page, through
  the in-process page side; the page holds no state of the run, so what follows adds transports
  and a projection, each tested on its own surface. P0's spikes 1 and 2 are the walking
  skeleton that fixes `contracts.md`.
- P2a stays one phase: the panels are the kit's first users, and a kit cut from them would be
  shaped on a guess.
- Browser tests use Playwright and live in the nightly tier, as do tests that start `ista dev`.
- A merge review of the whole branch closes the task. `docs/arch/architecture.md` and
  `docs/reuse/` are updated in the phase that adds what they describe.
- Kept small on purpose (`design.md` §9): one step size, one run at a time, no rules, no palette,
  no annotations on functions.

### End-to-end, run by the lead

After the last of P2a–P2c is merged, nightly tests on a fixture project with one fixture
plug-in:

- `ista dev`: `main` started from the page; a held call answered in "to answer"; a file edited
  and the new build taken; the page reconnecting after a restart and starting over.
- The web shell: a program edited, run, a held call answered, an endless loop stopped without
  the page freezing; another example picked and its panels shown.

After P4b: the debugger steps through a real record in both shells. After P3: its own done-when.

## P0 · Spikes of the unproven seams

Research already ran the compiler, language service and a run in a browser, a held clock,
external calls answered by hand, and reading a snapshot. These are what it did not:

1. **The runner boundary and pacing:** a session driving a runner in a web worker and in a
   worker thread; a host module's `playground` export and `connect` across it; pacing as a
   `Driving` on the runtime's one loop, holding an answer and a timer; an event on each commit;
   a kill in the middle of an endless loop.
2. **The local server and panels:** events down and commands up on one local HTTP server; a
   React and Tailwind panel bundled by rolldown and served, sharing the page's React; a page
   reconnecting after the server was lost or restarted; what rolldown and Tailwind add to an
   install of `ista`.
3. **Monaco on the language server:** the server in a worker, off Node built-ins, with
   diagnostics, completion and hover.
4. **SQLite as WebAssembly** behind the ORM's driver seam: the ORM's own driver tests against it.
5. **The statement record** and its cost in size and speed: a build that records each statement
   with the values it changed, for `main` and for a saved context; calls and returns, library
   code as frames without statements; a value that is a context, call or timer kept as a
   reference; the waits of `main`.

**Done when** `reports/p0.md` says, per seam, "held as designed" or what must change, each with
what was run; and where a spike failed, what was tried.

## P1a · One program entry, hosts below the CLI

Structure only; no behaviour changes. One commit per move.

- One entry that makes a program from texts. Moved onto it: `project/project.ts`,
  `project/packages/manifests.ts`, `documentation/index.ts`, `documentation/checking.ts`,
  `scripts/profile/inputs.ts`, each on `buildProgram` today. The language service's workspace
  is the one owner of open texts and their checked program; a build is made from it.
- **A program with its host modules,** which is `ista run`'s today (`cli/commands/run.ts`,
  `cli/hosts/program-hosts.ts`), moved below `cli`: addresses in; externs, playgrounds and
  problems out, as data; `ista run` on it.
- Package exports for the compiler, the language service and the interface's type; the
  `playground` layer declared.

**Done when** the existing suites pass unchanged; none of the listed files assembles a program
itself; `ista run` composes its hosts through the moved unit, with no second composition left;
a test builds a program from the language service's workspace, byte for byte `ista build`'s;
and `architecture.md` names the hosts composition's home.

## P1b · Runtime and compiler seams

- **A paced run:** all the starts of a run in one world; `Driving.admit` for each answer and
  timer; a context's due timers read and fired by instant.
- The authored mark (`contracts.md` §5). The function name and the person's nearest line on
  host calls, logs and waits, from what holds
  them already (`standing.ts`, the traces); **the job link**, so a call a library delegates
  names the context and line that delegated it.
- Events, as extensions of `HostReports`, whose `frozen` is already a context's panic: every
  commit of a context, told apart from bookkeeping, with the context's parent; every wait of a
  context or of live code.
- A constant holding `Json` exportable; an interface build of every exportable public constant.

**Done when** tests: admit two held answers and a timer in a chosen order and see the program
take them so; start two functions in one run without a context running twice; read the person's
line and function of a host call, of a log made inside a library and of a call a library
delegates; receive one event per commit with its wait, one per wait of `main`, one for a context
that panics; and build the ORM shop's interface with its `schema` constant
and no constant named.

## P1c · Session core

- Both protocols of `contracts.md` as types, the answers of `steps` and `variables` with
  fixtures included; the session; the runner and its worker-thread host; the page side: the
  `Transport` type, the one projection, the in-process transport.
- One fixture plug-in with a panel, in the testing entry.
- The runner is P1a's program-with-hosts plus the `playground` export: `connect`, `publish`,
  `commands`, `hold`, `describe`, `needsPerson`, `app.start`, `app.call`, `manifest`; several
  panels of one plug-in; spec §17.3. A clean start is a new runner, which loads the modules anew.
- Held calls and the one path for answers (`settle`), each answer checked against the call's
  type; refusal of an unanswerable synchronous call; the record of every call with its line and
  answerer; logs; contexts with their parents; contexts served after `main` returns.
- The clock and pacing of `design.md` §2.3, on P1b's paced run and a `Clock` beside
  `ManualClock`: held answers and timers, the order of steps, the next step published,
  moving time by hand.
- The run of `design.md` §2.2: how it ends, a clean start, a second start, busy by ping.
- Builds, numbered: last good kept, a new one offered or taken; stop by killing the runner.
- The kit's testing entry: a recording `base` and `session`.

**Done when** tests with no page: hold and answer a call; refuse a start for a synchronous call
nobody implements, naming it; step one answer or timer at a time and play until a call is held;
move the clock past two timers and see them fire in order, or held when paused; answer a held
call with its expected failure and with a crash, the crash ending the run; have a wrong-shaped
answer refused; see a context finish after `main` returned; start clean after a
crash, after a stop and after a run that ended by itself; try again after a `connect` that threw;
kill an endless loop, reported busy first, and start again clean; switch builds; see a stand-in's
published state and send it a command; and run a host module with `connect` never called, as
under `ista run`.

## P1d · The UI workspace

Structure only; needs nothing but P0.

- The `playground/` workspace scaffolded empty (package, tsconfig, bundler, component and
  browser test setup) and wired into the root's `typecheck`, `lint`, `cohesion`, `knip`,
  `verify` and test tiers, with its import rule: the package's exports only.
- The browser shims an example and the site each configure today (`examples/vite.config.ts`
  `browserConfig`): one fragment exported, used by both; removing the need is a change to
  `src/definition` and not this task's.
- The build order of `contracts.md` §1.
- The page build's outputs placed empty, at the paths and in the formats of `contracts.md` §6.

**Done when** `verify` covers the empty workspace, a placeholder component test and a
placeholder nightly browser test run in their tiers, one shim fragment remains, and
`architecture.md` names the workspace.

## P1e · The language server off Node

Structure only; needs nothing but P0.

- The server on a wider files seam (`contracts.md` §5): `serveLanguage`, `servedProjects`,
  `memoryFiles`; `releaseModule` split from `builtModule`.
- A file's address keeps today's spelling: the server normalizes what `vscode-uri` writes for
  `@`, so no test changes.

**Done when** the existing suites pass unchanged, and a test runs the server over in-memory
files with no Node built-in imported.

## P2a · Page kit and built-in panels

- In the UI workspace, from the designer's canvas: `usePlayground` over P1c's projection; the
  frame of `contracts.md` §6 in both modes and at its widths, the read-only source viewer,
  the component set, the forms for every kind of value and the three ways to answer a held
  call, the selection of a context with what it started.
- Maintained libraries weighed first, each choice recorded with its reason: one for the
  components (tabs, splitters, dialogs, long lists; the examples use `react-aria-components`),
  one for forms over JSON Schema (whole numbers beyond a JavaScript number travel as text).
- The built-in panels: debugger (timeline, replay, variables, call stack, on the protocol's
  stubs until P4b), to answer, start, clock, calls, logs; the states of the canvas, as corrected
  by `design.md` §10.

**Done when** component tests drive the frame and each built-in panel through the testing
`session` in each state the canvas draws, a tab shows its panel's count without the panel
mounted, and a form round-trips every kind of value the interface can describe.

## P2b · `ista dev`

- Watch, rebuild, the session in the process, on P1c's worker-thread runner; the HTTP transport.
- The local server on this machine: the token in the address, kept per project in a file only
  the user reads; a foreign origin or host refused; a session id; a hidden tab's stream closed.
- Watches the panels' files too: a changed one is bundled again and that panel loaded again,
  whole, with no hot-module machinery (its data is the session's).
- Serves the built page and the source as highlighted spans; bundles the listed host modules'
  panels with rolldown and builds the one stylesheet; rolldown and Tailwind become dependencies
  of the package.

**Done when** nightly tests, with P1c's projection over the HTTP transport and its fixture
plug-in:
start `ista dev` on a project, start its `main`, edit a file and read the new build's events;
reconnect and carry on from the last event; reach a restarted `ista dev` at the same address
with another session id; read a file's highlighted spans; are refused without the token or from a foreign origin; fetch the
fixture's panel bundled and styled; edit the panel's file and see that panel alone bundled again
and loaded again.

## P2c · Web shell

- First, the language server accepts ranged edits, which Monaco sends whatever is asked.
- In the UI workspace: the session in one worker, the runner in a second, its web-worker host;
  the worker transport.
- Plain Monaco with its own language-server client, on the server in the worker, Monaco's
  worker an entry of its own; `createPlayground({ examples })`, each example
  its text, introduction and host modules; asking before edited code is replaced; the code kept
  across a reload; a playground page on the website.

**Done when** a test applies a ranged edit; and nightly browser tests, over a stub frame that
lists events and sends commands, with P1c's fixture plug-in:
edit a program and see a diagnostic and a completion; run it and see its events; stop an endless
loop without the page freezing; and pick another example, whose host modules replace the first's.

## P3 · Database plug-in in the ORM example

- In `examples/orm`'s library: the playground part over the existing driver seam, the library
  depending on no particular database.
- Two thin host files sharing it: the existing `library/host/sqlite` (Node's own) over a scratch
  file for `ista dev`; a WebAssembly SQLite driver for the web, passing the same
  `driver.test-kit.ts`.
- A playground program of the shop, its `main` migrating first, beside the real one and with
  these hosts; it never reads `environment.ts`.
- Tables from the schema constant and the ORM's catalogs; statements from the recorded calls,
  with no new driver member.
- The panel: tables, rows by page with a total, the statements run with their context, line,
  parameters, duration and failure, the schema as a diagram; its empty states; after the run
  ended, what it last published, with no paging.

**Done when** the shop's playground program runs in both shells with its tables, statements and schema shown
and starts clean at every clean start, `main` started from the page in `ista dev`; and the
plug-in is tested on the three surfaces of `design.md` §4.3.

## P4a · A build that records

Compiler, definition and codegen only; needs nothing of the session.

- Variable names and statement starts in the Definition's debug information, written by a
  recording build only, as a structural commit of its own.
- A build option that records each statement of the person's code with the values it changed,
  and each call and return with inputs and the returned value, library code as frames only, the
  language's own calls left out; values cut at a size; references for a context, call or timer;
  a `restored` event; one name per register. Lowering marks statements, codegen adds the hooks,
  the run receives them.

**Done when** tests run a recording build of `main` and of a saved context and read, in order,
each statement with its line and the values it changed, each call and return, a library call as
one frame; a stretch that failed and ran again recorded once; a large value cut; and a build without the option is byte for byte what it was.

## P4b · The record in the session

- The record kept per stream as a ring with a folded state at both ends (`contracts.md` §4),
  sent on the protocol's `steps` and `variables` messages.

**Done when** tests step forward and back through a recorded stretch of `main` and of a saved
context; read a waiting context's variables by name and its call stack, library frames included;
see a variable holding a context show that context's later result; and see "earlier steps are
no longer kept" once the size is passed, later steps keeping their numbers.

## Round 2: the page against the canvas

Why: the human's test and `research/exploratory-qa-1.md` (14 broken, 15 wrong, 10 rough; entries
B, W, R below are its). Process: P5a is the producer of the one new contract (moments), written in
`contracts.md` §7 (written); P5b consumes it and waits for it; P5c, P5d and P5e run
beside P5a. Each phase gets a reviewer and a QA, and its QA holds each state it touches, rendered
in a browser, against its artboard, since tests of words alone let the first round through. After
the last merge: the exploratory QA again, cold, then the merge review. P6 pays the debts left.

Decided past the canvas (the human): one position in time over every context, Forward and Back
going to the next and the previous step whatever context ran it, the selection never resetting
it; the header's context combobox removed; with nothing alive, Run takes the newest build;
times are written in the person's own zone, never UTC; the library's own tables are hidden in
Tables and in Schema; a start that ended with work open is `unsettled`, never `finished`; a
save with no wait has its commit's line. The timeline's marks are awaits, answers, saves,
returns and failures with the stretches between, all kept.

### Library lines (P4a and P5b reopened)

No phase of its own: a fix goes to the phase that built what it fixes. P4a, reopened, tells a
library's lines in the record and brings its files to the page; P5b, reopened after it, does
the code, the walk, its toggle and the rows.

Why: the record tells a library's frame but none of its lines, so a wait or a save made inside a
library stands on the person's nearest line: several places show one line, and several presses
change nothing (the human, after Round 2).

- A recording build tells a library's statements as it tells the person's; the std's stay
  untold. A step, a moment's `site` and a frame's `site` are the line that really ran, each
  saying whether it is a library's (`contracts.md` §7, amended here and told to the lead).
- A library's files reach the page, read only, in both modes.
- The code always shows the line stood on, a library's file and line too, marked as a
  library's.
- Forward and Back pass over every place standing in a library; a toggle in the timeline's
  toolbar, off at first, makes them stops too. The toggle changes the walk alone, never what a
  place shows.
- A row of "Awaits, not saved" or of the saves, clicked, goes to its own place whatever the
  toggle says; a row standing in a library is marked as one.

**Done when** tests show: a library's statement in the record with its own site; a wait made in
a library with that library's site; with the toggle off, each press of Forward over the shop's
run changing the line or the moment shown, none standing in a library; with it on, the walk
stopping on the library's lines; a row of a wait made in a library opening the library's file at
its line; and a browser test walking the shop both ways.

### Stepping (P5b reopened)

Why: Forward was two buttons in one (the next line of any context in the past; one answer or
timer let through at the end, with no context selected), so nobody could say what it does. The
human approved these buttons, in this order in the timeline's toolbar:

| Button | Key | Does |
|---|---|---|
| Play / Pause | F8 | the program runs on; from a replay, back to the end first |
| Step back | ⇧F10 | the line before in this context, entering no call |
| Step over | F10 | the next line in this context, calls on the line run whole |
| Step into | F11 | the first line of the function called here; with none to enter, as over |
| Step out | ⇧F11 | back to the line that called this function |
| Next context | F9 | the next line another context runs, which is selected; it names that context |
| To the end | | the last place of the timeline, running nothing; the old Forward icon |
| Stop | | ends the program |

- **Stepping stays in the selected context;** only Next context leaves it. Every step selects the
  context it stands in.
- **The same in the past and at the end.** Where the record ends, over, into and out let answers
  and timers through in order until this context reaches its next stop, others running meanwhile,
  and stand there. A step ends, and the page says so, where
  its context waits for the person: alone, or through a context it awaits. What another context waits
  for never holds it back, and Pause ends it. Next context at
  the end lets through what is next, in order, until another context has run a line, and stands there;
  the selected one's own work runs meanwhile. With nothing else to run, it says so.
- **At the newest place the pace says Paused,** never Replay.
- **The library toggle is "Step into libraries"** and changes Step into alone: off, into passes a
  library's code and still enters the person's block a library calls. Over, out and back work in
  the frame stood in, a library's too.
- **The timeline's line is dragged by a handle:** it snaps to the lines, selects the context it is
  over and runs nothing; a press on the ruler of times goes there, the right end is the end. It
  works by keyboard as a slider does.

**Done when** tests show each button's place over a run of nested calls, a library's call with a
block of the person's, and two contexts, in the past and at the end; a step at the end stopping
at a call waiting for the person; To the end running nothing; and browser tests of the drag, the
keys, and the shop and the leave example stepped through.

### Panels at the place looked at (P5a and P5e reopened)

Why: moving back in the timeline moves the code and the stack, while every other panel still
shows the end of the run (the human). One place is looked at, and the whole page is of it.

P5a, reopened, makes what the page holds readable as of a place:

- A log, a call being asked and a call being answered each tell where they happened, exactly
  enough to order them against a line, not only a moment (many share one clock time).
- **One derivation in the page's view,** which every panel reads, a plug-in's too, instead of each
  filtering by itself: at a place, the logs told, the calls asked and how each stood, the starts
  and contexts and how each stood, the timers waiting, the clock, and a stand-in's state as it was
  published then (its past states kept, bounded). At the end it is what the session tells.
- The timeline alone keeps the whole run, whatever the place.

P5e, reopened after it, has the panels follow:

- Tabs in the order Start, Debugger, Logs, Calls, To answer, Clock, then the plug-ins';
  the Debugger is the one open at first. Counts on the tabs are of the place.
- **To answer keeps what was answered:** under what waits, each answered call with its answer, who
  gave it and when, up to the place looked at. In the past a call still open then is shown with no
  form, unless it is still open now.
- What cannot be shown as it was says so: the Database panel's rows are the database's now; its
  statements are of the place.

**Done when** tests show, over one run walked back line by line: a log gone before the line that
wrote it, a call not there before it was asked and open before it was answered, a context not
there before it began, a timer waiting then, an answer in To answer's history only after it was
given, a plug-in's panel reading the state of then; and at the end, all of it.

### The final QA's findings (`research/exploratory-qa-2.md`)

Each to the phase that made it, reopened: P5c B1, B3, W5, W11, R8; P5f B6; P4b B7; P5b B2, B8, B9,
W1, W2, W9, W10, R1 to R3, R9, after the stepping; P5a B4, B10, W3, W7, after its half of the
panels; P5e B5, W4, W6, W8, R4 to R6, R11, with its half. R7 stays: a row's time is what the
database's own clock wrote. R10 is P5d's debt, already in `debts.md`.

The same QA tests again once all are merged; P6 starts on its approval.

## P5a · Moments, states and starts

- The session tells a history of moments, one order over every stream: awaited, answered,
  returned, failed, saved, each with its run, its step and its time; a save says what it awaited
  and its outcome. A step has its place in that order.
- A context that returned is `returned` with its value, apart from one waiting to be called; an
  open call outlives a crash as never answered; a stretch that failed is a failed moment, never
  a save; only the timers something awaits are held or due.
- Start begins a host's start and calls into a context by what the interface says each is, and
  offers the program's own functions alone; with no run alive, it takes the newest build.
- The page's readers of `save` and of `finished` read the moment and the new states: nothing of
  the page is redrawn here (P5b).

**Done when** tests of the session read, for a run of several contexts, every moment in one order
with its step and time, a returned context with its value, a failed stretch as failed, a call
open at a crash as never answered; start a context function and see its context; and list for
the shop its own functions alone (B1, B7, B8, B10, B11, B13, B14).

## P5b · Time shown, timeline, debugger and code

- The timeline draws every moment and keeps it: awaits, saves, returns, failures, the stretches
  between them, the line at the position looked at, following it and the present; a ruler whose
  labels never overlap.
- One position: Forward and Back over every context, the clock at that step's time, a save or
  its mark opening the replay there; the header's combobox removed.
- The code follows the position in both shells: the line boxed, lines run and not run, changed
  values beside their lines, awaited and failed lines; a head over the code and the list of
  errors under it.

**Done when** in a browser, in both shells, stepping moves the line of the timeline and boxes the
line of code with its values; a past moment stays drawn to the end of a run; a save pressed
stands as the replay; Forward from one context's last step reaches the next step of another; and
each of DebugReplay, DebugMain, DebugPaused, DebugMany, StateCrashed, StateBroken matches its
artboard (the human's 1 to 5; B2 to B5, W3, W5, W6, R2, R7).

## P5c · Names and values as Ista writes them

- One writer of a value, of a function's name and of a context's name, for every panel: a
  `Decimal`, `none`, a runtime, a future, a timer, fields in the struct's order, a struct opened
  field by field; a context named by its function and short input.
- The call stack as the person's code: frames never lost, a library frame with its package and
  version, a step per line.
- The form of an optional field and of a struct as the canvas has them; the canvas's words.

**Done when** tests write each kind of value and name as `playground/README.md`, Page rules, and
the canvas's Words say, step a line in one press, and keep the caller's frames under a library
frame; and the answer form of `Decision` matches its artboard (B9, B12, W4, W7, W9, W10, R9, R10).

## P5d · Examples a person can follow

- The picker as ShellPicker: a menu with a description per example and its closing line; the
  question before edited code is replaced as the strip under the header.
- Leave request first, with calls nobody answers; Order and Rollout hold what a person answers.
- A run can be paused and stepped before its first start; play at a pace a person can read.
- The page's fonts loaded; the header's height; Run disabled, not absent, with no build.

**Done when** in a browser the first visit matches ShellPicker and Main; Rollout run from the page
holds at `deploy` with its form in "To answer"; a first run can be stepped from its first line;
and the page's text is in Geist (the human's 6 and 7; B6, W1, W2, W8, W14, R1 as ruled).

## P5e · Panels against their artboards

Clock, Calls, the Database plug-in and the local frame as their artboards: W11 to W13, W15, R4
to R6, R8; the library's own tables hidden in Tables as in Schema. W14 is P5d's. Of R5, the
file Source opens at and its files as a list are here; Source following the replay is P5b's.

**Done when** each of PanelClock, PanelCalls, the Db artboards and Half matches in a browser, the
shop's Calls shows the program's calls, and an edit in `ista dev` says a build is being made.

## P5f · The commit says what ran

Why: P5a's examiners named one root (`reports/p5a.md`, RISK): the runtime's commit says neither
which call ran in a context nor how it ended, so the session infers `called` and `returned`.

- The runtime tells, with a context's commit, the call that ran (its function, whoever made
  it) and how it ended (its value, or its failure); the session's moments and standings read
  that, and the inference from the record (`session/record/own-calls.ts`) is deleted.
- What a stream returned has one shape, in a standing and in a moment.
- A crash answered into a context's delegated job fails that context's stretch; a start whose
  run stops with work open is `unsettled`.
- The moment and standing shapes P5b reads stay as `contracts.md` §7 has them, but for the one
  shape of a returned value, which P5f amends there and tells the lead.

**Done when** tests of the session read `called` and `returned` with its value for a call the
program itself makes into a context, a returned value where the record dropped its step, a
failed context for a crash in its delegated job, and `unsettled` for a start stopped with work
open; `own-calls.ts` is gone; and both "P5a review" lines of `debts.md` are ticked.

## The third QA's findings (`research/exploratory-qa-3.md`)

- **P5a, reopened:** B2, B3, W2, W3, R4.
- **P5b, still open:** B1, B4, W1, W4, W5, W6, R1, R2, R3, R5, R6, and Next context as ruled above.
  A step's message ends with the next move, run or program, and moves nothing on the page.

## The quality review's findings (`research/quality-review.md`)

Structure alone, nothing a person sees changes; before the final QA, so it tests what ships. In this
order, each a reopening:

- **P4a**, toolchain: E1, E2, E3, E7, D5, D6, D8, D14, Q2-a, Q2-b, Q1-b's sentence. What a host may hear is one
  folder of types and one registration, and what is done for a listener is done only with one.
  `_delegated` and `_jobBegan` stay: a job's context names its parent by them in every build.
- **P4b**, session and protocol, after P5h and P4a merge: E5, E6, Q3-c, Q3-d, Q4-a, D1, D2, D3, D4, D9, D10, D15, D16.
- **P5e**, page and kit, beside P4b: Q4-b, D7, D11, D12, D13, and the unused `draftOf`.
- The rest are notes: left, or P6's.

## P5g · Breakpoints

The human asked: a breakpoint on a line, where the run stops.

- **Set** by a press in the margin of the code, a dot there as VS Code draws it, in the web's
  editor and in every file shown read only, a library's too; pressed again it goes. It follows its
  line as the text is edited, stays over a clean start and a reload, and one on a line that begins no
  statement moves to the next that does.
- **Listed** in the Debugger's Pause section by file and line, each a link with a switch and a way
  to remove it; one press switches all off.
- **A hit pauses the run and the page stands on that line,** its context selected, every panel of
  that place. Code between two awaits runs whole before a page can hear of it, so the run stops
  after that stretch, nothing more passing, while the page stands at the line as if stopped there.
  Said once where breakpoints are listed: calls made later in the stretch are already made.
- **Play goes on to the next hit,** in what already ran after the place first, then by running.
  A step stops at a hit on its way. To the end does not.
- The session decides a hit, not the page, so both shells and a second page agree.
- **Known limit:** a stretch that runs more lines without an await than the record keeps has lost its
  earliest, so a breakpoint there is not stopped at. Never silently: the page says it, by the
  breakpoints' list, whenever a stretch dropped lines while a breakpoint was on.

**Done when** tests show a hit in a context, in a loop (each pass), in a library's line and twice
in one stretch, Play going from each to the next; one switched off passed over; one following an
edit above it; and a browser test of each shell.

## P5h · Files, tabs and sizes

The human asked: files edited in tabs, a closable panel of them left of the code as VS Code has it,
and the panels resized by dragging.

- **Explorer:** left of the code, opened and closed by a button and by ⌘B / Ctrl+B. The project's
  files as a tree, folders folding; a section per library under it, folded at first, read only. A
  file with errors is marked. In the web: new file, new folder, rename, delete (asked first), and the
  workspace keeps them; the file of `main` can't be deleted. In local mode nothing is edited, so it
  lists and opens alone.
- **Tabs:** over the code, one per file open, closable, in italics while only looked at (a single
  press, or a line gone to) and kept once edited or pressed twice, as VS Code's preview is. Going
  to a line opens its file in the preview tab. Each keeps its scroll and undo.
- **Local mode** gets the same place for its code, in place of the Source panel, beside its panels;
  the page still never writes a file.
- **Sizes:** the explorer, the panels at the right and the timeline are dragged by their edges, with
  a least size each, by keyboard too, back to the first size on a double press, remembered by the
  browser. At phone width the present layout stays, the explorer a drawer.

**Done when** browser tests of each shell show: two files edited in tabs and built together, a new
file imported and run, a rename and a delete, a line of a library opened from the call stack in the
preview tab, each edge dragged and its size there after a reload, and 390 px without a sideways
scroll.

## P6 · Debts

Every line of `debts.md` still open after Round 2, paid, or taken to the human as a `todo.md`
item where it is larger than the task or older than it.

**Done when** `debts.md` holds no open line.
