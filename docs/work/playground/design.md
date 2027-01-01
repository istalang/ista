---
description: the final shape of the playground base — what the base owns, where each part runs, what a plug-in is, the contracts between them and the two modes — read before planning or building the base or any playground plug-in
owner: toolchain
status: active
applies_to: playground base
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, design, plug-ins, hosts]
---

# Playground base: design

The final state, not the steps. Evidence is in `research/`. The UI is the designer's canvas, last
read in `research/ui-design-review-4.md`; where it and this document disagree, §10 and
`designer-feedback-3.md` say which is followed. P0's spikes ran every seam (`reports/p0.md`, `research/spike-*.md`); what two phases share is
spelled out in `contracts.md`.

## 1. The idea in one paragraph

A playground is a mock of whatever a program runs on. A program reaches its world only through
external calls, and a host module implements them (spec §17.3). A **plug-in is a host module
that also exports a playground part**: the same interface a real backend implements, made
controllable and observable by a person. The base runs the program, loads the host modules its
manifest lists, and gives the playground part of each its panels on the page. Which playground a
project gets is decided by nothing but the host files its program lists.

## 2. What the base owns

### 2.1 Source and builds

- Diagnostics, the build interface (starts, external calls, exported constants) and the runnable
  program. Builds are numbered.
- One build is in use and nothing builds by itself after a shell's first build: a build is the
  person's `build` command, refused while a run lives. A good one is taken as it is made, on a
  clean state; one that fails leaves the last good one in use. No build is offered beside another
  (`docs/arch/playground.md`, "Builds").

### 2.2 The run

- One at a time. A run begins at the first start after a clean state and holds everything
  started since: `main` or any start, the contexts with their parent and state, where each
  waits, the program's logs.
- Contexts go on after `main` returns: the runner keeps them served for as long as the run lives.
- **A run ends** when it is stopped, when a call is answered with a crash, when `main` panics,
  or by itself when nothing is running or waiting. An ended run is ended:
  the page keeps it, read only, and the next start is clean.
- **A clean start** is a new runner (§3): stand-ins anew, the record emptied, the clock back to
  the real time. Pause or play and what the person typed are kept.
- Starting `main` while a run lives begins clean; any other start joins the run. Both modes
  offer `main` when the program has one.
- **Stop** kills the runner, so an endless loop stops too. No cooperative stop exists.
- **Busy:** the session pings the runner; one that has not answered for some seconds is reported
  with the time since, so the page can say it may be an endless loop. Silence alone says nothing.
- A context that panics is failed, with its error. `main` panics with it when it awaits that
  context or still holds its call; otherwise the run goes on.

### 2.3 Execution control

Every answer and every timer reaches the program through the base, so the base paces it, in two
states for the whole program.

- **Playing:** answers pass as they come. When nothing else can happen and nothing waits for the
  person (an open held call, or a stand-in saying so), the clock jumps to the next timer.
- **Paused:** nothing passes. An answer given meanwhile is "answered, held"; a timer that came
  due is "due, held". One step lets exactly one through: held answers first, in the order given,
  then the earliest timers, which are one context's timers of one instant together (apart, a
  `select` could decide as no real run would). The session publishes what the next step is.
- A step taken while playing pauses first.
- **A debugger's step** (P5b reopened) lets through what it takes for the context stepped to come to
  its next line, and pauses there (`docs/arch/playground.md`, Stepping).
- **Moving the clock by hand:** by an amount, to a time, or to a timer; never back. The timers
  passed fire in order, or are held when paused; a timer let through late fires at the present
  time.
- A call is open, answered and held, or done.

### 2.4 The record: replay, variables, call stack

- Code is built to record what it runs: each statement of every `.ista` file, the person's, a
  library's and the std's alike, with the values it changed, and each call and return with inputs and the returned value. A playground build
  always records; any other build is byte for byte what it is today. The call
  stack is so known at every step and wait. Whose a file is, its path says (`/std`, `/lib`, `/pkg`),
  and nothing else tells them apart: a line of a path not ticked in the timeline's filter
  (`design-next.md` § What the timeline shows) is no place to stand; of a ticked one, it is. A std function written in TypeScript has no lines, so a step goes
  over it. A library's file and the std's open read only.
- The page steps forward and back through the record, for saved and unsaved code alike, and
  reads a context's variables by name from it. Nothing ever pauses inside a line.
- A value that is a context, a call or a timer is recorded as a reference; the page shows what
  it refers to as that stood at the place looked at. Any other value is recorded up to a size and marked as cut beyond it.
- A stretch that failed and runs again from its last save is recorded once: the record drops
  what followed that save.
- Kept by the session, per context up to a size. Steps keep their numbers when earlier ones are
  dropped; the current stack and variables, and the saves, are kept whatever is dropped. All of
  it outlives the run's end, until the next start.
- Replay is the page looking at the record, not a state of the session: entering it pauses, and
  play leaves it.
- The session tells a run's history as moments in one order over every context: began, called,
  awaited, answered, saved, returned, failed, each with its step and time, all kept to the next
  start. The page has one position in that history; a step's place in it is derived from the
  moments (`contracts.md` §7).

### 2.5 What is observed

- **Saves:** each commit of a context is an event with its wait. The runtime's own bookkeeping
  commits are not shown.
- **Waits:** every wait of a context and of live code, with its kind (a call, a timer, another
  context, anything else), since when, and until when for a timer. A wait on a call belongs to
  the panel of the module that implements the call; the base derives it.
- **Calls:** §4.1. **Logs:** level, text, fields.
- **One rule for locations:** a call, a log, a wait or a save made inside a library is shown at
  the nearest line of the person's code that led to it.

### 2.6 The page frame and built-in panels

- The frame: the panels' places, grouped as built in or by the package they come from; the
  selection (one context with everything it started, or everything); going to a source line.
- Built-in panels, written on the plug-in contract of §4 so the base exercises it (the session
  every panel gets, §4.2; having no host half, they read the whole view where a plug-in's panel
  reads its stand-in's state, commands and calls): the debugger
  (timeline, replay, variables, call stack), to answer (held calls), start (call forms), clock,
  calls, logs. Their tabs stand in the order a run is read in: Start, Debugger, Logs, Calls, To
  answer, Clock, then the plug-ins'; the Debugger is the one open at first.
- **One place is looked at, and every panel is of it:** the logs written, the calls asked, the
  timers waiting and the clock as they stood there, each tab counting the same. To answer keeps
  under what waits the calls the person answered, each with its answer and when it was given, up
  to the place; a call that waited at a place gone by has no form unless it still waits now, and
  the Clock of a place gone by is read, not moved.

Platform features (inboxes, views, roles, a database) are never in the base: their plug-ins are
host modules of the platform, or of the library they belong to.

## 3. Where each part runs

| Part | In the web | Local (`ista dev`) |
| --- | --- | --- |
| Page | the browser tab | the browser tab |
| Session: builds, the record of events, pacing, the clock | a worker | the `ista dev` process |
| Compiler and language server | that worker | that process |
| Runner: the program, its host modules and their host halves | a second worker | a worker thread |
| Source | the project's files, edited in Monaco | the project's own files as the disk holds them, edited in the same editor and saved to the disk; watched |
| Programs | examples given to `createPlayground`, each with its text, introduction and host modules | the project's |

- **Page ↔ session:** one protocol of commands and numbered events, over a worker's messages or
  over the local HTTP server (events down, commands up). The page holds no state of the run: it
  is a projection of the events, so a test or an agent can drive the same session. What it keeps
  is its own: layout, theme, filters, what was typed.
- A session has an id. A page that lost the local server reconnects and carries on from its last
  event; a different id means `ista dev` was restarted, and the page starts over. The page's
  address survives a restart (§8). A hidden tab closes its stream, so many tabs do not starve
  each other.
- **Session ↔ runner:** a second, internal protocol, the same in both modes: external calls and
  their answers, timers, saves, waits, the statement record, logs, and each host half's
  messages. The runner is the only thing killed by a stop or a clean start.
- A plug-in sees neither mode: its host half runs in the runner, its panels in the page.
- The language service's workspace is the one owner of open texts and their checked program;
  the session's build is made from it.
- The editor is plain Monaco with its own language-server client, speaking to the server as
  VS Code does. There is one adapter per editor feature, the server's own.
- A panel's file edited while `ista dev` runs is bundled again and that panel loaded again, whole.
- One stylesheet serves the page and every panel: `ista dev` builds it over the panels it
  bundles. rolldown and Tailwind are dependencies of the package, so a project installs nothing
  for its panels.
- In the web, choosing another example asks first when the code was edited, then starts clean
  with that example's host modules, so the panels change with it.
- A package may hold several programs, so mocks against a real backend is two programs with
  different `hosts`. There is no playground setting in the manifest.

## 4. The plug-in contract

A host module, as today, plus one optional named export:

```ts
// database.ts, a host module of an ORM
export default {                       // unchanged: the external calls, by key, over JSON
  '/pkg/running/externs.execute': (connection, sql, parameters) => …,
};

export const playground = {
  id: 'database',
  summary: 'A scratch database, emptied at every clean start.',
  connect(base) { … },                 // host half: called once, before the program starts
  panels: [                            // page half, optional
    { id: 'database', title: 'Database', page: './database.panel.tsx' },
  ],
};
```

- A host module with a `playground` export is a **stand-in**; one without is a **real service**.
  The page says which answered every call.
- Without a playground (`ista run`, a test, production) `connect` is never called and the module
  works as today.
- A module with no external calls may still export `playground`: it only discovers and displays.
  One with no panels shows only in the calls it answers.
- Several panels of one plug-in share its one host half and its published state.
- The library and version a panel is "from" are the package of its host file; the base reads
  them, the plug-in does not state them.
- A new runner loads each host module anew, so a stand-in keeps its state in the module and
  starts clean.

### 4.1 What `connect(base)` gives the host half

| Member | Meaning |
| --- | --- |
| `publish(state)` | the stand-in's observable state, as JSON, for its panels |
| `commands(handler)` | what the person asked of it in a panel; the handler's result is the command's answer |
| `hold(call)` | leave an asynchronous call pending until the person answers it |
| `describe(call, { title, result, answeredBy })` | how one of its calls reads: a title (the SQL), a result in words ("1 row written"), who answered ("you, as Omid") |
| `needsPerson(open)` | say that something of its own waits for the person, so play holds the clock |
| `app.start`, `app.call` | start a function, or call into a running context |
| `manifest` | the build's interface |

- Every external call and its result is recorded by the base, with its context, its line, when
  it was asked and answered, and the kind of answerer (a stand-in, a real service, the person),
  whatever module implements it. `describe` only adds words.
- Only an asynchronous call can be held. A synchronous call that no module implements refuses
  every start, naming it, known as soon as the build and its hosts are loaded; an asynchronous
  one is held by the base and shown in "to answer".
- An answer is checked against the call's type before it reaches the program: a person's is
  refused in the form; a module's wrong-shaped one is a crash.
- **A held call is answered one of three ways:** with a value; with the failure its type
  expects, when it returns a `Result`; or with a crash, which ends the run, the contexts keeping
  their last save.
- A `connect` that throws refuses every start, with its error. Trying again is a new runner.

### 4.2 What a panel gets

The page and every panel are React with Tailwind. The module at `page` default-exports a
component, `function Panel({ session }) { return <…/> }`, built from the kit's components (the
designer's blocks) and anything else it needs.

| Member | Meaning |
| --- | --- |
| `session.state`, `session.send` | its host half's published state, and commands to it, each answered (a page of rows) |
| `session.manifest` | the build's interface |
| `session.run` | the run: none, playing, paused or ended, and its build |
| `session.calls` | the recorded calls of its own external calls, each with context, line, state, arguments, answer and duration |
| `session.selection` | the selected context, read and set |
| `session.starts`, `session.contexts` | the starts and the contexts by name, each with its state and waits, a context with its parent: the maps the page's view holds, which the kit's words, scope and links read |
| `session.build` | the build in use with its files, and how the texts stand against it; a source link names its file and says its line may have moved by it |
| `session.open(panel, item)` | open another panel at one of its items; a panel receives its own as `item` |
| `session.start`, `session.call` | as the host half's; after the run ended, a start begins clean and a call is refused |
| `session.openSource(location)` | go to a source line, in the page |
| `<Form schema>` | the kit's form for a value of a type |

- All but `state`, `send` and `calls` is what any panel of the page gets, the frame's own
  included (`PageSession`); those three are one stand-in's part (`PanelSession`).
- The module may also export `report(session)`, a pure function giving `{ count, elsewhere,
  attention }` for the panel's tab (`elsewhere` counts items outside the selection); the frame
  calls it, so a tab is right without its panel mounted.
- After the run ended a panel has only what was last published; `send` is refused.
- **Of the place looked at:** `state`, `calls`, `starts` and `contexts` are as they stood at the
  place the page looks at, so every panel follows it with no code of its own; `session.looksBack`
  says the page looks back. What a panel does is done now. So while it looks back a panel asks
  its host half for nothing it would show as of then: the Database panel shows the first page of
  rows as published then and asks for no other, which would be the database's of now; where what
  was published then is held no more (`session.isStateLost`: only a stand-in's last few states
  are kept), its tables and schema say so, and its statements are still those of the place.
  Rejected: the rows of now with a note beside them. They would read as the rows of then to
  anyone who missed the note, on the one panel whose point is what the data was.
- A panel that throws is replaced by its error in its own place, with a way to load it again.
- The kit names a context by the call it runs (`design-next.md`, A job's work), or the function and a number when
  started by hand.

### 4.3 Three surfaces of one stand-in

| Part | Knows | Used by |
| --- | --- | --- |
| The service itself (a database, an inbox) | nothing of Ista or the playground | all three |
| The external calls over it (the default export) | the service | a real run, a playground, a test |
| The playground part (`connect`, the panels) | the service and the base | a playground |

- A unit test of an Ista program uses the stand-in headless: the host module, `connect` never
  called.
- A unit test of the plug-in uses the kit's testing entry: a `base` and a `session` that record
  what was published and held and let the test send commands and answers, with no page or run.
- The real backend implements the same external calls and has no playground part.

## 5. Discovery

A plug-in finds what is its own in the build interface: constants of its library's types and
external calls under its keys, each with a value or signature, a JSON Schema and a source
location. A playground build exports every public constant of the program that can be exported;
a plug-in picks its own by type. What a library exports for its plug-in is that library's
design: the ORM needs its schema constant exportable, which a compiler defect refuses today.

## 6. How the cases fit

| Case | Host half | Panel |
| --- | --- | --- |
| Clock (built in) | none: time is the session's | time, due timers, moving it |
| To answer (built in) | none: the base holds the calls | each held call with its form |
| Database (this task) | a scratch SQLite: WebAssembly in the web, Node's own over a temporary file locally | tables, rows, statements, schema |
| Inbox (platform) | tasks in memory; answers delivered with `app.call` | tasks per person, "act as" |
| Web requests (later) | holds each request, or answers by a rule | requests, rules, a response form |
| Screens (platform) | none | the views found, each drawn |

## 7. What the toolchain must gain

| Change | Where |
| --- | --- |
| One entry that makes a program from texts, with the existing assemblers moved onto it | compiler entry |
| Package exports: compiler, language service, the interface's type, the playground kit | `package.json` |
| The language server off Node built-ins, taking files through the files seam | `editor/lsp/` |
| A program with its host modules, which is `ista run`'s today, below the CLI behind the files seam | from `cli/hosts/` |
| A `playground` layer: both protocols, the session core, the runner | `src/playground/` |
| `ista dev`: watch, build on command, save, the local server, bundling the panels with rolldown | `cli/commands/` |
| A host module's `playground` export read beside its default | `runtime/host/boundary/`, spec §17.3 |
| The call site and function name, as the person's nearest line, on host calls, logs and waits | `runtime/host/` |
| An event on every commit, on every wait of a context or of live code, and on a context's panic | `hosting/`, `runtime/host/` |
| A paced run: one world for all the starts of a run, and a hook that admits each answer and timer | `runtime/host/` |
| A delegated call tied to the context and line that delegated it | `runtime/host/` |
| An interface build that exports every exportable public constant | `definition/formats/`, `cli` |
| A build that records statements, calls and returns, with variable names and statement starts | `definition/`, `codegen/` |
| A constant holding `Json` exportable | compiler, constant export |

The page kit is a workspace of its own, React with Tailwind, on the package's exports only. The
site is Preact, so the playground is a page of its own there.

## 8. Rules that hold

- **One way to implement an external call:** a host module. A playground adds a face to one.
- **The base names no platform concept:** no roles, views, inboxes, tables or "app" in its
  protocols or its texts. It groups panels by package, never by "platform".
- **Nothing is answered silently.** Every result says who gave it.
- **One stop:** killing the runner.
- **Local trust is `ista run`'s:** only the listed host modules are loaded. The local server
  binds to this machine, refuses a foreign origin or host, and serves its own page under a token
  in the address. The token is made once per project and kept in a file only the user can read,
  so the open page finds a restarted `ista dev`.
- **In the web, a visitor's program runs in a worker** with only the hosts the page composed.

## 9. Not in this design

Rules and taking a call over from a stand-in; a "go to" palette; several runs at once; stepping
save by save; going back and answering differently; saved sessions and share links; annotations
on functions in the interface; opening a line in the person's own editor from the local page.
The frame leaves room for them.

## 10. Where the canvas is not followed

The canvas is final; these are built as written here (evidence in
`research/ui-design-review-4.md` §3 and §5).

- **Values are written as Ista writes them:** `Ok("sent")`, `Err("no address")`, a struct with
  its name everywhere. The canvas's `Ok{"sent"}` does not compile.
- **Locally, Start offers `main`** when the program has one; the canvas shows none.
- **A `file:line` link** goes to the file in the page's own editor, not to another program's (§9).
- **No "app" or "platform" in the base's texts:** a refused start says which stand-in failed and
  that nothing was started; its button reads "Try again" and makes a new runner. Tab groups are
  "Playground" and one per package.
- **After Stop,** a plug-in's panel is read only: tabs and paging work only over what was
  published. "To answer" counts open calls as the calls panel does.
- **Play lets due timers through** whatever calls are open; only the clock's jump waits for the
  person. A press on a held mark lets the next in order through, and says so.
- **A failed context** is drawn as `main`'s failure is.
- **A call's group in Calls** is the module that implements it, never "This program".
- **One position in time over every context** (the human, after testing): the timeline's line goes
  over the places of all of them, and selecting a context never moves it. A step stays in the
  context selected, as on the canvas, and Next context leaves it. The header's context combobox is gone: the
  debugger and the timeline both select.
- **A replay says its step, never of how many:** `Replay, step 12`, where the canvas has "step 5
  of 5": a number is not used again once its step is undone, so the last is no count.
- **With nothing alive, Run takes the newest build;** the canvas runs the old one.
- **Times are in the person's own zone.**
- **No introduction of an example in the Debugger:** its description is in the picker's menu
  alone.
- **At a phone's width** the timeline keeps its filter button, and the
  code's head names its file alone: there is no room, and a phone is for looking.
- **Files, tabs and sizes** (the human, after testing; the canvas has none): as VS Code's, in the
  page's own colours. The local page has them in place of the Source panel, so the Debugger lists no
  errors and shows no lines of its own: the code beside it does. The local panels stand side by side,
  their list beside them, only where they are made wide enough for two.
- Sample texts (the logging signature, compiler messages) come from the toolchain, not the
  canvas.
