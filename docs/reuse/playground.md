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

How the parts fit: `docs/arch/playground.md`.

## Units

- build a workspace's program for a playground, or get its diagnostics placed → `builtFromWorkspace` (`src/playground/build/workspace-build.ts`)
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
- turn the runtime's values, times, timers and names into the protocol's → `src/playground/runner/told.ts` (`forPage`, `timerTold`, `callerOf`, `makerTold`); nothing above the runner converts, but for the statement record, whose events cross as the run told them and are read by the session (`src/playground/session/record/`), since a run tells millions and a page reads a screen
- reach a session from a page or a test → `sessionTransport` (`src/playground/page/session-transport.ts`), any `Transport` (`src/playground/page/transport.ts`)
- read a session as a page does → `viewOf` (`src/playground/page/view.ts`); fold events yourself → `projected` (`src/playground/page/projection.ts`); never a second fold
- give a panel or its `report` its `session` → `panelSessionOf` (`src/playground/page/panel-session.ts`)
- show a source read-only with an editor's colours → `sourceShown` (`src/playground/build/source-shown.ts`)
- reach `ista dev`'s server from a page → `httpTransport` (`src/playground/page/http-transport.ts`); it reconnects and closes while hidden by itself
- spell an address of `ista dev`'s server, a panel's key, or a line of its events → `localAddresses`, `panelKey`, `panelOfPath`, `eventLine`, `eventsRead` (`src/playground/page/local-addresses.ts`); never an address written out
- locate the program a command line names without reporting → `entryLocation` (`src/cli/compile-entry.ts`); `entryFileOf` reports over it
- make a workspace read its files anew → `Workspace.filesChanged` (`src/editor/language-service/workspace.ts`)
- write or read what the page's build tells `ista dev` → `writtenPageOutputs`, `readPageOutputs`, `pageFiles` (`src/playground/page/page-outputs.ts`)
- test a host half with no run → `recordingBase`, `recordingCall` (`src/playground/testing/recording-base.ts`); a panel or its `report` with no page → `recordingSession` (`src/playground/testing/recording-session.ts`)
- say what is awaited, a wait's or a future's → `Awaited` (`src/playground/protocol/awaited.ts`), made by `StartsAndContexts.awaited` (`src/playground/session/run/starts-and-contexts.ts`); never a second shape or conversion
- name a stream of the statement record → `streamOf` (`src/playground/protocol/ran-by.ts`); never the string spelled again
- read a build's numbers in the record as names and places → `recordNamesOf` (`src/playground/build/record-names.ts`), `functionName`, `variableName`, `statementSite` (`src/playground/session/record/named.ts`); a run's value as a page reads it → `readValue` (`src/playground/session/record/shown-values.ts`)
- keep the last steps of a stream with the calls' state before them → `StreamSteps` (`src/playground/session/record/stream-steps.ts`); a session's streams, read as `steps` and `variables` answer → `StatementRecord` (`src/playground/session/record/statement-record.ts`)
- render the statement record's answers with no run → `stepsFixture`, `variablesFixture` (`src/playground/testing/record-fixtures.ts`)

## Test kits

- drive a session as a page does, waiting for what stands → `sessionTest` (`src/playground/session/session.test-kit.ts`): `until`, `done`, `startMain`, `ended`, `callIs`, `leftToPerson`, `startIs`, `contextIs`
- build a program a test writes, or the fixture's → `buildOf`, `fixtureBuild`, `program`, `mailHost`, `writtenHost` (`src/playground/testing/fixture.test-kit.ts`)
- run a runner in the test's thread → `pairedRunner` (`src/playground/runner/paired-runner.test-kit.ts`); it shares the thread's modules, so a stand-in is clean only at an address of its own
- serve a session over HTTP in a test and read it as a page → `pageAt`, `asked`, `builtPage`, `fixtureProject`, and the built `ista dev` as a process, `devProcess` (`src/cli/commands/dev/dev.test-kit.ts`)
- get a project's workspace over texts in memory → `memoryWorkspace` (`src/editor/lsp/memory-workspace.test-kit.ts`)

## One-way rules

- A test of a session waits for what it expects to stand (`until`), never for time to pass: a runner's messages arrive in tasks of their own.
- What a stand-in gives a page (its published state, a command's result) is made plain JSON by the runner (`forPage`, `src/playground/runner/told.ts`); a panel never sees a bigint, and the recording doubles give the same.
- A session's command is answered `done` or `refused` through `src/playground/session/command-answers.ts`, never a thrown error.
- A test of the built `ista dev` as a process is a night's and the build's: `*.slow.nightly.test.ts`.
- Only a `*.slow.test.ts` starts a runner's thread (`src/playground/runner/thread-runner.slow.test.ts`): a thread loads the toolchain anew, which costs seconds.

## Recipes

### Add an event a page reads

1. Add its kind to `EventBody` (`src/playground/protocol/page-events.ts`), carrying the whole of what it tells.
2. Emit it from the part that owns the fact (`src/playground/session/`).
3. If it tells how a thing stands, give it its standing key in `src/playground/session/event-log.ts`.
4. Fold it in `src/playground/page/projection.ts`; test it through `sessionTest`.

### Add a command

1. Add it to `Commands` (`src/playground/protocol/page-commands.ts`) with its result.
2. Do it in `Session`'s command table, answering through `done` and `refused`.
