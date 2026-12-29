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
Reviews of this plan: `research/plan-review-r1.md`, `research/plan-review-r2.md`.

## Process

- **Spikes first (P0), then nine phases.** The design is unbuilt and crosses the compiler, the
  runtime, the CLI, a new UI workspace and an example.
- P0 is five independent spikes run in parallel, each on a side branch that is never merged; it
  merges documents only. After it the lead amends `design.md` and this plan, writes
  `contracts.md`, the human approves, and the plan is reviewed again, `contracts.md` included,
  before P1.
- `contracts.md` holds everything two phases share, each with its owner: both protocols with
  their messages (stepping, the statement record and variables; the next step and the held
  queue, a call's states, the kinds of wait and of answerer, the session id, busy since, dropped
  steps, references in values), the frame's props and editor slot, a panel module's exports, who
  writes each transport's page side, the folders of the UI workspace per phase, how a panel
  shares the page's React, how the built page gets into the package. A phase that needs a
  contract changed asks the lead, who decides and tells the others; consumers stub against it
  and never wait.
- P1a owns the shared files: `dependency-layers.mjs`, the package exports,
  `tsconfig.declarations.json`, and the UI workspace's scaffold with its wiring into the root's
  checks. Later phases add their own lines only.
- Every phase after P0 is a fork with a cold review and QA. P1a, P1b and P4a run in parallel;
  then P1c; then P2a, P2b, P2c and P4b in parallel, in worktrees of their own.
- **Each of P2a–P2c is done on its own surface** and skips end-to-end: none runs whole until all
  three are merged. End-to-end is the lead's (below).
- **Why no thin slice first:** from P1c on the whole base runs under test with no page, through
  the in-process page side; the page holds no state of the run, so what follows adds transports
  and a projection, each tested on its own surface. P0's spikes 1 and 2 are the walking
  skeleton that fixes `contracts.md`.
- After P0, with the kit's component surface fixed in `contracts.md`, the lead decides whether
  P2a's panels are cut from its frame and kit into a phase of their own.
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

## P1a · One program entry, hosts below the CLI, the UI workspace

Structure only; no behaviour changes.

- One entry that makes a program from texts. Moved onto it: `project/project.ts`,
  `project/packages/manifests.ts`, `documentation/index.ts`, `documentation/checking.ts`,
  `scripts/profile/inputs.ts`, each on `buildProgram` today. The language service's workspace
  is the one owner of open texts and their checked program; a build is made from it, never from
  texts held twice.
- **A program with its host modules,** which is `ista run`'s today (`cli/commands/run.ts`,
  `cli/hosts/program-hosts.ts`: the manifest's hosts, mounted externs, two modules for one
  extern, the unimplemented extern named), moved below `cli` behind the files seam, with
  `ista run` on it.
- Package exports for the compiler, the language service and the interface's type.
- The language server takes files through the files seam and runs with no Node built-in.
- The browser shims an example and the site each configure today (`examples/vite.config.ts`
  `browserConfig`): the need removed, or one fragment exported for all three.
- The `playground` layer declared; the UI workspace scaffolded empty (package, tsconfig,
  bundler, component and browser test setup) and wired into the root's `typecheck`, `lint`,
  `cohesion`, `knip`, `verify` and test tiers. The web shell lives in that workspace; the site
  only embeds it.

**Done when** the existing suites pass unchanged; none of the listed files assembles a program
itself; `ista run` composes its hosts through the moved unit, with no second composition left;
a test runs the language server over in-memory files with no Node built-in imported; `verify`
covers the empty workspace; and `architecture.md` names the hosts composition's home and the
workspace.

## P1b · Small runtime and compiler seams

- The function name and the person's nearest line on host calls, logs and waits, from what holds
  them already (`standing.ts`, the traces).
- Events, as extensions of `HostReports`, whose `frozen` is already a context's panic: every
  commit of a context, every wait of a context or of live code.
- A constant holding `Json` exportable into the interface.

**Done when** tests read the person's line and function of a host call and of a log made inside
a library, receive one event per commit with its wait, one per wait of `main`, one for a
context that panics, and build the ORM shop example's interface with its `schema` constant.

## P1c · Session core

- Both protocols of `contracts.md`, the session and the runner, with an in-process page side.
- The runner is P1a's program-with-hosts plus the `playground` export: `connect`, `publish`,
  `commands`, `hold`, `describe`, `needsPerson`, `app.start`, `app.call`, `manifest`; several
  panels of one plug-in; spec §17.3. A clean start is a new runner, which loads the modules anew.
- Held calls, refusal of an unanswerable synchronous one, the record of every call with its line
  and answerer, logs, contexts with their parents.
- The clock and pacing of `design.md` §2.3, as a `Driving` on `world-driving` and a `Clock`
  beside `ManualClock`: held answers and timers, the order of steps, the next step published,
  moving time by hand.
- The run of `design.md` §2.2: how it ends, a clean start, a second start, busy since.
- Builds, numbered: last good kept, a new one offered or taken; stop by killing the runner.
- The kit's testing entry: a recording `base` and `session`.

**Done when** tests with no page: hold and answer a call; refuse a start for a synchronous call
nobody implements, naming it; step one answer or timer at a time and play until a call is held;
move the clock past two timers and see them fire in order, or held when paused; answer a held
call with its expected failure and with a crash, the crash ending the run; start clean after a
crash, after a stop and after a run that ended by itself; try again after a `connect` that threw;
kill an endless loop, reported busy first, and start again clean; switch builds; see a stand-in's
published state and send it a command; and run a host module with `connect` never called, as
under `ista run`.

## P2a · Page kit and built-in panels

- In the UI workspace, from the designer's canvas: the frame in both modes and at its widths,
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

- Watch, rebuild, the session in the process, the runner in a worker thread.
- The local server on this machine with a token made for the run and a session id; serves the
  built page and the source; bundles the listed host modules' panels with rolldown.

**Done when** nightly tests, with a test client of the page protocol and a fixture plug-in:
start `ista dev` on a project, start its `main`, edit a file and read the new build's events;
reconnect and carry on from the last event; see another session id after a restart; are refused
without the token; and fetch the fixture's panel bundled.

## P2c · Web shell

- In the UI workspace: the session in one worker, the runner in a second.
- Monaco on the language server in the worker; `createPlayground({ examples })`, each example
  its text, introduction and host modules; asking before edited code is replaced; the code kept
  across a reload; a playground page on the website.

**Done when** nightly browser tests, over a stub frame that lists events and sends commands:
edit a program and see a diagnostic and a completion; run it and see its events; stop an endless
loop without the page freezing; and pick another example, whose host modules replace the first's.

## P3 · Database plug-in in the ORM example

- In `examples/orm`'s library: the playground part over the existing driver seam, the library
  depending on no particular database.
- Two thin host files sharing it: the existing `library/host/sqlite` (Node's own) for `ista dev`
  and a platform; a WebAssembly SQLite driver for the web, passing the same
  `driver.test-kit.ts`.
- The panel: tables, rows by page with a total, the statements run with their context, line,
  parameters, duration and failure, the schema as a diagram; its empty states; read only after
  the run ended.

**Done when** the shop example runs in both shells with its tables, statements and schema shown
and starts clean at every clean start, `main` started from the page in `ista dev`; and the
plug-in is tested on the three surfaces of `design.md` §4.3.

## P4a · A build that records

Compiler, definition and codegen only; needs nothing of the session.

- Variable names and statement starts in the Definition's debug information, written by a
  recording build only, as a structural commit of its own.
- A build option that records each statement of the person's code with the values it changed,
  and each call and return with inputs and the returned value, library code as frames only;
  references for a context, call or timer.

**Done when** tests run a recording build of `main` and of a saved context and read, in order,
each statement with its line and the values it changed, each call and return, a library call as
one frame; and a build without the option is byte for byte what it was.

## P4b · The record in the session

- The record kept per context up to a size, sent on the protocol's replay and variables messages.

**Done when** tests step forward and back through a recorded stretch of `main` and of a saved
context; read a waiting context's variables by name and its call stack, library frames included;
see a variable holding a context show that context's later result; and see "earlier steps are
no longer kept" once the size is passed, later steps keeping their numbers.
