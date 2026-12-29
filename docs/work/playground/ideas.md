---
description: the candidate ideas for an Ista playground, per design axis, before evaluation — read before evaluating or planning the playground
status: active
last_updated: 2026-12-29
tags: [playground, ideas]
---

# Playground: candidate ideas per axis

Not a design. Each axis lists alternatives; several can be combined. Facts behind them are in
`research/` (runtime-control, code-first-discovery, examples-and-website, prior-art).
Language, spec, compiler and runtime changes are allowed where they pay off.

Audiences: **N** a newcomer learning the language (website, docs); **P** a developer building a
full app for the platform in the style of `examples/hosted-app` (views, processes, roles, inboxes,
database).

## A. Where it runs, how it is delivered

- **A1 Browser only.** Compiler, language service and runtime in a web worker; a page on the
  website; nothing installed. Also a Run button on docs code blocks.
- **A2 Local dev server.** A new `ista dev` in the project folder: watches, rebuilds, runs the
  program in Node with the project's real host modules, serves its own page.
- **A3 One core, two shells.** The playground is "a host whose external calls ask the person". One
  session protocol (start, list pending awaits, answer, advance time, inspect, fork); implemented
  in a worker (A1) and over a socket by `ista dev` (A2); one UI package for both.
- **A4 Editor shell.** The same UI as a VS Code webview of the existing extension.
- **A5 Where the code lives.** (a) a new layer inside `src/` with checker access; (b) outside, on
  new package exports (`ista/compiler`, `ista/language-service`) and the build interface only.

## B. Execution control

- **B1 Pending-await list.** Every pending external call and timer is a row: answer by a form
  typed from its result, fail, delay, time out, or pass to the real host. Works today for async
  externs and timers.
- **B2 Commit timeline.** Record every commit, scrub through them, show state at each; "answer
  this differently" forks from a snapshot and keeps the original run. Needs a snapshot decoder
  (locals by name need debug info).
- **B3 True pause per segment.** Stop at every commit (await to await), even already-resolved
  ones. A small change in the core loop: a public pacing seam and a commit event for hosts.
- **B4 Recorded statement trace.** An emit option records statements and values of a segment;
  the page replays it line by line. Needs statement starts and variable names in debug info.
- **B5 Live statement stepping.** A real pause at a statement: a worker blocked with
  `Atomics.wait` (needs COOP/COEP headers), or a stepping interpreter over the Definition IR, or
  source maps and the browser's own debugger.
- **B6 Virtual clock.** Auto-jump when everything is blocked (N); skip to the next timer or
  advance by an amount (P).
- **B7 Scenarios.** A session's answers saved as a scenario: shared by URL, committed, or written
  out as a `.test.ista` test.
- **B8 Synchronous externs and constants.** Preset answers, a blocked worker, or abort and replay.

## C. Code-first discovery (what is a process, a view, a role, a table)

- **C1 Central registration constant.** One `const app = App{ pages, services, roles, … }`,
  exported into the build interface (`--const`). Works today when the name is known.
- **C2 Annotation per thing.** `@Process`, `@View`, `@Table`, `@Role` on the declaration, read
  from the build interface. Function annotations need a field on `InterfaceStart`; annotations on
  enum variants (roles) need a language change.
- **C3 Typed constant per thing.** `const leave = Process{…}`; the toolchain lists constants by
  their type.
- **C4 Traits or marker types.** `trait View`, `trait Table`, or a marker type in a signature.
  Conformance is structural today, so this may need nominal traits or an "implementors" section in
  the interface.
- **C5 Run-time self-registration.** Keep the 2026-12-19 decision: the app's `init` registers
  itself through externs; the playground runs `init` against a recording host and reads the result.
- **C6 Conventions.** Folder and name conventions only.
- **C7 Interface as the single manifest.** Whatever marks things, the playground reads only the
  extended `--interface` output, and a dev server keeps the last good one.

## D. Views and UI

- **D1 View gallery.** Each discovered view rendered alone, with props from a typed form and its
  events logged. Views are not startable today: a generic preview start in the app kit, a wrapper
  per view, or a language change (exportable function constants).
- **D2 Preview declarations.** `@Preview` functions or constants giving sample props for a view,
  several per view.
- **D3 View as a user.** Run the whole app; switch identity; several seats side by side.
- **D4 Drawing protocol as the UI seam.** The `Node<E>` drawing sent as JSON (hosted-app's
  `uikit/drawing.tsx`) becomes the standard way Ista code shows UI in any playground, including
  panels of the playground itself written in Ista.
- **D5 UI kit placement.** The drawing contract and kit stay an example, move to a package, or
  move to std.

## E. Inboxes, roles, identity

- **E1 Inbox as a filter.** A human task is a pending await carrying its audience; the inbox of a
  role is the pending-await list filtered by it. Needs the role kept with the task.
- **E2 Standard human-task module.** A std module (`ask<T>(to, form) -> T` over `delegate`) every
  host and the playground recognize; roles are a declared enum.
- **E3 Host-visible inboxes.** `Inbox<T>` gets an identity: top-level inboxes listed in the
  interface, a host call to peek and post. A language and runtime change.
- **E4 Identity model.** A mock identity per call; real seats with separate sessions; a "why is
  this visible" explanation per task.
- **E5 Roles declaration.** In the registration constant; an annotated enum; or discovered at run
  time from what the app registers.

## F. Data and the ORM

- **F1 Table browser from the schema.** `TableShape` as data drives a table view; needs paging of
  a table known only at run time, untyped row edits, and the `Json` constant-export bug fixed.
- **F2 Browser database.** SQLite or Postgres compiled to WebAssembly behind the ORM's `Driver`
  seam, so the hosted page has a database.
- **F3 Query console.** Write an Ista query against the schema, run it in the app's context, see
  a table; a general "scratch start" in a running app.
- **F4 ORM placement.** Stays an example and contributes its panel as a plug-in (the test of
  pluggability), or is promoted; hosted-app's own mock `Table<R>` kept or replaced.

## G. Plug-in model

- **G1 Tiers.** (1) derived from types: forms and tables from schemas; (2) a panel described as
  data (D4); (3) a JavaScript module mounting into an element; (4) an isolated page in a frame.
- **G2 Contribution.** A library ships its marker types or annotations in Ista plus, optionally, a
  panel module, declared in its package manifest.
- **G3 Built-ins as plug-ins.** Await list, timeline, views, inbox and data panels are plug-ins
  over the session protocol, or a fixed core with extension points only at the edges.
- **G4 API under every action.** The session protocol is a described API, so the CLI, tests and
  agents (MCP) can do what the page does.

## H. Packaging

- **H1 Language playground** (N): editor, run, await list, timeline; docs Run button.
- **H2 Platform studio** (P): H1's core plus app discovery, views, inboxes per role, data.
- **H3 Init template.** An `ista init` template whose app shows every panel.
- **H4 Landing page.** Its scripted timelines replaced by real runs of the same core, or kept.
