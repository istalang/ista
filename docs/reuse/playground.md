---
description: the playground's reusable units — the build of a workspace, the session, the runner, a page's view, a panel's session, and their test kits; read before writing a shell, a transport, a stand-in, a panel or a test of src/playground
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [reuse, playground, session, testing]
---

# Playground

How the parts fit: `docs/arch/playground.md`; a plug-in's contract: `docs/arch/playground-plugins.md`.

## Units

- build a workspace's program for a playground, or get its diagnostics placed → `builtFromWorkspace` (`src/playground/build/workspace-build.ts`)
- make a shell's builds of its workspace's program as its texts change (every module a file with its digest, none made alike the last, a source shown by the build's path) → `ProgramBuilds` (`src/playground/build/program-builds.ts`); never a shell's own digests or skip
- list the functions of a program a person may start, its own alone → `ownStarts` (`src/playground/build/own-starts.ts`); never `interface.starts`, which lists every package's
- read a run's history, every start's and context's in one order → `Viewed.moments` (`src/playground/page/held/projection.ts`), each a `MomentWhat` (`src/playground/protocol/page-events.ts`); its stretches (what set a stream going, its stop, its commit) and the steps a stop owns → `stretchesOf`, `stretchOf`, `stepsOwned`, `momentsOf` (`src/playground/history/stretches.ts`), which a page imports from the package's entry; a moment or a stretch in words → `momentWords`, `stretchWords`, `lineWords` (`playground/view/history/moment-words.ts`)
- write a program's interface from a described compilation → `programInterface` (`src/playground/build/program-interface.ts`), the one `ista build --interface` writes
- write a built program as a module importing nothing → `bareModule` (`src/codegen/build/built-module.ts`); `builtModule` beside it imports the runtime library
- word a clash of two starts' keys → `clashWords` (`src/compiler/compile.ts`)
- hold a playground's builds, run, pacing and events → `Session` (`src/playground/session/session.ts`); give it builds with `made`, its shell's commands as `SessionSeams.shell`
- run a program and its host modules behind a channel → `runner` (`src/playground/runner/runner.ts`); in a worker thread → `threadRunner` (`src/playground/runner/thread-runner.ts`)
- read a host module's `playground` export → `standInOf` (`src/playground/runner/stand-in.ts`); `Base` and `PlaygroundPart` are what a plug-in's author types against
- know which listed host implements an extern → `HostsTogether.implementers` (`src/runtime/host/boundary/host-modules.ts`); word what is wrong with the hosts → `hostProblemWords` there, the sentence of an extern two implement → `repeatedExternWords` (`src/foundation/language/failures/host-problems.ts`)
- name who ran something, a start or a context, and compare two → `RanBy`, `sameRan` (`src/playground/protocol/ran-by.ts`); never a bare name
- index the protocol's tables → `EventOf` (`src/playground/protocol/page-events.ts`), `CommandOf` (`src/playground/protocol/page-commands.ts`); never `Extract` spelled again
- check a value against a schema of a program's interface → `schemaCheck` (`src/definition/formats/schema-check.ts`), the one reader; an answer to an extern, or the arguments of a call into a context, before the program gets them → `inputChecksOf` (`src/playground/build/input-check.ts`): the session checks answers, the runner a call's arguments as it takes the turn; a start's the runtime refuses itself, which fails that start
- turn the runtime's values, times, timers and names into the protocol's → `src/playground/runner/told.ts` (`forPage`, `timerTold`, `callerOf`; a run's name, `RunNamed`, as a `RanBy` → `ranBy`, the one converter); a wait's time, or a recorded future's cause's, in milliseconds → `timeTold` (`src/playground/protocol/time-told.ts`), the one function for both; nothing above the runner converts, but for the statement record, whose events cross as the run told them and are read by the session (`src/playground/session/record/`), since a run tells millions and a page reads a screen
- put a playground in a page → `createPlayground` with `Frame` (`playground/web/create-playground.tsx`), its two workers' bodies `serveSession` (`playground/web/session/session-host.ts`) and `serveRunner` (`playground/web/runner-host.ts`); hold one with no frame → `webShell` (`playground/web/web-shell.ts`)
- reach a session in a worker → `workerTransport` (`playground/web/session/worker-transport.ts`); answer one in a worker, or pair the two sides in a test → `sessionDispatch` (`playground/web/session/session-dispatch.ts`)
- hold a runner wherever it runs (a thread, a worker, a pair), a killed one saying nothing → `runnerAt` (`src/playground/runner/runner-handle.ts`); never the killed flag again
- build one program of a workspace holding several, its starts, externs and constants its own → `programRootedAt` (`src/playground/build/rooted-program.ts`), the same program back where it already is the whole
- build a page's program as its session does, the editor's one document alone or among the files its example gives (`Example.files`: a manifest, other modules, a linked library) → `pageProgram` (`playground/web/session/page-program.ts`); an example as a page first builds it, with its host modules → `exampleBuild` beside it
- tell a runner whose each host module of an example is, the program's own or a linked package's (`Example.linked`) → `hostsOf` (`playground/web/examples/examples.ts`)
- hold a value a page shows, for `useSyncExternalStore` → `stored` (`src/playground/page/store.ts`), which a `View` is
- find what a bundle holds at an address → `heldAt`, `BundledModules` (`playground/web/held-modules.ts`); import a runner's host modules from one → `bundleImport` (`playground/web/runner-host.ts`)
- name a std module's document or ask its text from a client that is no VS Code's → `isStdDocument`, `stdSourceMethod` (`src/editor/lsp/std-documents.ts`), the entry `@istalang/ista/language-client`
- give a runner its bundle's host modules instead of the platform's import → `ModuleImport`, `platformImport` (`src/runtime/host/boundary/module-import.ts`), `runner`'s second argument; address a host module of the root package → `rootHost` (`src/runtime/host/boundary/host-modules.ts`)
- hear the version of each document a language server wrote → `DocumentsHeard` (`src/editor/lsp/server.ts`), `serveLanguage`'s third argument; wait for one → `documentVersions` (`playground/web/session/document-versions.ts`)
- apply a document's changes as a client sent them, ranges or whole → `changedText` (`src/editor/lsp/document-changes.ts`); a range to a span → `spanOfRange` (`src/editor/lsp/locations.ts`)
- reach a session from a page or a test → `sessionTransport` (`src/playground/page/session-transport.ts`), any `Transport` (`src/playground/page/transport.ts`)
- name the program a build is of to a person → `programName` (`src/playground/build/program-name.ts`); never `interface.program`, the build's hash
- read a run as it stood at the place a page looks at (logs, calls, starts, contexts, timers, clock, stand-ins) → `runThere` (`src/playground/page/held/run-there.ts`); never a filter by time or by moment of a panel's own; how a start or a context stood from a moment → that moment's `stood`, the session's telling, never worked out from its `what`
- read a session as a page does → `viewOf` (`src/playground/page/view.ts`); fold events yourself → `projected` (`src/playground/page/held/projection.ts`); never a second fold
- give a panel or its `report` its `session` → `panelSessionOf` (`src/playground/page/panel-session.ts`)
- show a source read-only with an editor's colours → `sourceShown` (`src/playground/build/source-shown.ts`)
- reach `ista dev`'s server from a page → `httpTransport` (`src/playground/page/http-transport.ts`); it reconnects and closes while hidden by itself, and tells the view while its session is lost (`Viewed.lost`, `view.retry`), which the frame alone says
- spell an address of `ista dev`'s server, a panel's key, or a line of its events → `localAddresses`, `panelKey`, `panelOfPath`, `eventLine`, `eventsRead` (`src/playground/page/local-addresses.ts`); never an address written out
- locate the program a command line names without reporting → `entryLocation` (`src/cli/compile-entry.ts`); `entryFileOf` reports over it
- make a workspace read its files anew → `Workspace.filesChanged` (`src/editor/language-service/workspace.ts`)
- write or read what the page's build tells `ista dev` → `writtenPageOutputs`, `readPageOutputs`, `pageFiles` (`src/playground/page/page-outputs.ts`)
- test a host half with no run → `recordingBase`, `recordingCall` (`src/playground/testing/recording-base.ts`); a panel or its `report` with no page → `recordingSession` (`src/playground/testing/recording-session.ts`)
- read the two sides of a `Result` in a program's interface, or build its JSON → `resultSidesOf`, `successOf`, `failureOf` (`src/playground/page/result-sides.ts`)
- bind a session to React → `usePlayground`, over a view its page's entry made (`playground/kit/session/use-playground.ts`)
- draw a page around a session → `Frame` (`playground/frame/frame.tsx`), which asks what the page's own source must have answered first as its one message (`SourceQuestion`, there); the page `ista dev` serves → `LocalPage` (`playground/local/local-page.tsx`)
- build a panel from the page's own blocks → `playground/kit/blocks/` (`Panel`, `Button`, `Badge`, `Pill`, `Segmented`, `Card`, `Empty`, `ErrorBox`, `List`, `Item`, `Table`, `Fold`, `Row`, `TextInput`, `Labelled`); never a button, a text field or a panel's head and scroll box styled again
- ask a person for one value or several of types of the interface, kept by the page, with a refusal said in it → `Form` (`playground/kit/form/form.tsx`), the page's one form; a field inside another → `ValueFields` with `emptyDraft`, its parts (a line of text, a choice, an indent) → `TextValue`, `Chosen`, `Nested` (`playground/kit/form/field-parts.tsx`), a struct's or a variant's field, left to its default or begun empty → `fieldDraft` (`playground/kit/form/draft.ts`), `draftOf`, `filled` (`playground/kit/form/draft.ts`)
- a struct's and a variant's field names in the order declared, and things put in that order → `declaredFieldNames`, `variantName`, `inDeclaredOrder` (`src/compiler/program/declared-fields.ts`); a named type's own name off the text a Definition names it by → `ownName`, `declaredName` (`src/definition/keys/type-names.ts`); never a regex over a type's key of your own
- read an interface's schema as its shape → `shapeOf` (`src/definition/formats/interface-shape.ts`), the one reader of the dialect, for the package and a page alike, a named type's type arguments among it (`typeArguments`, never read off its key); of a shape read, a variant's fields → `variantFields`, the schema of a list's item at a place → `itemSchema`, there too; never a search of `variants` or a test of `tuple` of your own
- write a value as Ista writes it → `written`, `writtenValue` (`playground/kit/words/values.ts`), or read a call's JSON with every whole number exact → `decoded` (same file); a value of the statement record → `recordedWords` (`playground/kit/words/recorded.ts`), with `futureWords` (`playground/view/awaited/awaited.ts`) for how a future it holds stands; both read a value into the one written tree, `writtenTree` and `recordedTree`, whose one printer is `wordsOf`, with `shortWords` for a value in a name (`playground/kit/words/written.ts`); never a third writer, and never a rule of how a value reads outside that file
- name the files the page can show, a build's errors' among them before any build works → `filesNamed` (`playground/kit/words/sites.ts`)
- name what is awaited, bare (`askManager`, `timer`, a context's name) → `awaitedWords` (`playground/view/awaited/awaited-words.ts`); a time, a span, in the person's own zone, and a time a person types → `playground/kit/words/times.ts` (`dayAndTime`, `span`, `timeTyped`), never a `Date` getter in a panel; who ran something → `ranWords`, a context's own name beside it → `contextOwnName` (`playground/kit/words/names.ts`); a host module → `hostName`, `hostWords` (`playground/kit/words/hosts.ts`); a function by the name its author wrote, a block as `block in f` → `functionName`, the module a key is of → `modulePath` (`src/definition/keys/function-names.ts`, from `@istalang/ista/playground`), the one reader of a key's spelling, the runtime's messages' too; a start's module and declared name are its interface's (`start.module`, `start.name`), never read off its key; a source line as a link names it → `siteWords`, `lineWords` (`playground/kit/words/sites.ts`); whose a library's module is → `libraryWords`, whose a file of the build is where it is a library's → `libraryOfFile` (`playground/kit/words/library-words.ts`)
- step as a debugger does → the `stepTo` command, its rule `stepLanded` (`src/playground/history/stepping.ts`), its place `PlacesStepped` (`src/playground/session/run/places-stepped.ts`), the pace kept playing until something came to be `Pacing.stepUntil` (`src/playground/session/pacing/index.ts`); never a loop of `step` in a page
- know every place of the run a page can look at → the `places` command, held by `usePlaces` (`playground/frame/timeline/places-asked.ts`), its rule `placesOf` (`src/playground/history/places.ts`); draw one, or find the one under a pointer → `laidOut`, `placeNear` (`playground/frame/timeline/columns.ts`); never `step ± 1`, which lands on steps with no line
- the line a moment or a step stands on → `lineStepOf` (`playground/view/history/line-stood.ts`), the one home of "a moment stands on the line its site names"
- read steps of the record looking back → `stepsLooked` (`playground/view/history/steps-read.ts`), which asks a stream's record once; never a `steps` command per place
- show source read only, with marked lines → `SourceView` (`playground/kit/source/source-view.tsx`); colour a kind of token as the design does → `codeTones` (`playground/kit/source/code-tones.ts`), never a second table
- read the frame's theme in what stands inside it → `useTheme` (`playground/frame/layout.ts`)
- keep what a person set on the page across a panel's unmounting → `usePageState` (`playground/kit/page-state.ts`), set from what is held (`(held) => …`) once an answer comes back; never component state for it. A choice made by hand that holds until the page is led elsewhere (a line gone to, the item a panel was opened at) → `useChosenUntil`, there; never two states kept in step by an effect. A part of it for code of another author → `PageStateScope`
- ask the session something by a key and hold the answer → `useAsked` (`playground/kit/session/use-asked.ts`)
- link a row to its source line and to what ran it, and say how many more the selection leaves out → `SiteLink`, `CallLink` (a call, by the person's line that led to it), `RanLink`, `Elsewhere` (`playground/kit/blocks/links.tsx`), over `Linked`, which every panel's session is (`PageSession`), a plug-in's and a built-in's alike; never a link or a count written in a panel
- read what the selection covers of a list, and count the rest → `scopeOf`, `scoped` (`playground/kit/session/scope.ts`), the kit's, so a plug-in's panel counts as the built-in ones do
- read or do in a built-in panel what the plug-in contract names (the interface, the item it was opened at, a start, a selection, a source line) → `session.manifest`, `.item`, `.start`, `.select`, `.openSource`, the `PageSession` every panel gets (`src/playground/page/panel-session.ts`), never off `session.there` or `session.now` a second way; send a command whose only answer worth showing is a refusal → `tell`, or `saying` for one already sent (`playground/view/base-session.ts`)
- read how the build stands → `buildStanding`, `errorsOf` (`playground/view/build.ts`); how the run stands, how it ended, → `isEnded`, `runEnd`, `endedWords` (`playground/view/run.ts`); what refuses every start → `startRefusal`, `refusalWords` (`playground/view/start-refusal.ts`)
- list what a run started as a tree, and say how each stands → `ranTree`, `standingWords` (in a list: `awaiting, ended`, `at its last save`), `stateWord`, `standingState` (a glyph's), `hasRan` (`playground/view/ran.ts`), what a list of them says showing nothing → `nothingShown`, there; look one up → `standingOf` (`playground/kit/words/names.ts`)
- say how a call stands while nobody's answer reached the program (crashed, let go, answered and held, never answered, nobody yet), a timer due and held, a paused run, a replay → `callStanding`, `DUE_HELD` (`playground/panels/shared/standing-words.ts`), a wait's own timer → `timerOf` (`playground/view/timers.ts`), `PAUSED`, and whether the pace can be set, `canPace` (`playground/view/pace.ts`), `REPLAY` (`playground/view/history/position.ts`); never the words again in a panel
- read the run in a built-in panel → `session.there`, the view as it stood at the place looked at (`viewedThere`, `src/playground/page/held/run-there.ts`); `session.now` is the present, for the frame around the panels and for what is done now; whether the run was over there → `isOverThere`, `endedThere` (`playground/view/base-session.ts`), whether the person can answer a call → `waitsNow` (`playground/view/calls.ts`), whether the page looks back → `session.looksBack`
- draw a call as a row, wherever it is listed → `CallRow` (`playground/panels/shared/call-row.tsx`)
- read the timers waiting, the calls left for the person and those the person answered, a replay → `timersOf` (`playground/view/timers.ts`), `openCalls`, `answeredCalls` (`playground/view/calls.ts`), the position looked at → `viewed.position`, `lookedAt` (`playground/view/history/position.ts`); look at a place → `lookBack` there, which pauses a playing program, and at the present → `session.look(undefined)`; the selection follows by itself (`src/playground/page/view.ts`), never select beside looking; read steps of a record as they are needed, which may have gaps, and the lines among them → `stepsRead` (`playground/view/history/steps-read.ts`), `linesOf`, `lineStoodOn` (`src/playground/history/lines.ts`); the stack at a place → `useStoodPlace`, `useStack` (`playground/view/history/stack-asked.ts`)
- mark the lines of code as the page looks at them, and follow the line stood on, wherever code is shown → `useCodeLooked`, `marksIn` (`playground/view/history/code-looked.ts`, `line-marks.ts`), at the present by `standingLine` (`src/playground/history/looking.ts`), drawn by `drawnAs` (`playground/kit/source/line-mark.ts`), which mutes the run's marks of a build older than the code and never a build's error; whose the Tab key is in the page's editor → `tabPassesUntilEdited` (`playground/web/editor/tab-key.ts`); never a reading of the record of a panel's own
- say what is awaited, a wait's or a future's → `Awaited` (`src/playground/protocol/awaited.ts`), made by `StartsAndContexts.awaited` (`src/playground/session/run/starts-and-contexts.ts`); never a second shape or conversion
- name the stream of a start's or a context's statement record → `streamOf` (`src/playground/protocol/ran-by.ts`); never the string spelled again
- read a trace's text as the lines it names → `traceLines`, written by `frameLine` (`src/runtime/run/compiled/traces/trace-lines.ts`); a page gets them read, in a standing's `error.trace`; never a second reader of the format
- read a build's numbers in the record as names and places → `recordNamesOf` (`src/playground/build/record-names.ts`), which also holds each struct's and variant's fields in the order declared (`FieldNames.declared`), `functionName`, `variableName`, `statementSite` (`src/playground/session/record/named.ts`); a run's value as a page reads it → `readValue` (`src/playground/session/record/shown-values.ts`)
- keep the last steps of a stream, the person's and the others' each to a size, with the calls' state before them → `StreamSteps` (`src/playground/protocol/record/stream-steps.ts`), told whole and taken by another → `state`, `stands`; apply what a run told to the calls as they stand → `applied` (`src/playground/protocol/record/calls-held.ts`), keep what dropped steps did to them → `lose`, `lostEvents` (`src/playground/protocol/record/calls-lost.ts`); tell a runner's record to its session, bounded however fast the run tells → `toldRecord` (`src/playground/runner/told-record.ts`), never a `send` per event or per stretch; a session's streams, read as `steps` and `variables` answer → `StatementRecord` (`src/playground/session/record/statement-record.ts`)
- render the statement record's answers with no run → `stepsFixture`, `variablesFixture` (`src/playground/testing/record-fixtures.ts`)

## Test kits

- force a page's state by telling a session's events, and read what the page sent → `scripted` (`playground/kit/scripted.test-kit.ts`)
- one program's run in each state the design draws → `playground/panels/testing/leave.test-kit.ts` (`ready`, `waiting`, `held`, `ended`, `refused`, `builds`)
- render one built-in panel alone → `paneled` (`playground/panels/testing/paneled.test-kit.ts`)
- generate a value of any type the interface can describe, with its schema → `typedValues` (`playground/kit/schema/typed.test-kit.ts`)

- drive a session as a page does, waiting for what stands → `sessionTest` (`src/playground/session/session.test-kit.ts`): `until`, `done`, `startMain`, `ended`, `callIs`, `leftToPerson`, `startIs`, `contextIs`
- build a program a test writes, or the fixture's → `buildOf`, `fixtureBuild`, `program`, `mailHost`, `writtenHost` (`src/playground/testing/fixture.test-kit.ts`)
- run a runner in the test's thread → `pairedRunner` (`src/playground/runner/paired-runner.test-kit.ts`); it shares the thread's modules, so a stand-in is clean only at an address of its own
- serve a session over HTTP in a test and read it as a page → `pageAt`, `asked`, `builtPage`, `fixtureProject`, and the built `ista dev` as a process, `devProcess` (`src/cli/commands/dev/dev.test-kit.ts`)
- open a page of the UI workspace in a real browser, the package served from its sources → `openedPage(path)` (`playground/browser.test-kit.ts`); a frame that lists what a view holds → `StubFrame` (`playground/web/testing/stub-frame.test-kit.tsx`); a page served by anything else, as `ista dev`'s, in the same browser → `browserPage(address)` (same file)
- drive and read the real frame in a browser as a person does, in either shell (a panel by its tab, the mail left for the person and answered, a context selected on its track, the debugger's pill, variables and call stack at a place, the run walked back and on, a step by its button or key, the timeline's line dragged and its marks, an endless loop stopped) → `panel`, `tab`, `tabCounts`, `mailLeftToPerson`, `answeredWithReceipt`, `selected`, `contextStands`, `debuggerShows`, `movedBack`, `movedOn`, `walkedBack`, `walkedOn`, `stepped`, `steppedByKey`, `lineStands`, `marksDrawn` (`playground/frame/frame-driven.test-kit.ts`), `draggedTo`, `draggedSlowly`, `placesStepped` (`playground/frame/line-dragged.test-kit.ts`), `loopStopped` (`playground/frame/loop-stopped.test-kit.ts`); the tests of what the frame must do in both shells, registered by each shell's end-to-end file with how it opens its page → `bothShellsTests` (`playground/frame/both-shells.test-kit.ts`)
- get a project's workspace over texts in memory → `memoryWorkspace` (`src/editor/lsp/memory-workspace.test-kit.ts`)

## One-way rules

- A test of a session waits for what it expects to stand (`until`), never for time to pass: a runner's messages arrive in tasks of their own.
- What a stand-in gives a page (its published state, a command's result) is made plain JSON by the runner (`forPage`, `src/playground/runner/told.ts`); a panel never sees a bigint, and the recording doubles give the same.
- A session's command is answered `done` or `refused` through `src/playground/session/command-answers.ts`, never a thrown error.
- A test of the built `ista dev` as a process is a night's and the build's: `*.slow.nightly.test.ts`.
- Only a `*.slow.test.ts` starts a runner's thread (`src/playground/runner/thread-runner.slow.test.ts`): a thread loads the toolchain anew, which costs seconds.
- A panel reads the view and derives; what it counts on its tab and what it lists are one reading, in a `.ts` beside its component (`playground/panels/*/`).
- What the frame and a panel both read of the view is in `playground/view/`, what only panels share in `playground/panels/shared/`; a panel's folder imports neither another panel's nor the frame's, and the frame imports of `panels/` only `built-in.ts` and `built-in-ids.ts`.
- A tone of the kit is named for what it says (`wait`, `you`, `fail`, `done`, `off`, `mute`), the same in every block, never for its colour.
- A view is made (`viewOf`) and closed by a page's entry, never in a component: making one opens the event stream.
- Run state is the session's; what a person set on the page is page state (`usePageState`); a component's own state is only what dies with it.

- In a page, the editor alone writes the program's text: the session builds what the language server's workspace holds and never writes it (`playground/web/session/session-host.ts`).
- A plug-in's panel takes values from `@istalang/ista/playground/kit` and React alone, both shared with the page; from `@istalang/ista/playground` it takes types only (`import type`). `ista dev` refuses, where it bundles the panel, a value of any module the page does not share of a package it shares (`src/cli/commands/dev/panels.ts`): the whole entry in a panel reads `process` as it loads, and a second React breaks hooks. A value of the package a panel needs is exported by the kit (`counted`, `things`, `untyped`). What its two halves share (the published state's shape, a page size) sits in a module that imports nothing of the host half, as `examples/orm/library/host/playground/shown.ts`.

## Recipes

### Add an event a page reads

1. Add its kind to `EventBody` (`src/playground/protocol/page-events.ts`), carrying the whole of what it tells.
2. Emit it from the part that owns the fact (`src/playground/session/`).
3. If it tells how a thing stands, give it its standing key in `src/playground/session/event-log.ts`.
4. Fold it in `src/playground/page/held/projection.ts`; test it through `sessionTest`.

### Add a command

1. Add it to `Commands` (`src/playground/protocol/page-commands.ts`) with its result.
2. Do it in `Session`'s command table, answering through `done` and `refused`.
