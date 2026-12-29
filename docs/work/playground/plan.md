---
description: the process and phases of the playground task (the base and the database plug-in) — read before starting, reviewing or merging one of its phases
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, plan]
---

# Playground base and the database plug-in

What is built: `design.md`. The UI: the designer's final canvas
(`research/ui-design-review-4.md`); where it and the design disagree, `design.md` §10 and
`designer-feedback-3.md` are followed. Why, and what was set aside: `options.md`, `ideas.md`, `research/`.

## Process

- **Spikes first (P0), then eight phases.** The design is unbuilt and crosses the compiler, the
  runtime, the CLI, a new UI workspace and an example.
- P0 is five independent spikes run in parallel, each on a side branch that is never merged; it
  merges documents only. After it the lead amends `design.md` and this plan, writes
  `contracts.md`, the human approves, and the plan is reviewed again before P1.
- `contracts.md` holds everything two phases share, each with its owner: both protocols with
  their messages (stepping, the statement record and variables included, so the page is built on
  stubs before P4 fills them; the next step and the held queue, a call's states, the kinds of wait
and of answerer, the session id, busy since, dropped steps, references in values), the frame's props and editor slot, who writes each transport's
  page side, the kit's package names and how a panel shares the page's React, what `hosts` is in
  the web, how the built page gets into the package. A phase that needs a contract changed asks
  the lead, who decides and tells the others; consumers stub against it and never wait.
- P1a owns `dependency-layers.mjs`, the package exports, `tsconfig.declarations.json` and the UI
  workspace's import rule; later phases add their own lines only.
- P1a–P4 are each a fork with a cold review and QA. P1a and P1b run in parallel; P2a, P2b, P2c
  and P4 run in parallel, in worktrees of their own. P2a–P2c skip end-to-end tests: none runs
  whole until all three are merged, and the lead runs end-to-end after the last of them, and again after P4, where the debugger
  built on stubs first meets the real record.
- After P0, with the kit's component surface fixed in `contracts.md`, the lead decides whether
  P2a's panels are cut from its frame and kit into a phase of their own.
- Browser tests use Playwright and live in the nightly tier, as do tests that start `ista dev`.
- A merge review of the whole branch closes the task. `docs/arch/architecture.md` and
  `docs/reuse/` are updated in the phase that adds what they describe.
- Kept small on purpose (`design.md` §9): one step size, one run at a time, no rules, no palette,
  no annotations on functions.

## P0 · Spikes of the unproven seams

Research already ran the compiler, language service and a run in a browser, a held clock,
external calls answered by hand, and reading a snapshot. These are what it did not:

1. **The runner boundary:** a session driving a runner in a web worker and in a worker thread; a
   host module's `playground` export and `connect` across it; a held call, a held timer, a kill
   in the middle of an endless loop.
2. **The local server and panels:** events down and commands up on one local HTTP server; a
   React and Tailwind panel bundled by rolldown and served, sharing the page's React; a page reconnecting after the
   server was lost or restarted; what rolldown and Tailwind add to an install of `ista`.
3. **Monaco on the language server:** the server in a worker, off Node built-ins, with
   diagnostics, completion and hover.
4. **SQLite as WebAssembly** behind the ORM's driver seam: the ORM's own driver tests against it.
5. **The statement record:** a build that records each statement with the values it changed, for
   `main` and for a saved context, with calls and returns so the call stack is known at each
   step, library frames recorded without statements, a value that is a context, call or timer
   kept as a reference, the waits of `main`, and what it costs in size and speed; pacing by holding answers
   and timers; an event on each commit.

**Done when** `reports/p0.md` says, per seam, "held as designed" or what must change, each with
what was run; and where a spike failed, what was tried.

## P1a · One program entry, exports, the language server off Node

Structure only; no behaviour changes.

- One entry that makes a program from texts; the existing assemblers moved onto it.
- Package exports for the compiler, the language service and the interface's type.
- The language server takes files through the files seam and runs with no Node built-in.
- The `playground` layer and the UI workspace declared in the layer and import rules.

**Done when** the existing suites pass unchanged, no second assembler of a program remains, and
a test runs the language server over in-memory files with no Node built-in imported.

## P1b · Small runtime and compiler seams

- The call site and function name, as the person's nearest line, on host calls, logs and waits.
- An event on every commit of a context, on every wait of a context or of live code, and on a
  context's panic.
- A constant holding `Json` exportable into the interface.

**Done when** tests read the person's line and function of a host call and of a log made inside
a library, receive one event per commit with its wait, one per wait of `main`, one for a
context that panics, and build the ORM shop example's interface with its `schema` constant.

## P1c · Session core

- Both protocols of `contracts.md`, the session and the runner, with an in-process page side.
- A host module's `playground` export read; `connect`, `publish`, `commands`, `hold`,
  `describe`, `needsPerson`, `app.start`, `app.call`, `manifest`; several panels of one plug-in;
  spec §17.3.
- Held calls, refusal of an unanswerable synchronous one, the record of every call with its line
  and answerer, logs, contexts with their parents.
- The clock and pacing of `design.md` §2.3: held answers and timers, the order of steps, the
  next step published, moving time by hand.
- The run of `design.md` §2.2: how it ends, a clean start, a second start, busy since.
- Builds, numbered: last good kept, a new one offered or taken; stop by killing the runner.
- The kit's testing entry: a recording `base` and `session`.
- Built on what exists: the session's clock is a `Clock` beside `ManualClock`; a host module per
  runner is loaded as `loadHostModule(path, instance)` already loads one.

**Done when** tests with no page: hold and answer a call; refuse a start for a synchronous call
nobody implements, naming it; step one answer or timer at a time and play until a call is held;
move the clock past two timers and see them fire in order, or held when paused; answer a held
call with its expected failure and with a crash, the crash ending the run; start clean after a
crash, after a stop and after a run that ended by itself; try again after a `connect` that threw;
kill an endless loop, reported busy first, and start again clean; switch builds; see a stand-in's published state and
send it a command; and run a host module with `connect` never called, as under `ista run`.

## P2a · Page kit and built-in panels

- The React and Tailwind workspace from the designer's canvas: the frame in both modes and at
  its widths, the component set, the forms for every kind of value and the three ways to answer
  a held call, the selection of a context with what it started. A maintained JSON Schema form
  library is weighed first, and the reason for the choice recorded (whole numbers beyond a
  JavaScript number travel as text).
- The built-in panels: debugger (timeline, replay, variables, call stack, on the protocol's stubs until P4),
  to answer, start, clock, calls, logs; the states of the canvas, as corrected by `design.md` §10.

**Done when** component tests drive the frame and each built-in panel through the testing
`session` in each state the canvas draws, and a form round-trips every kind of value the
interface can describe.

## P2b · `ista dev`

- Watch, rebuild, the session in the process, the runner in a worker thread.
- The local server on this machine with a token made for the run and a session id; a page that
  reconnects carries on, or starts over after a restart; serves the page and the source; bundles the listed host modules' panels with rolldown.

**Done when** a nightly test starts `ista dev` on a project, edits a file and reads the new
build's events; a page reconnects after the server restarts and starts over; a project's `main`
is started from the page; a request without the token is refused; a host module's panel is served bundled.

## P2c · Web shell

- The session in one worker, the runner in a second.
- Monaco on the language server in the worker; `createPlayground({ examples })`, each example its
  text, introduction and host modules; asking before edited code is replaced; the code kept
  across a reload; a playground page on the website.

**Done when** a nightly browser test edits a program, sees a diagnostic and a completion, runs
it, answers a held call, stops an endless loop without the page freezing, and picks another
example whose panels differ.

## P3 · Database plug-in in the ORM example

- In `examples/orm`'s library: the playground part over the existing driver seam, the library
  depending on no particular database.
- Two thin host files sharing it: Node's own SQLite for `ista dev` and a platform; a WebAssembly
  SQLite driver for the web.
- The panel: tables, rows by page with a total, the statements run with their context, line,
  parameters, duration and failure, the schema as a diagram; its empty states; read only after
  the run ended.

**Done when** the shop example runs in both shells with its tables, statements and schema shown
and starts clean at every clean start, `main` started from the page in `ista dev`; and the plug-in is tested on the three surfaces of
`design.md` §4.3.

## P4 · The statement record

- A build option that records each statement of the person's code with the values it changed,
  and each call and return with inputs and the returned value, library code as frames only;
  references for a context, call or timer; variable names and statement starts in the Definition's debug information.
- The record kept per context up to a size, sent on the protocol's replay and variables messages.

**Done when** tests step forward and back through a recorded stretch of `main` and of a saved
context, each step with its line and the values it changed; read a waiting context's variables
by name and its call stack, library frames included; see a variable holding a context show that context's later result; and see "earlier steps are
no longer kept" once the size is passed, later steps keeping their numbers.
