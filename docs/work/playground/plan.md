---
description: what is left of the playground task — the quality refactor and every open debt as one plan, in batches by the files they touch, with their order, owners and criteria — read before starting, reviewing or merging one of its phases
owner: toolchain
status: active
applies_to: playground base
last_verified: 2027-01-01
last_updated: 2027-01-01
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

- **Cut by contract, then by files.** A change of a type and every reader of it is one commit of one
  phase (P5f), alone; what is built on the types then runs in parallel, each phase with folders of
  its own.
- **Each batch reopens the phase that wrote the code,** so its dev pays it. Its section below is
  what it is held to now.
- **A phase starts when those it needs are merged** (`task.yaml` has the same order):

  | Wave | Phases | Needs |
  |---|---|---|
  | 0 | P5h | its merge |
  | 1 | P4a, P1c, P5e, P2b, P1e in parallel | P5h |
  | 2 | P5f, alone in `src/playground` and `playground/` | P4a, P1c, P5e, P1e |
  | 3 | P4b, P5a, P5b, P3 in parallel | P5f; P3 also P2b |
  | 4 | P2c | wave 3 |
  | 5 | P7a, P7b in parallel (the next layout, `design-next.md`) | wave 4, and the final QA's fixes merged |
  | 6 | P8a, P8b, P8c in parallel | P7a, P7b |
  | Close | quality recheck and full test run (done after wave 4, and again after wave 6), final QA after wave 6, P6, merge review | below |

- **Files two phases of a wave share** have one owner; the other adds what is named and no more:

  | File | Owner | Who else, for what |
  |---|---|---|
  | import lines of `src/playground` | the folder's owner | P4a, the moved types; it merges first in wave 1 |
  | `src/playground/entry.ts` | whoever merges first | each phase, its own export lines |
  | `playground/build/program-builds.ts`, `kit/words/library-words.ts` (E7's `whose`) | P1e, P5e | P4a, the field's readers |
  | `session/session.ts`, `protocol/page-events.ts` | P1c in wave 1 | P4a, import lines |
  | `package.json` | P2b | P1e, one export |
  | `dev/panels.ts` | P1e | P2b, the one reader of class names |
  | `history/stepping.ts`, `history/calls-told.ts` | P5a | P4b, `callersOf` in place of `isUnder` and `leadingTo` |
  | `history/stretches.ts` (one memo) | P5a | none: P5b calls it |
  | `playground/frame/code/line-marks.ts` | P4b | none: P5b derives its marks once from outside |

- **Every phase has a reviewer, then QA.** Most batches change structure alone, so QA's work there is
  that nothing a person sees changed; the behaviour changes are named in each section.
- **No full verify in a phase, and no nightly in the task:** a dev runs quick tests, both
  typechecks, lint, and a slow test only by its file when it touched it. The lead alone runs
  `test:full`, three times: when P4a merges, since it changes the lowering, the code generator and the
  recorder under everything after it; after wave 4; and after wave 6. The nightly tier runs outside tasks.
- **Each phase makes true what it changed** in `docs/arch/` and `docs/reuse/`, in its own commits.
- **A finding refused** is said in the phase's report with its reason, and its line goes.
- **A paid line is deleted** from `debts.md` by who pays it.

### To close

1. The reviewer of `research/quality-review.md` reads the result against its own findings.
2. The lead: build, every test (`test:full`, once), the cost against `main` measured again.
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

- **Observer:** E1, E2, E3, E7, D8, Q1-b; a wait on a timer tells its future's id.
- **Record in the toolchain:** a mark of its own for a recording build (`variables` is one no more);
  which entries show a frame decided once; `shown.ts` exhaustive; `readBack` clearing what it holds
  whatever was told; a start's result at its own, larger limits.
- **Names:** one of the two `inDeclaredOrder` renamed.
- **Owns:** `src/runtime`, `src/codegen`, `src/compiler`, `src/definition`, `src/stdlib`, `src/hosting`,
  `dependency-layers.mjs`; in `src/playground` the runner's binding, import lines, and E7's readers.

**Done when** lint refuses an import of `runtime/run/**` from the playground, shown by a test of the
rule; a test runs a recording build with no observer and finds no recorder made and nothing
collected; instructions per native call are at most 0.3% over `main`, per await at most 0.7%, per commit
inside the measurement's own spread (`decisions.md`); two timers of
one instant tell two ids; the recording tests and sweep pass.

## P1c · Session core

The small mechanisms, one each (`design-session.md`).

- `Pending` (D9), `LastKept` (D16, and the page's logs held to the log's own bound), the killed
  runner guarded once (D1); a killed runner settles its `loaded`, so a start asked while it loads
  is refused or goes on in the newest build, never lost.
- A command sent before a server was ever reached is refused (`http-transport.ts`); the protocol's
  version (Q4-a).
- **Owns:** `session/session.ts`, `protocol/page-events.ts` (`Hello`), `session/runner-link.ts`,
  `session/run/context-calls.ts`, `session/event-log.ts`,
  `runner/connected-stand-ins.ts`, `page/http-transport.ts`, `page/held/projection.ts`,
  `playground/web/session/worker-transport.ts`, `src/foundation/structures`.

**Done when** each mechanism has one home and no second copy is found; tests show a start asked while
the runner loads and a build is made, a command to a server never reached, and every asked thing
settled when its other side is lost.

## P5e · Panels against their artboards

The panels and the kit.

- One scoped list and one call row, both the kit's (D11, D12); what is in scope decided once, in the
  package, the fixture's panels too; `resultOf` and `refusalOf` with the panels' use of them (Q4-b);
  `thrownMessage` from the package, no `String(error)` in a panel or the kit.
- The kit's nits: `draftOf` with no caller goes, a `defaulted` draft can't be misread, `second` and
  capitalising once.
- **A person sees:** Clock's words and its button agree on whether a timer is due; a `Time` reads as a
  date everywhere, a struct with no name by its fields as a `struct{…}`; Start names a function by the interface's name for it.
- **Owns:** `playground/kit`, `playground/panels` but for the Debugger, `src/playground/testing/fixture`
  panels, `protocol/page-commands.ts`.

**Done when** Calls, To answer, Clock and Logs are written on one list and one row, their tests and
look unchanged but for what is named above, each of which has a test.

## P2b · `ista dev`

- The package says its modules have no import side effects, the page's bundle measured before and
  after; class names found one way, `classes.txt` gone; the flaky "goes on from the last event" test
  waiting on what it means.
- **Owns:** `src/cli/commands/dev` but for P1e's two files, `src/playground/page/page-outputs.ts`,
  `playground/build`, `package.json`.

**Done when** the local page's bundle is smaller by what it never used, a panel's and the page's
classes both reach the stylesheet by one reader, and the test passes fifty times in a row under load.

## P1e · The language server off Node

- **One rule of "still as it was read".** The files seam says it: `ProjectFiles` gives, with what it
  read, whether that still holds (`readings()`: `isCurrent()`), by the disk's stamps and settled
  tick on disk, by the texts themselves in memory. A program, a package's list of files
  (`layoutOf`) and a panel's bundle are each kept while their readings are current, so
  `filesChanged` goes and no watcher says what is stale; the client's file watch only asks for a
  pass, since the server publishes diagnostics after an edit alone. What was looked for and not
  found is a reading too, or a file newly added stays missing.
- **A person sees:** a file added to a linked library, or changed outside the editor, is found while
  `ista dev` or an editor runs; two projects at one root don't share a list; the web editor knows
  comments and indentation, from the one configuration the extension reads.
- `programInterface` beside `DescribedBuild`; `ista test` asks the seam whether a path is a folder.
- **Refused:** Q2-a and Q2-b. `package-files.ts` hashes bytes and links as the disk holds them, so a
  seam's list over other bytes would lie; a document's examples are already checked from text with
  no files (`checkExamples`).
- **Owns:** `src/editor`, `src/project`, `src/cli/commands/test.ts`, `dev/panels.ts` and
  `dev/project-builds.ts` of `src/cli/commands`, `playground/web/session/page-program.ts`,
  `playground/web/editor/ista-editor.ts`, `.vscode/extensions/ista`, `src/playground/build`, and
  `src/compiler/program` for the one move.

**Done when** tests, with nothing told of which file changed: add a file to a linked library under a
running `ista dev` and an open editor and import it, and change a file outside the editor and read
its new diagnostics; the same rule is tested over memory; the web editor comments a line and indents
after a `:`.

## Wave 2

## P5f · The commit says what ran

The types of `design-session.md`, and every reader of them, with no behaviour changed. Alone, so
that nothing after it meets a moving type.

- First commit, moves alone: the ring to `src/playground/record/` (E6), `StepWay`, `refused` and
  `standInStatesKept` to their homes.
- Then a commit each: `Awaited` a union; `Failure` once, the runner reading a trace and a site
  (E5); `MomentWhat` saying a thing once; `isMain`; a wait's timer by its id; moments dense;
  `AppRequest` from `Turn`. `ran` and `over` are declared, and told by the phases that build them.
- `contracts.md` rewritten to these types: what the wire is now, its history gone.
- **Owns:** `src/playground` and `playground/`, whole.

**Done when** every test passes with only fixtures' shapes changed; the types refuse a timer with no
due time and a moment saying a thing twice; the layers refuse `protocol/` importing `history/`,
`session/` or `page/`.

## Wave 3

## P4b · The record in the session

`design-session.md`: "A statement, when it is over and what it changed", "The logs' values".

- The ring's windows owning their size and start (Q3-c, Q3-d); one walk of a step (D15), one up a
  chain of callers; a step on from the last one read not replayed from the window's start (Q3-a).
- `over` told; a `case` that binds a statement of its own; a stack whole at every step, also where the
  program opens its own runtime; a log's fields read off the record.
- **A person sees:** the value a `case` binds beside that `case`, which steps and the drag stand on; no
  step with a library's frame alone; what a function's last statement wrote; a `Decimal` in Logs as
  in Variables.
- **Owns:** `src/playground/record`, `session/record` but for `timers-set.ts`,
  `runner/told-record.ts`, `playground/frame/code/line-marks.ts`, `kit/words/recorded.ts`,
  `panels/logs`, `src/runtime/run/compiled/recording`, and the lowering of a statement's start.

**Done when** the page holds no rule of when a statement is over; a real run read in tests stands on
the arm taken with its binding shown; every step of the shop's and the fixture's records has a stack
down to its start; a test each for a last statement's value and a log's `Decimal`.

## P5a · Moments, states and starts

`design-session.md`: "Standing and moments", "Who owns a step", "Pacing". In two parts, the first
with no test changed.

- **Structure:** starts and contexts on one map with one way to end (D4, D10), `end` one fact; one
  `ownerOf` (D3), one choice of the wait stood on, one rule of the timers that wait (D2); a job's
  call found by its tie, open calls counted and not scanned at each pace; `stretchesOf` derived
  once for its moments.
- **Behaviour, what a person sees:** lines `main` runs for its contexts at the time they ran (`ran`);
  a crash told in its order across streams; a stand-in's own plumbing no stop; two timers of one
  instant each with its own line.
- **Owns:** `session/run`, `session/session.ts`, `session/pacing`, `session/breakpoints`,
  `session/commands`, `session/record/timers-set.ts`, `history`, `page/held`, `runner` but for
  `told-record.ts` and the stand-ins, `panels/debugger/frames/frame-shown.ts`, `panels/clock`.

**Done when** `ownerOf`, the wait stood on and the waiting timers are each one function with every
former copy gone; and a test each: the steps `main` runs for a context at their own time; a crash's
moments in order over two streams; a paused run that passes `connect` with no step ending there;
two timers of one instant shown with a line each and fired together.

## P5b · Time shown, timeline, debugger and code

The frame, the views and the web shell.

- What is derived from a view derived once for that view (its marks, from outside `line-marks.ts`), no
  marks compared as text; no `String(error)`; one way to ask
  and let the latest win (D13), a stack asked once a place; `resultOf` in the frame and views (Q4-b);
  `isPlaying` (D7); a refused start worded once; a `BaseSession`'s fields read by one name;
  `retry` and `lost` both required or both optional; `outOfReach` once.
- **A person sees:** no "Stopped" flash after picking an example; the picker named "Example" at 390 px;
  the Debugger speaks of answering calls only where one can be left for the person.
- **Owns:** `playground/frame` but for `line-marks.ts`, `playground/view`, `playground/web`,
  `playground/local`, `panels/debugger` but for `frame-shown.ts`, `page/transport.ts`,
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

## Wave 4

## P2c · Web shell

The tests, which every wave before moved.

- A session's real-time seams, "wait until the view stands" and "an example runs to its end", once
  each, from an entry of the package made for tests, so nothing reaches test kits by path;
  where the shop's 11 s go, measured, and paid if it is one cause; the wait for Run main seen once,
  run a hundred times under load and its cause found or its line closed with that evidence; a
  trace's line terminators read or refused.
- **Owns:** `*.test-kit.ts`, the website's, the shells' and the ORM's browser and slow tests.

**Done when** no test imports a playground kit that can ship by path (the rest listed for one tracker
line, `decisions.md`).

## The next layout (waves 5 and 6)

The human's new design, after wave 4: `design-next/` is the drawing, `design-next.md` the state built.
Each phase is built and examined against the drawing's own files, read again from the canvas first.
Each has a reviewer, then a QA by hand in a browser; no suite beyond quick tests of what is touched,
and a browser test (`*.nightly.test.ts`) a phase rewrote is run once, by its file, by that phase.
After wave 6 the lead runs `test:full` once more and the quality reviewer reads the diff of the two waves.

| File | Owner | Who else, for what |
|---|---|---|
| `playground/frame/**` but P7b's | P7a | P7b: the `stayedBehind` line of `frame.tsx`, the timeline's Stop, the dot of `code/tabs.tsx`. P8b: the clock button's module, mounted where P7a left its place |
| `frame/header.tsx`, `frame/message/`, `web/web-shell.ts`, `web/session/session-host.ts`, `web/editor/breakpoints/breakpoints-in-editor.ts`, `build/program-builds.ts`, `view/build.ts`, `src/playground/protocol/`, `session/builds.ts` and `session/session.ts` (`made`, `#start`; `build` refused while a run lives) for the build, `kit/words/sites.ts` (`mayHaveMoved`), the "No errors" words of `frame/code/code-pane.tsx`, the standing's lines of `panels/debugger/{debugger.tsx,status.ts}`, `src/cli/commands/dev/`, `docs/arch/playground.md` § Builds, `contracts.md` §3 | P7b | none |
| `frame-driven.test-kit.ts`, `both-shells.test-kit.ts` | P7a | P7b, a kit file of its own; wave 6, what is theirs after P7a's merge |
| `PanelHead` without `about` at every caller, the texts `trust` (`frame.tsx`) and `PLAYS` (`run-controls.tsx`), the run buttons moved to `view/pace/` | P7a | none: done before wave 6 splits |
| `playground/panels/{start,debugger,calls,answer}`, the kit's `Fold` and section | P8a | P8b: the Clock opener's line of `debugger/contexts.tsx`. P8c: the filter line of `calls/calls-made.ts` |
| `panels/built-in.ts`, `built-in-ids.ts` | each its own line | P8a deletes `answer`, P8b deletes `clock` |
| `playground/panels/clock`, the clock button | P8b | none |
| `examples/orm/**`, `playground/panels/logs`, `CallWords` and its readers, the run's order number (`protocol/page-events.ts`, `session/run/`) | P8c | none |

## P7a · The frame without a right panel

- **Scope:** `design-next.md` § The page, § Where a panel stands: it says so itself (the whole
  contract: every `place`, `open` with an item, built-ins declared as plug-ins are), § The run buttons,
  twice (the module and its keys; the Debugger's mount is P8a's). The bottom panel's one bar with
  Timeline and Logs. `about` gone from `PanelHead` and its callers, `trust` and `PLAYS` deleted. The dock and `Side` deleted, with every test of them rewritten to the new
  places. The database panel, as it is, declared `{ at: 'main' }` and opened from a stand-in section
  of the frame's tests, so every place is exercised before wave 6.
- **Owns:** `playground/frame/**` (but P7b's files), `panels/built-in*.ts`, the kit's panel contract,
  `src/playground/runner/stand-ins/` and `protocol/` for `place`, `docs/arch/playground-plugins.md`, `contracts.md` §6.

**Done when** at 1440, 1100, 800 and 390 px the page has the drawing's regions and sizes
(`next.css`: 48, 272, the bars' heights), no panel is reachable only through a right panel, every
`session.open` caller lands on its panel's new place, no module names the dock or a side, and a test
plug-in with one panel at each `place` (its own icon, under Files, bottom, main with two items)
is drawn at each with no line of the frame naming it.

## P7b · One top button

- **Scope:** `design-next.md` § One top button, and which build is in use: the whole of it, what it deletes included. Its first commit is the standing's names and the `build` command in `contracts.md` §3.
- **Owns:** as the table says.

**Done when** in the web page and under `ista dev`: an edit (and a file changed on disk) builds
nothing and turns the button to Build with the badge's words; Build builds and runs nothing; a
running program, an endless loop included, shows Stop through an edit; after Stop what was held
stays, marked ended, and the next start is clean; text put back reads as built; a margin press builds
nothing; and no offered build, Switch or Stay is left in the sources.

## P8a · Start, Debugger and Calls as sections

- **Scope:** `design-next.md` § Sections, and words removed; To answer inside Calls with its count on
  the icon; the run buttons mounted in the Debugger's header.
- **Owns:** as the table says.

**Done when** the three panels match `NextLeft.dc.html` and `NextDebug.dc.html` at 272 px (words,
order, counts, collapsing), no `answer` panel or id is left, and none of the spec's four texts is
in the sources.

## P8b · Clock on the timeline

- **Scope:** `design-next.md` § Clock, on the timeline; the Clock panel and its id deleted, its
  openers pointed at the menu; `debts.md` R4 and R5, which are the clock's.
- **Owns:** as the table says.

**Done when** each menu item moves the clock as the Clock panel's control did, a due timer's mark
moves the clock to it, a move cut by a breakpoint says so, and no `clock` panel or id is left.
The bottom bar is one row at 1440, 1100, 800 and 390 px: what does not fit scrolls sideways in it.

## P8c · Databases in the main area, statements in Logs

- **Scope:** `design-next.md` § The database plug-in and § A call shown as a line of Logs.
- **Owns:** as the table says. It runs once, by file, each browser test it rewrote.

**Done when** the shop example, in the web page and under `ista dev`, matches
`NextDatabase.dc.html`: the database listed under Files, opening as a tab on Schema, a table's rows
by its tab or from the schema; its statements are lines of Logs in order, a failed one red, and
none is listed in Calls. Logs' filter and Clear stand in the bottom bar (`InBar`), not under it.

## P9 · A job's work on its context's track

Asked by the human after wave 8 (`research/delegate-tracks.md`): what a context delegates is drawn as
`main` running to the end, while `main` stands at its await.

A delegated job is a run of its own in what the runtime's observer hears (`{ kind: 'job', instance,
job }`, its attempt included): its steps, its waits and its logs are the job's, told from where the
job begins to where it ends. The session's `RanBy` has the job as a third case; the timeline draws a
job's stretches on its context's row, in the live look, and a start's line breaks where it awaits a
context. What only the shared stream made needed goes with it: the `ran` moment, `callerOf`'s special
case, `Calls.#byJobs`, a start's end placed at its wait. A job served for a function started by hand
is on its context's track too. `design-next.md § A job's work` is the contract.

**Done when** in the shop, `main`'s track runs to line 20 of `playground.ista` and awaits from there
to the answer, no step of a job is `main`'s (the stack at `purchase.ista:29` ends at its `delegate`),
and every job's stretch is on `purchase`'s row; two contexts served by one start have their jobs
apart, each on its own row; a job's log says its context; a job run again after a withdrawn call is
one row's two stretches, not one; `Moments` has no `ran` kind.

## P10 · ista dev edits and saves files

The human reversed the earlier ruling that `ista dev`'s page writes no file (`decisions.md`).
Built to `design-next.md` § Editing and saving. Own worktree, beside P9's reopening: it touches
the source area and the dev server, not the timeline. Reviewer and QA both: it writes the
person's disk.

Done when:

- In `ista dev` a project file opens in the same editor the web shell uses (one editor, its
  language-server client), editable; a library's and the std's files stay read only.
- An edited file shows as unsaved on its tab and in the files tree; Cmd/Ctrl+S (one frame
  command, each shell giving its save) writes it to disk and the mark goes; the browser's own
  save dialog never opens. In the web shell the same key keeps the code as it is already kept.
- The dev server writes only a file it listed as the project's own: a path outside the
  project, a library's, a std's or one it never listed is refused, with tests over hostile
  paths (`..`, absolute, symlink out of the project).
- A file changed on disk while unedited in the page is taken in as before; while edited, the
  page's text is kept and the page says the disk's changed, offering to load it.
- Saving builds nothing: building stays the top button's.

## P11 · Start moves to the top button

The designer's page "Run menu" (`design-run/`, its `RunSpec.dc.html` first; `design-next.md`
§ Start from the top button). Own worktree, beside P10: it touches the top bar, the side bar's
icons and the Start section, not the source area. Reviewer: yes (a panel removed, a dialog and
a list added). QA: the final QA's, on the rebuilt pages.

Done when:

- The Start icon and its panel are gone; the icon bar is Files, Debugger, Calls. Nothing of the
  Start section is left behind unused.
- An arrow joined to the right of the top button, each with its own border as `run.css` draws
  them, opens the list of functions that can be started, each with its parameters; `main` is
  not in it. Escape or a press outside closes it.
- Pressing a function opens the dialog: its name, one field per parameter with its type (a
  struct: one per field), Cancel and Start. It is the Start panel's form, the same fields and
  checks moved, not a second one; a wrong value is marked on its field and the dialog stays
  open; what was typed is there the next time; no parameters reads "No parameters".
- The arrow by the button's state: Build, dimmed; Run main, the function starts a new run;
  Stop, the function joins the running program.
- The Calls icon is an inbox (what needs the person), from the product's own icon set.
- At every width the frame supports the button, its arrow, the list and the dialog are in
  sight and usable.

## P12 · Timeline filter by path

The designer's page "Timeline filter" (`design-filter/`, its `FilterSpec.dc.html` first;
`design-next.md` § What the timeline shows). Own worktree, beside P10 and P11: it touches the
timeline's bar, its model and stepping, not the top bar or the source area. Reviewer: yes (one
rule replaces two, and stepping reads it). QA: the final QA's, on the rebuilt pages.

Done when:

- One button, left of the zoom slider, takes the place of the checkboxes Step into libraries
  and Hide returned; its dropdown opens upwards, right edges aligned, and closes on Escape or a
  press outside.
- The dropdown is one tree of the paths the program uses. Its top items are not a fixed three:
  they are the roots the project's `package.ista` and its mappings give, as the compiler
  already reads them (the designer's `/pkg`, `/lib`, `/std` are one project's), all alike: an
  arrow opens a path, a tick shows or hides it with everything under it, a dash means partly
  shown and a press on it shows all. At first only the project's own code is ticked and every
  top item is closed. Hide returned sits below the tree and works as before.
- The button names the top items shown, also when only a part is; none reads "Nothing".
- One answer, "is this path shown", decides both what the step buttons enter and what the
  timeline draws: no step of a hidden path is on the timeline, and Step into, over, out, back
  and Next context pass over them. A breakpoint in a hidden path still stops.
- A lane whose function lies in a hidden path is not drawn, so with only the project's own code ticked no
  other root's call has a lane. Where its caller's lane waited on it there is no gap: the
  caller's line is continuous, and no column of the timeline is left empty by hidden steps.
- The choice is kept across a reload, as the zoom is. Nothing of the two checkboxes or of a
  second "is it a library" rule is left behind.
- At every width the frame supports the button and its dropdown are in sight and usable.

## P13 · Steps within a line

`research/sub-line-stepping.md` (the sizing, read first); `design-next.md` § Steps within a
line. Own worktree. It reaches below the playground: codegen's recording, the recorder and the
debug sites. Reviewer: yes. QA: the final QA's, on the rebuilt pages.

Done when:

- A step is a statement or a call written in it, no longer a line: on `foo(bar(1), baz(2))`
  Step over stops at `bar(1)`, then `baz(2)`, then `foo(…)`, in the order they run; on
  `x.map(…).filter(…)` at `map`, then `filter`; two statements on one line are two steps.
- Step over passes a call at once, a lambda handed to it included: `xs.map { it + 1 }` is one
  step however many items. Step into enters the callee, or the lambda's body when the call
  runs it. Step out and Step back follow the same places, backwards too.
- A call with a trailing lambda marks all of it, the lambda's block and every line of it
  included (`try { … }` is such a call, and `xs.map { … }` over several lines), so the mark
  shows what Step over will pass. Step into on it, the callee's path hidden by the timeline's
  filter (the std's `try`), lands directly on the block's first step, never inside the callee
  and never past the block. Tests name these cases: `try { … }` over several lines, marked
  whole, Step over past it, Step into with `/std` hidden into its block, and with `/std` shown
  into `try`'s own code first.
- An operator with no written call (`a + b`) is no step of its own.
- The editor marks the portion standing on: the statement, or the call alone (in a chain its
  name and arguments, not its receiver), over the whole-line mark, which stays. A step whose
  position is not known falls back to its line.
- A recorded call carries where it was written; the debug sites keep a span's end. No new
  event per operator, and a build that does not record is byte for byte what it was.
- Breakpoints stay by line and stop at the line's first step. The timeline, the filter by path
  and Next context work over the finer places unchanged.
- One rule says whether two steps are the same place, in one home; nothing compares lines
  beside it.

## P14 · Step into a new context, and Step back to where a step began

The human's words of 2027-01-01 (`decisions.md` has the reading of them). Own worktree, after
P13's last reopening is merged. Reviewer: yes. QA: the final QA's, on the rebuilt pages.

Done when:

- Step into, at a step that makes a new context (a job, a delegate, a `once`, any context the
  step starts), stands at the new context's first step and selects that context, live and
  looking back. Step over stays in the context it was in. Step out is as built.
- The Next context button is gone, its key and every word of it too; nothing else of the
  debugger's controls moves.
- Step back undoes a step forward: after Step over, Step into or Step out took the person from
  a place to another, Step back stands exactly at the place they began, its context selected,
  however much later the other place happened and whatever ran between. With no step before it
  (a place clicked, dragged to, or reached by Play), Step back goes to the place Step over
  would have come from. It is disabled only where no such place is kept.
- A property says it over generated programs and over the examples' runs: from every place a
  step forward leaves, that step then Step back is the place it began; and a walk of steps
  forward followed by as many steps back passes the same places in reverse. Named cases beside
  it: a step over an `await` that returns much later, over a delegate, over a job another
  context runs, into a new context, out of a callee, and across a path the filter hides.
- One home decides where each step goes, forward and back; no second rule for the past.

## P15 · The step's lines in the editor

`design-edit/` (`EditSpec.dc.html` first). Own worktree. Reviewer: no, QA: no (a restyle; the
human looks, and the final QA's round covers it).

Done when the editor, while debugging, is the artboards' in both themes: no dashed border; every
line holding a piece of the step has the line's background over its full width and unmuted
code; the step's portion has its own background on top, starting on a first line where the
step's code starts, on every later line at the line's very beginning, ending with the text,
with the corners of `editor-debugging.css`; the light theme's editor is `#f4f6f8`. The cursor's
line, line numbers, muted code elsewhere, values beside a line and type hints stay as built.

## P16 · Who started a lane

`design-edit/` (`LaneSpec.dc.html` first). Own worktree. Reviewer: yes. QA: the final QA's.

Done when:

- A lane another lane's code started is tied to it by the dotted line of the artboards: from
  the parent at the step that started it, down, round a corner, to where the lane begins; and
  from its return mark up to where the parent goes on with the result, only once the parent
  has gone on with it.
- A lane started on its own has no line, sits at the list's top level, and ties its own
  children the same way.
- Where a line passes a lane it does not belong to, that lane has the artboard's gap; none
  where that lane has ended or not begun.
- A parent hidden by the filter or by Hide returned: the lane is tied to its nearest shown
  ancestor. One function says a lane's shown parent, tested over hidden chains.
- Lanes, marks, the cursor, the toolbar, row height and colours stay as built.
- Who made a context names the job that made it, not its track alone: `Commit.parent` is a
  `Ran`, so a context one of two live jobs made is tied to that job's lane with no guess
  (added 2027-01-01, `decisions.md`).

## P17 · Step back into

The opposite of Step into, as Step back is of Step over. Own worktree. Reviewer: yes. QA: the
final QA's.

Done when:

- A button, first of the step buttons, with Step into's icon turned as Step back's is Step
  over's, and a key beside Step into's as Step back's is beside Step over's.
- From a place where something returned (a call, a block, a job or another context whose
  result this line goes on with), it goes to the last place inside what returned: the other
  lane is stood on when it ran on one. Hidden paths are never stood on (`linesStoppedOn`).
- Where nothing returned here, it is Step back.
- Step into, then Step back into's opposite holds as a property over the examples: after
  Step back into from a place P onto Q, Step out (or Step over at Q's end) comes back to P.
- Disabled exactly where Step back is.

## P18 · Toolbar words, the clock with no run, the bottom panel's key

Small changes; no reviewer, no QA (the final QA's round covers them). Own worktree.

Done when:

- The timeline toolbar's words say the action alone: "awaiting askManager", never the
  function and line before it.
- With no run (nothing started), "Move the clock" is disabled as the other buttons are and
  no time is drawn after it.
- Control+` opens and closes the bottom panel, in both shells.

## P19 · No place that changes nothing

`research/steps-that-change-nothing.md` lists the four situations. After P17: the same units.
Own worktree. Reviewer: yes. QA: the final QA's.

Done when:

- A delegated extern's answer and its job's return are one place, the return (situation 1).
- Step back never lands twice on the same words of one line with nothing between (situation
  2): the cause is found and fixed where places are made, not skipped by the button.
- A context's save is no place: it stays a mark on the timeline (situation 3).
- An answer followed by the same line awaiting another stays two places (situation 4).
- A property over the examples, the ORM shop included: no two consecutive places, by any
  Step button or the timeline's arrows, are equal in line and words, lane, variables, call
  stack and what is awaited.
- Step back still returns exactly to where each forward step began (P14's property).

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
## P5g · Breakpoints
## P5h · Files, tabs and sizes

Merging: its criteria are `plan-built.md` § P5h.
