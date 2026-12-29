---
description: the final shape of the playground base — what the base owns, where each part runs, what a plug-in is, the contracts between them and the two modes — read before planning or building the base or any playground plug-in
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, design, plug-ins, hosts]
---

# Playground base: design

The final state, not the steps. Evidence is in `research/`; the UI is the designer's canvas,
inventoried in `research/ui-design-inventory.md`, with our answers in `designer-feedback-1.md`.
Nothing here is built; `plan.md` P0 proves the seams first.

## 1. The idea in one paragraph

A playground is a mock of whatever a program runs on. A program reaches its world only through
external calls, and a host module implements them (spec §17.3). A **plug-in is a host module
that also exports a playground part**: the same interface a real backend implements, made
controllable and observable by a person. The base runs the program, loads the host modules its
manifest lists, and gives the playground part of each a panel on the page. Which playground a
project gets is decided by nothing but the host files its program lists.

## 2. What the base owns

- **Source and builds.** Diagnostics, the build interface (starts, external calls, exported
  constants) and the runnable program. A build that fails leaves the last good one in use,
  marked stale. A new build is offered, and taken by itself when nothing has run; taking it
  starts everything clean.
- **The run.** One at a time: everything since the last reset or build. Starting `main` or a
  start, the contexts with their parent and state, where each waits, the program's logs.
- **Stop.** Stopping kills the runner (§3), in both modes, so an endless loop stops too. The
  stand-ins end with it; the page keeps what they last published, read only; the next start is
  clean. Nothing resumes after a stop.
- **Execution control.** Every answer and every timer reaches the program through the base, so
  the base paces it, in two states for the whole program. Playing: answers pass as they come,
  and the clock jumps to the next timer when nothing else can happen and nothing waits for the
  person (a held call, or a stand-in saying so). Paused: nothing passes, and one step lets
  exactly one answer or timer through. An open answer form holds the clock.
- **Replay and variables.** Code is built to record what it runs: each statement with the values
  it changed. The page steps forward and back through that record, for saved and unsaved code
  alike, and reads a context's variables by name from it. The record holds calls and returns
  too, so the call stack is known at every step and at every wait, library frames included. The
  record is kept by the session, per context up to a size; the current stack and variables are
  kept whatever is dropped, and all of it outlives a stop, until the next start. Nothing ever pauses inside a line.
- **Saves** are observed, not stepped: each commit of a context is an event with its wait.
  The runtime's own bookkeeping commits are not shown; a save inside a library is shown at the
  line of the person's code that called it.
- **The page frame.** The panels' places, the selection (one context, or everything), going to a
  source line.
- **Built-in panels**, written on the plug-in contract of §4 so the base exercises it: the
  debugger (timeline, replay, variables, call stack), to answer (held calls), start (call forms), clock,
  calls, logs.

Platform features (inboxes, views, roles, a database) are never in the base: their plug-ins are
host modules of the platform, or of the library they belong to.

## 3. Where each part runs

| Part | In the web | Local (`ista dev`) |
| --- | --- | --- |
| Page | the browser tab | the browser tab |
| Session: builds, the record of events, pacing, the clock | a worker | the `ista dev` process |
| Compiler and language server | that worker | that process |
| Runner: the program, its host modules and their host halves | a second worker | a worker thread |
| Source | Monaco in the page | the project's files, watched; shown read only |
| Host modules | module addresses given to `createPlayground` | those the program's manifest lists |

- **Page ↔ session:** one protocol of commands and numbered events, over a worker's messages or
  over the local HTTP server (events down, commands up). The page holds no state: it is a
  projection of the events, so a test or an agent can drive the same session.
- **Session ↔ runner:** a second, internal protocol, the same in both modes: external calls and
  their answers, timers, saves, the statement record, logs, and each host half's messages. The
  runner is the only thing killed by a stop, a reset or a new build.
- A plug-in sees neither mode: its host half runs in the runner, its panel in the page.
- The editor speaks to the language server as VS Code does. There is one adapter per editor
  feature, the server's own.
- A package may hold several programs, so mocks against a real backend is two programs with
  different `hosts`. There is no playground setting in the manifest.

## 4. The plug-in contract

A host module, as today, plus one optional named export:

```ts
// database.ts, a host module of an ORM
export default {                       // unchanged: the external calls, by key, over JSON
  '/orm/driver/perform': (sql, parameters) => …,
};

export const playground = {
  id: 'database',
  title: 'Database',
  summary: 'A scratch database, emptied at every build.',
  connect(base) { … },                 // host half: called once, before the program starts
  page: './database.panel.tsx',        // page half, optional: default-exports a React component
};
```

- A host module with a `playground` export is a **stand-in**; one without is a **real service**.
  The page says which answered every call.
- Without a playground (`ista run`, a test, production) `connect` is never called and the module
  works as today.
- A module with no external calls may still export `playground`: it only discovers and displays.
- The library and version a panel is "from" are the package of its host file; the base reads
  them, the plug-in does not state them.
- A new runner loads each host module anew, so a stand-in keeps its state in the module and
  starts clean.

### 4.1 What `connect(base)` gives the host half

| Member | Meaning |
| --- | --- |
| `publish(state)` | the stand-in's observable state, as JSON, for its panel |
| `commands(handler)` | what the person asked of it in its panel |
| `hold(call)` | leave an asynchronous call pending until the person answers it |
| `answeredBy(call, who)` | name who answered a call, such as "you, as Omid" |
| `needsPerson(open)` | say that something of its own waits for the person, so play holds the clock |
| `app.start`, `app.call` | start a function, or call into a running context |
| `manifest` | the build's interface |

- Every external call and its result is recorded by the base, with its context, its source line
  and who answered, whatever module implements it.
- Only an asynchronous call can be held. A synchronous call that no module implements refuses
  every start, naming it, known as soon as the build and its hosts are loaded; an asynchronous
  one is held by the base and shown in "to answer".
- A held call answered with a crash panics the live code that made it, which ends the run; the
  contexts keep their last save.
- A `connect` that throws refuses every start, with its error.

### 4.2 What the page half gets

The page and every panel are React with Tailwind. The module at `page` default-exports a
component, `function Panel({ session }) { return <…/> }`, built from the kit's components (the
designer's blocks) and anything else it needs.

| Member | Meaning |
| --- | --- |
| `session.state`, `session.send` | its host half's published state, and commands to it |
| `session.manifest` | the build's interface |
| `session.calls` | the recorded calls of its own external calls, each with context and line |
| `session.selection` | the selected context, read and set |
| `session.contexts` | the contexts, each with its parent, state and waits |
| `session.report({ count, attention })` | what the frame shows on the panel's tab |
| `session.open(panel, item)` | open another panel at one of its items; a panel receives its own as `item` |
| `session.start`, `session.call` | as the host half's |
| `session.openSource(location)` | go to a source line |
| `<Form schema>` | the kit's form for a value of a type |

A panel that throws is replaced by its error in its own place, with a way to load it again.

### 4.3 Three surfaces of one stand-in

| Part | Knows | Used by |
| --- | --- | --- |
| The service itself (a database, an inbox) | nothing of Ista or the playground | all three |
| The external calls over it (the default export) | the service | a real run, a playground, a test |
| The playground part (`connect`, the panel) | the service and the base | a playground |

- A unit test of an Ista program uses the stand-in headless: the host module, `connect` never
  called.
- A unit test of the plug-in uses the kit's testing entry: a `base` and a `session` that record
  what was published and held and let the test send commands and answers, with no page or run.
- The real backend implements the same external calls and has no playground part.

## 5. Discovery

A plug-in finds what is its own in the build interface: constants of its library's types and
external calls under its keys, each with a value or signature, a JSON Schema and a source
location. What a library exports for its plug-in is that library's design: the ORM needs its
schema constant exportable, which a compiler defect refuses today.

## 6. How the cases fit

| Case | Host half | Panel |
| --- | --- | --- |
| Clock (built in) | none: time is the session's | time, due timers, moving it |
| To answer (built in) | none: the base holds the calls | each held call with its form |
| Database (this task) | SQLite in memory: WebAssembly in the web, Node's own locally | tables, rows, statements, schema |
| Inbox (platform) | tasks in memory; answers delivered with `app.call` | tasks per person, "act as" |
| Web requests (later) | holds each request, or answers by a rule | requests, rules, a response form |
| Screens (platform) | none | the views found, each drawn |

## 7. What the toolchain must gain

| Change | Where |
| --- | --- |
| One entry that makes a program from texts, with the existing assemblers moved onto it | compiler entry |
| Package exports: compiler, language service, the interface's type, the playground kit | `package.json` |
| The language server off Node built-ins, taking files through the files seam | `editor/lsp/` |
| A `playground` layer: both protocols, the session core, the runner | `src/playground/` |
| `ista dev`: watch, rebuild, the local server, bundling the panels with rolldown | `cli/commands/` |
| A host module's `playground` export read beside its default | `runtime/host/boundary/`, spec §17.3 |
| The call site and function name on host calls and on where a context waits | `runtime/host/` |
| An event on every commit | `hosting/`, `runtime/host/` |
| A build that records statements, with variable names and statement starts | `definition/`, `codegen/` |
| A constant holding `Json` exportable | compiler, constant export |

The page kit is a workspace of its own, React with Tailwind, on the package's exports only. The
site is Preact, so the playground is a page of its own there.

## 8. Rules that hold

- **One way to implement an external call:** a host module. A playground adds a face to one.
- **The base names no platform concept:** no roles, views, inboxes or tables in its protocols.
- **Nothing is answered silently.** Every result says who gave it.
- **One stop:** killing the runner. No cooperative stop exists beside it.
- **Local trust is `ista run`'s:** only the listed host modules are loaded. The local server
  binds to this machine, takes a token made for that run and serves its own page.
- **In the web, a visitor's program runs in a worker** with only the hosts the page composed.

## 9. Not in this design

Rules and taking a call over from a stand-in; a "go to" palette; several runs at
once; stepping save by save; going back and answering differently; saved sessions and share
links; annotations on functions in the interface. The frame leaves room for them.
