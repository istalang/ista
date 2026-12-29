---
description: the final shape of the playground base — what the base owns, what a plug-in is, the contracts between them and the two modes — read before planning or building the base or any playground plug-in
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, design, plug-ins, hosts]
---

# Playground base: design

The final state, not the steps. Evidence is in `research/`; `options.md` and `ideas.md` are the
wider option set this was cut from. Nothing here is built or prototyped yet.

## 1. The idea in one paragraph

A playground is a mock of whatever a program runs on. A program reaches its world only through
external calls, and a host module implements them (spec §17.3). A **plug-in is a host module
that also exports a playground part**: the same interface a real backend implements, made
controllable and observable by a person. The base runs the program, loads the host modules its
manifest lists, and gives the playground part of each a place on the page. Which playground a
project gets is therefore decided by nothing but the host files its program lists.

## 2. What the base owns

- **Source and build.** Diagnostics, the build interface (the manifest of starts, external calls,
  exported constants and annotations) and the runnable program, rebuilt on every change. A build
  that fails keeps the last good one, marked stale.
- **The run.** Storage, starting `main` or a start, the contexts and their states, where each
  waits, inspecting their variables, stopping, and a reset on every rebuild.
- **Execution control.** Stepping (await to await, commit to commit, statement by statement),
  held external calls, and time.
- **The page frame.** The panels' places, the current selection (a context, a source location),
  and "go to source".
- **Three built-in panels over the plug-in contract of §4**, so the contract is exercised by the
  base itself: the clock, held calls (every external call no host module implements, answered by
  a form or a rule), and call forms for the program's starts.

Platform features (inboxes, views, roles, a database) are never in the base: their plug-ins are
host modules of the platform, or of the library they belong to.

## 3. Two modes, one session

| | In the web | Local |
| --- | --- | --- |
| Source | an editor in the page | the project's files, watched |
| Compiler and run | a worker | the `ista dev` process |
| Host modules | given to the page's code | those the program's manifest lists |
| Go to source | the editor jumps | the user's editor opens |

- The page talks to a **session** through one protocol of commands and numbered events, carried
  by a worker's messages or a local socket. The page holds no state of its own: it is a
  projection of the events, so a second page, a test or an agent can drive the same session.
- A plug-in sees neither mode. Its host half runs where the program runs; its page half runs in
  the page; the base carries messages between them.
- The web page is built by composing the kit: `createPlayground({ hosts, source })`. The language
  site and a platform site are two compositions of one kit.
- Locally there is no playground setting. `ista dev [program]` loads that program's hosts as
  `ista run` does. A package may already hold several programs, so mocks against a real backend
  is two programs with different `hosts`, with no new manifest field.

## 4. The plug-in contract

A host module, as today, plus one optional named export:

```ts
// database.ts, a host module of an ORM
export default {                       // unchanged: the external calls, by key, over JSON
  '/orm/driver/perform': (sql, parameters) => …,
};

export const playground = {
  id: 'database',
  connect(base) { … },                 // host half: called once, before the program starts
  page: './database.panel.tsx',        // page half: a module whose default export is a React component
};
```

- Without a playground (`ista run`, a test, production) `connect` is never called and the module
  works as it does today. A mock is therefore usable headless too.
- A module with no external calls of its own may still export `playground`: a plug-in that only
  discovers and displays.
- Reset needs no call: a rebuild loads each host module as a new instance, so a mock keeps its
  state in the module and starts clean. A mock that wants to keep data across rebuilds is not
  served by the base.

### 4.1 What `connect(base)` gives the host half

| Member | Meaning |
| --- | --- |
| `publish(state)` | the mock's observable state, as JSON, for its panel |
| `commands(handler)` | what the person asked of it in its panel |
| `hold(call)` | leave an asynchronous call pending until the person or a rule answers it |
| `app.start`, `app.call` | start a function, or call into a running context |
| `manifest` | the build's interface |

- Every external call and its result is recorded by the base, with the calling context and its
  source line, whatever module implements it. A mock does nothing to be observable at that level.
- `hold` is for asynchronous external calls only. A synchronous one must answer within the call,
  so a mock answers it from its own state or a rule.
- `app.call` exists because an answer often arrives as a call into the program, not as a result:
  a mocked inbox delivers a person's answer that way.

### 4.2 What the page half gets

The page and every panel are React with Tailwind. The module at `page` default-exports a
component, `function Panel({ session }) { return <…/> }`: a plug-in returns its tree and mounts
nothing. The kit exports the page's own components (tables, forms, lists), so panels look alike.

| Member | Meaning |
| --- | --- |
| `session.state`, `session.send` | its host half's published state, and commands to it |
| `session.manifest` | the build's interface, with `find` by type or annotation |
| `session.calls` | the recorded calls of its own external calls |
| `session.start`, `session.call` | as the host half's |
| `<Form schema>` | the base's form for a value of a type, so every panel asks alike |
| `session.openSource(location)` | go to source |

Panels are the only page contribution. A plug-in that shows waits or values of its own does so
inside its panel.

### 4.3 Three surfaces of one mock

A mocked service is written once and met from three sides, which is a convention every plug-in
follows, kept by how its files are split:

| Part | Knows | Used by |
| --- | --- | --- |
| The service itself (a database, an inbox) | nothing of Ista or the playground | all three |
| The external calls over it (the default export) | the service | a real run, a playground, a test |
| The playground part (`connect`, the panel) | the service and the base | a playground |

- A unit test of an Ista program uses the mock headless: the host module with no `connect`,
  its service read directly by the test.
- A unit test of the plug-in uses the kit's testing entry: a `base` and a `session` that record
  what was published and held and let the test send commands and answers, with no page and no run.
- The real backend implements the same external calls and has no playground part.

## 5. Discovery

A plug-in finds what is its own in the build interface: constants of its library's types,
declarations carrying its annotations, external calls under its keys. Each has a value or a
signature, a JSON Schema and a source location. The base adds no second manifest.

What a library must export for its plug-in to find it is that library's design, in its own task:
views need a previewable form, the ORM needs its schema constant exportable. The base's share is
that the interface lists annotations on functions, which it omits today.

## 6. How the named cases fit

| Case | Host half | Page half |
| --- | --- | --- |
| Clock (built in) | holds each timer; advances on command | time, pending timers |
| Inbox | keeps tasks in memory; delivers answers with `app.call` | tasks per person, "act as" |
| Database | SQLite, in memory (WebAssembly in the web) | tables, the statements run, the schema |
| HTTP | holds each request, or answers by a rule | requests, the rules, a response form |
| Views gallery | none | the views found, each drawn |
| Call forms (built in) | none | the starts found, each with a form |

## 7. What the toolchain must gain

| Change | Where |
| --- | --- |
| Package exports for the compiler, the language service and the interface's type; one entry that makes a program from texts | `package.json`, a new front door for three assemblers |
| A `playground` layer: the session protocol and core, importing no Node built-in | `src/playground/` |
| `ista dev`: watch, rebuild, run, serve the page and the panels' modules | `src/cli/commands/` |
| A host module's `playground` export read beside its default | `runtime/host/boundary/host-modules.ts`, spec §17.3 |
| Under a playground, an external call no module implements is held, not a refused start | the session's binding, spec §17.3 |
| Time as one more mockable service: timers held by the session's clock | the runtime's clock seam |
| A hook on every commit, serving as event and as pause; a stop signal on a start | `hosting/`, `runtime/host/` |
| The call site and function name on host calls and on where a context waits | `runtime/host/boundary/` |
| Annotations on functions in the build interface | `definition/formats/interface.ts` |
| Debug information for variables by name and statement stepping | `definition/`, `codegen/` |

The UI is a workspace of its own, React with Tailwind, on the package's exports only, as
`website/` is. The site is Preact, so the playground is a page of its own there, not a component
of the site's pages.

The first plug-in outside the base is the database one, in `examples/orm`'s library beside the
driver seam it mocks: SQLite in memory, WebAssembly in the web.

## 8. Rules that hold

- **One way to implement an external call:** a host module. A playground adds a face to one; it
  is never a second mechanism beside hosts.
- **The base names no platform concept:** no roles, views, inboxes or tables in its protocol.
- **Nothing is answered silently.** Every result says who gave it: a host module, a rule, a
  person.
- **Local trust is `ista run`'s:** only the listed host modules are loaded. The local server
  binds to this machine, takes a token made for that run and serves its own page.
- **In the web, a visitor's program runs in a worker** with only the hosts the page composed;
  a shared link never runs by itself.

## 9. Open, to settle while planning

1. `ista dev` bundles the panels it serves (JSX, Tailwind classes, their imports): which bundler
   the package takes on for it.
2. The order in which stepping arrives: await level needs no change to the run loop, commit level
   needs the hook, statement level needs the debug information.
3. Whether a context's variables are shown from the snapshot at its last commit only, or also
   while live code runs, which never commits.
