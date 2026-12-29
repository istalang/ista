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

What is built: `design.md`. Why, and what was set aside: `options.md`, `ideas.md`, `research/`.

## Process

- **A throwaway prototype first (P0), then six phases.** The design is unbuilt and crosses the
  compiler, the runtime, the CLI, a new UI workspace and an example, so the seams are proven
  before anything is built on them.
- P0 merges documents only. Its code stays on a side branch, never merged. Its report is read by
  the lead, `design.md` and this plan are amended, the human approves the amendments and the plan
  is reviewed again before P1.
- P1–P4 are each a fork with a cold review and QA.
- P2a, P2b, P2c and P4 run in parallel, in worktrees of their own, against P1's protocol. P2a–P2c
  skip end-to-end tests: none of them runs whole until all three are merged, and the lead runs
  end-to-end after the last of them.
- A merge review of the whole branch closes the task.
- Decided with the human: Monaco as the web editor, with full language features; rolldown as the
  bundler `ista dev` uses for panels; SQLite as WebAssembly in the web only and Node's own
  locally; statement stepping inside this task.

## P0 · Prototype of every seam

One thin slice through every seam of `design.md`, quick and dirty.

- A host module with a `playground` export; a session holding a call and a timer; the same
  session over a worker and over a local socket.
- One React and Tailwind panel written as a plug-in, bundled by rolldown and served.
- Monaco with diagnostics, completion and hover from the language service in a worker, fed by
  Monaco's own provider hooks or by the language server run in a worker, whichever is simpler.
- SQLite as WebAssembly in the worker and Node's own locally, behind the ORM's driver seam, with
  one shared panel.
- A pause at a commit, and one variable read by name.

**Done when** `reports/p0.md` says, per seam of `design.md` §4–§7, "held as designed" or what
must change, each with what was run; and `design.md` and this plan carry those changes.

## P1 · Session core and toolchain seams

- `src/playground/`: the session protocol and core, importing no Node built-in, with an
  in-process transport.
- Package exports for the compiler, the language service and the interface's type; one entry that
  makes a program from texts, which the existing assemblers are moved onto.
- A host module's `playground` export read beside its default export; spec §17.3.
- Under a session: an external call no module implements is held, timers are held by the
  session's clock, and every call is recorded with its call site and who answered it.
- Annotations on functions in the build interface.
- The kit's testing entry: a recording `base` and `session` (`design.md` §4.3).

**Done when** tests with no page: run a program in a session, hold and answer an external call,
advance time past a timer, see each recorded call with its source line and its answerer; a
plug-in's `connect` publishes state and receives a command; a host module without `connect`
called behaves as under `ista run`; the interface lists a function's annotations.

## P2a · Page kit and built-in panels

- A React and Tailwind workspace on the package's exports only: the frame, the contexts and where
  each waits, diagnostics, the form for a value of a type, the shared components.
- The built-in panels, written on the plug-in contract: clock, held calls, call forms.

**Done when** component tests drive the frame and each built-in panel through the testing
`session`: a held call answered by its form, time advanced, a start called with typed arguments,
a failed build shown as stale over the last good one.

## P2b · `ista dev`

- Watch, rebuild, keep the last good build, load each host module anew on a rebuild.
- A local socket on this machine with a token made for the run; serves the page; bundles the
  listed host modules' panels with rolldown.

**Done when** a slow test starts `ista dev` on a project, edits a file and reads the new build's
events over the socket; a request without the token is refused; a host module's panel is served
bundled.

## P2c · Web shell

- The compiler and language service in one worker, the run in a second that can be killed.
- Monaco in the page with diagnostics, completion, hover and go to definition.
- `createPlayground({ hosts, source })`, and a playground page on the website.

**Done when** a browser test edits a program, sees a diagnostic and a completion, runs it,
answers a held call, and stops a loop that never ends without the page freezing.

## P3 · Database plug-in in the ORM example

- In `examples/orm`'s library: the playground part over the existing driver seam, the library
  depending on no particular database.
- Two thin host files sharing it: Node's own SQLite, as today, for `ista dev` and a platform; a
  WebAssembly SQLite driver for the web.
- The panel: the tables with their rows, the statements run, the schema as a diagram.
- The refused export of a constant holding `Json` fixed, so the schema is found in the interface.

**Done when** the shop example runs in both shells with its tables, its statements and its schema
shown, and starts clean after a rebuild; and the plug-in is tested on all three surfaces of
`design.md` §4.3.

## P4 · Stepping and variables

- A hook on every commit, as an event and as a pause; a stop signal on a start.
- Stepping from await to await and from commit to commit; a context's variables by name.
- Statement by statement, with the debug information it needs, last in the phase.

**Done when** tests pause a run at each commit and continue it, read a named variable of a
waiting context, and step a function statement by statement with each statement's line and the
values it changed.
