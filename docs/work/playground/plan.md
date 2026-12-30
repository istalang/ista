---
description: what is left of the playground task — the quality refactor and every open debt as one plan, in batches by the files they touch, with their order, owners and criteria — read before starting, reviewing or merging one of its phases
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, plan]
---

# Playground: the refactor and the debts

- **Final state:** `design.md` (what a person gets), `design-observer.md` (the runtime's observer),
  `design-session.md` (record, moments, protocol). `contracts.md` is amended by the batch that
  builds each part.
- **What it pays:** `research/quality-review.md` (ids `E…`, `Q…`, `D…`) and `debts.md` (56 lines, grouped by
  the phase that pays each).
  Each was checked against the code first, with its files and size:
  `research/debt-footprints.md`.
- **Built so far, and what each phase was held to:** `plan-built.md`.

## Process

- **Batches are cut by files, never by topic:** of the phases running together, no two own one
  file. Most items share a few files (`starts-and-contexts.ts` alone has ten), so one owner takes
  them together, in one reading.
- **Each batch reopens the phase that wrote the code,** so its dev pays it. Its section below is
  what it is held to now.
- **Three waves.** The next one starts when every phase of the last is merged:

  | Wave | Phases, in parallel | Why there |
  |---|---|---|
  | 0 | P5h merges | it touches 14 files the rest build on |
  | 1 | P4a, P1c, P5e, P2b, P1e | the runtime's types move here, and the small shared units are made here; both are imported by everything after |
  | 2 | P4b, P5a, P5b, P3 | they change shapes on top of wave 1 |
  | 3 | P2c | the tests, once nothing moves under them |
  | Close | quality recheck, full test run, final QA, P6, merge review | below |

- **P4a touches about 20 files of `src/playground` by an import line.** The one overlap allowed: it
  merges first in its wave, and the others take it with `herd phase update`.
- **Every phase has a reviewer, then QA.** Most batches change structure alone, so QA's work there is
  that nothing a person sees changed; the behaviour changes are named in each section.
- **No full verify in a phase:** quick tests, both typechecks, lint, and the slow or nightly tests of
  the files touched. The lead runs the whole suite and the nightly tests once, after wave 3, since
  waves 1 and 2 change the lowering, the code generator and the recorder.
- **A finding refused** is said in the phase's report with its reason, and its line goes.
- **A paid line is deleted** from `debts.md` by who pays it.

### To close

1. The reviewer of `research/quality-review.md` reads the result against its own findings.
2. The lead: build, every test, nightly tests, the cost against `main` measured again.
3. The final QA (Opus) tests the whole by hand again, with breakpoints, file tabs, sizes and the
   drag. It approves before P6 starts.
4. P6, then a cold merge review of the whole branch, `docs/arch/` and `docs/reuse/` made true,
   `herd task done`.

### Decided for the lines that needed the human (he may overrule any)

- **A stand-in's own plumbing call** (`connect`) is no stop of a paused run: P5a.
- **What a start returned** is shown up to ten times the size a variable is: P4a.
- **`a future` and `Runtime`** stay as the page words them: the record knows no more. Line closed.
- **The library's own tables** stay listed only where a program declares no schema. Line closed.
- **A call of a function a context holds** stays untold: it is the runtime's own. Line closed.

## Wave 1

## P4a · A build that records

The runtime's observer, `design-observer.md`. Goes on from its branch, where D5, D6 and D14 are done.

- **Observer:** E1, E2, E3, E7, D8, Q1-b; a wait on a timer tells its future's id; with an observer, a
  log record carries its fields as the record shows values.
- **Record in the toolchain:** a mark of its own for a recording build (`variables` is one no more);
  which entries show a frame decided once; `shown.ts` exhaustive; `readBack` clearing what it holds
  whatever was told; a start's result at its own, larger limits.
- **Names:** one of the two `inDeclaredOrder` renamed.
- **Owns:** `src/runtime`, `src/codegen`, `src/compiler`, `src/definition`, `src/stdlib`, `src/hosting`,
  `dependency-layers.mjs`; in `src/playground` the runner's binding, import lines, and E7's readers.

**Done when** lint refuses an import of `runtime/run/**` from the playground, shown by a test of the
rule; a test runs a recording build with no observer and finds no recorder made and nothing
collected; instructions per await, commit and native call are within noise of `main`; two timers of
one instant tell two ids; the recording tests and sweep pass.

## P1c · Session core

The small mechanisms, one each (`design-session.md`).

- `Pending` (D9), `LastKept` (D16, and the page's logs held to the log's own bound), the killed
  runner guarded once (D1); a killed runner settles its `loaded`, so a start asked while it loads
  is refused or goes on in the newest build, never lost.
- A command sent before a server was ever reached is refused (`http-transport.ts`); the protocol's
  version (Q4-a).
- **Owns:** `session/runner-link.ts`, `session/run/context-calls.ts`, `session/event-log.ts`,
  `runner/connected-stand-ins.ts`, `page/http-transport.ts`, `page/held/projection.ts`,
  `playground/web/session/worker-transport.ts`, `src/foundation/structures`.

**Done when** each mechanism has one home and no second copy is found; tests show a start asked while
the runner loads and a build is made, a command to a server never reached, and every asked thing
settled when its other side is lost.

## P5e · Panels against their artboards

The panels and the kit.

- One scoped list and one call row, both the kit's (D11, D12); what is in scope decided once, in the
  package, the fixture's panels too; `resultOf` and `refusalOf` with the panels' use of them (Q4-b);
  `thrownMessage` from the package, no `String(error)`.
- The kit's nits: `draftOf` with no caller goes, a `defaulted` draft can't be misread, `second` and
  capitalising once.
- **A person sees:** Clock's words and its button agree on whether a timer is due; a `Time` reads as a
  date everywhere; Start names a function by the interface's name for it.
- **Owns:** `playground/kit`, `playground/panels` but for the Debugger, `src/playground/testing/fixture`
  panels, `protocol/page-commands.ts`.

**Done when** Calls, To answer, Clock and Logs are written on one list and one row, their tests and
look unchanged but for what is named above, each of which has a test.

## P2b · `ista dev`

- The package says its modules have no import side effects, the page's bundle measured before and
  after; class names found one way, `classes.txt` gone; `Panels` on `DiskReadings`, or why not said
  beside it; the flaky "goes on from the last event" test waiting on what it means.
- **Owns:** `src/cli/commands/dev`, `src/project/files/disk-files.ts`, `page/page-outputs.ts`,
  `playground/build`, `package.json`.

**Done when** the local page's bundle is smaller by what it never used, a panel's and the page's
classes both reach the stylesheet by one reader, and the test passes fifty times in a row under load.

## P1e · The language server off Node

- **Older than the task, and felt in it:** a file added to a linked library is found while `ista dev`
  or an editor runs, and two projects at one root don't share a list (`layoutOf`).
- A program is keyed by what it read of the disk, so no watcher has to remember to say; the editor's
  language configuration has one home the web editor and the extension both read;
  `programInterface` beside what it describes; `ista test` asks the files seam whether a path is a
  folder.
- **Owns:** `src/editor`, `src/project` but for `disk-files.ts`, `playground/web/editor/ista-editor.ts`,
  `.vscode/extensions/ista`, `src/cli/commands/test.ts`, `src/playground/build`.

**Done when** tests add a file to a linked library under a running `ista dev` and an open editor and
import it; the web editor comments a line and indents after a `:`.

## Wave 2

## P4b · The record in the session

The record, `design-session.md`: "Folders", "A statement, when it is over and what it changed".

- The ring in `src/playground/record/` (E6), its windows owning their size and start (Q3-c, Q3-d), one
  walk of a step (D15); a step on from the last one read is not replayed from the window's start
  (Q3-a).
- A statement says the step that ended it; a `case` that binds is a statement; a stack whole at every
  step, also where the program opens its own runtime.
- **A person sees:** the value a `case` binds beside that `case`, which steps and the drag stand on; no
  step with a library's frame alone.
- **Owns:** `protocol/record`, `session/record`, `runner/told-record.ts`,
  `playground/frame/code/line-marks.ts`, `kit/words/recorded.ts`, `src/runtime/run/compiled/recording`,
  and the lowering of a statement's start.

**Done when** the page holds no rule of when a statement is over; a real run read in tests stands on
the arm taken with its binding shown; every step of the shop's and the fixture's records has a stack
down to its start.

## P5a · Moments, states and starts

The session and the protocol, `design-session.md`: "The wire", "Standing and moments", "Who owns a
step", "Pacing".

- `starts-and-contexts.ts` on one map with one way to end (D4, D10, E5), `Failure` once, `Awaited` a
  union, a timer by its id and one rule of those that wait (D2), a moment saying a thing once,
  moments dense, `ownerOf` (D3) and the `ran` stop, `isMain`, a job's call found by its tie and not
  by a scan, a crash told in its order across streams, whether anything imports `StepWay` or
  `refused` against the layers (E6's rest).
- **A person sees:** lines `main` runs for its contexts at the time they ran; a stand-in's own plumbing
  no stop; a `Decimal` in Logs as in Variables.
- **Owns:** `session/run`, `session/session.ts`, `session/pacing`, `session/breakpoints`,
  `session/commands`, `history`, `protocol` but for `record`, `page/held`, `runner` but for
  `told-record.ts` and the stand-ins, `playground/view/awaited`, `view/history/moment-words.ts`,
  `panels/debugger/frames/frame-shown.ts`, `panels/logs`, `panels/clock`.

**Done when** the types refuse a timer with no due time and a moment saying a thing twice; tests read
two timers of one instant apart, a crash's moments in order over two streams, and the steps `main`
runs for a context at their own time.

## P5b · Time shown, timeline, debugger and code

The frame, the views and the web shell.

- What is derived from a view derived once for that view, no marks compared as text; one way to ask
  and let the latest win (D13), a stack asked once a place; `resultOf` in the frame and views (Q4-b);
  `isPlaying` (D7); a refused start worded once; a `BaseSession`'s fields read by one name;
  `retry` and `lost` both required or both optional; `outOfReach` once.
- **A person sees:** no "Stopped" flash after picking an example; the picker named "Example" at 390 px;
  the Debugger speaks of answering calls only where one can be left for the person.
- **Owns:** `playground/frame` but for `line-marks.ts`, `playground/view` but for P5a's files,
  `playground/web`, `playground/local`, `panels/debugger` but for `frame-shown.ts`, `page/transport.ts`,
  `page/view.ts`.

**Done when** one press of a step asks the session for each thing once, counted by a test; the three
changes above each have a test; both shells' browser tests pass.

## P3 · Database plug-in in the ORM example

What a plug-in is given.

- `Base` gives a scratch folder the dev server removes, and the hearing of calls and the latest-only
  publishing every stand-in needs; a Result's sides exported to host halves; `recordingBase.hold`
  refuses what a run refuses; the panel on the kit's list and row; one name for each thing in the
  ORM's plug-in, a panel's `page` resolved against the module declaring it.
- **Owns:** `examples/orm`, `runner/stand-in.ts`, `runner/connected-stand-ins.ts`, `src/playground/testing`,
  `page/result-sides.ts`, `src/hosting/host.ts`, `website/src/playground/hosts`,
  `docs/arch/playground-plugins.md`.

**Done when** the fixture's and the ORM's host halves write no Result, no wrapper of externs and no
temporary path of their own; the plug-in's tests run on both bases with one rule.

## Wave 3

## P2c · Web shell

The tests, which every wave before moved.

- A session's real-time seams, "wait until the view stands" and "an example runs to its end", once
  each, from an entry of the package made for tests, so nothing reaches test kits by path;
  where the shop's 11 s go, measured, and paid if it is one cause; the wait for Run main seen once,
  run a hundred times under load and its cause found or its line closed with that evidence; a
  trace's line terminators read or refused.
- **Owns:** `*.test-kit.ts`, the website's, the shells' and the ORM's browser and slow tests.

**Done when** no test imports a kit of another package by path, and the nightly tier passes five times
in a row.

## Close

## P6 · Debts

What the quality recheck and the final QA leave, each paid or taken to the human as a line of
`docs/work/tracker.md`.

**Done when** `debts.md` holds no open line.

## Merged, nothing left

Their criteria are in `plan-built.md`, under the same headings.

## P0 · Spikes of the unproven seams
## P1a · One program entry, hosts below the CLI
## P1b · Runtime and compiler seams
## P1d · The UI workspace
## P2a · Page kit and built-in panels
## P5c · Names and values as Ista writes them
## P5d · Examples a person can follow
## P5f · The commit says what ran
## P5g · Breakpoints
## P5h · Files, tabs and sizes

Merging: its criteria are `plan-built.md` § P5h.
