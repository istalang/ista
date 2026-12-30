---
description: every open debt and quality finding of the playground checked against the code on 2026-12-31 by three read-only scouts — whether it still holds, the files a fix touches, its size and what it overlaps; read before starting a batch of plan.md
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, debts, research]
---

# Footprints of the open debts and findings

Raw reports, as the scouts gave them. Code read: P5h's branch at 508f187aac or just before it.

# Scout: toolchain, `ista dev` and tests

All 25 lines under the four headings are reported below. I read code in `/Users/arash/Projects/istalang/.work/playground--p5h` and ran nothing, so HOLDS means by reading.

- **Stale copy:** `playground--p5h/docs/work/playground/debts.md` is older (dated 12-30, with ticked boxes). `quality-review.md` exists only in the `playground` worktree.
- **Paths:** they are relative to `/Users/arash/Projects/istalang/.work/playground--p5h/`. "QR" means a `quality-review.md` finding.

## Older than this task

**1. "a linked package's list of files is kept until…"** HOLDS
- Evidence: `src/editor/lsp/project-loader.ts:layoutOf` has `if (kept?.texts === texts) return kept.packages;`, keyed by `sideRunner`, then root. `layoutTextsOf` reads only the manifest and lockfile.
- Code: `project-loader.ts`; probably `src/project/packages/layout-reading.ts`.
- Tests: `src/editor/lsp/project-loader.test.ts`, `vendored-documents.test.ts`.
- Size: M.
- Importers: `layoutOf` is private. `editorView` has 3 (`served-projects.ts`, `locations.ts`, `cli/commands/dev/project-builds.ts`).
- Related: none found.

## Toolchain

**2. "`testModulesOf`… takes the files seam"** HOLDS
- Evidence: `src/cli/commands/test.ts:173-175` calls `statSync(resolve(cwd, path), …)`, then `files.sourcesIn(...)`.
- Code: `test.ts`, `src/project/project-files.ts`, `src/project/files/disk-files.ts`, `memory-files.ts`.
- Tests: `src/cli/commands/test.test.ts`.
- Size: S.
- Importers: `testModulesOf` is private. 17 non-test files in `src` mention `ProjectFiles`.
- Related: QR §2 is about this seam, with no finding on this spot.

**3. "`Workspace.filesChanged` replaces the open texts' map…"** HOLDS
- Evidence: `workspace.ts:82` does `this.#open = new Map(this.#open)`. Its only callers are `cli/commands/dev/project-builds.ts:90` and `playground/web/session/page-program.ts:57`. A grep for `didChangeWatchedFiles` in `src` and the VS Code extension's `src` found nothing.
- Code: `src/editor/language-service/workspace.ts`; `src/editor/lsp/server.ts`, `served-projects.ts`, `project-loader.ts`.
- Tests: `workspace.test.ts`, `served-projects.test.ts`, `memory-server.test.ts`.
- Size: M.
- Importers: `Workspace` is imported or typed by `served-projects`, `locations`, `project-loader`, and `playground/build/{program-builds,workspace-build,source-shown}`.
- Related: QR Q2-c; debts line 18 (`Panels`/`DiskReadings`).

**4. "the editor has no language configuration…"** HOLDS
- Evidence: `setLanguageConfiguration` is not found in `playground/`. The only home is `.vscode/extensions/ista/language-configuration.json`.
- Code: that JSON, `package.json` (export), a new home under `src/editor/`, `playground/web/editor/ista-editor.ts`.
- Tests: none found for the configuration.
- Size: M.
- Importers: `ista-editor.ts` is imported by `editor-marks.ts` and `shown-file.ts`.
- Related: none found.

**5. "`programInterface` sits in `src/playground/build/`…"** HOLDS
- Evidence: `src/playground/build/program-interface.ts` (47 lines) imports the type `DescribedBuild` from `compiler/compile.ts:206`.
- Code: that file, `workspace-build.ts`, `src/cli/commands/build.ts`.
- Tests: `src/cli/echoing.test-kit.ts`, `program-interface-constants.test.ts`.
- Size: M, mostly the move.
- Importers: 4 (2 non-test, 2 test).
- Related: none found.

**6. "the interface's `$ref` spelling has three homes"** HOLDS
- Evidence: `interface-shape.ts:76` has `const refPrefix = '#/$defs/'`. `json-schemas.ts:180` writes `` `#/$defs/${pointerToken(name)}` ``. `json-schema-arbitrary.test-kit.ts:29` does `.replace('#/$defs/', '')`.
- Code: `src/definition/formats/interface-shape.ts`, `…/program-interface/json-schemas.ts`, `constant-export.ts`.
- Tests: `src/cli/json-schema-arbitrary.test-kit.ts`.
- Size: S.
- Importers: `pointerToken` has 1 (`constant-export`); `refPrefix` is private.
- Related: QR D6.

**7. "a recording build is known by `variables` being present"** HOLDS
- Evidence: `definition/tables/functions.ts:165` has `entry.written === true && entry.variables !== undefined`. `codegen/instructions/recording.ts:37` uses `some(isToldByStatement)`.
- Code: `functions.ts`, `codegen/instructions/recording.ts`, `codegen/program-debug.ts`, `definition/validation/index.ts`, `playground/build/record-names.ts`, and the lowering that writes the mark (`compiler/lowering/code/code-entry.ts`).
- Tests: not found by grep.
- Size: M.
- Importers: `isToldByStatement` has 4.
- Related: QR Q1-c, Q1-a.

**8. "`Recording.readBack` returns before clearing `#calls`…"** HOLDS as written; the effect is UNCLEAR
- Evidence: `recording.ts:115-119` has `if (this.#told === 0) return;` before `#endedSinceSave = []`.
- Code: `src/runtime/run/compiled/recording/recording.ts`.
- Tests: `recording.test.ts` in the same folder.
- Size: S.
- Importers: `recording.ts` is imported by `recorder.ts` and `recordings.ts`.
- Related: QR E3 and E4 are about the recorder, not this method.

**9. "in a real record a library frame whose caller was unwound first…"** HOLDS
- Evidence: `protocol/record/calls-held.ts:chainFrom` stops where `frames.get(held.parent)` is gone, and `applied` deletes on `return`/`unwound`. The debt's path `session/record/stream-steps.ts` has moved to `protocol/record/stream-steps.ts`.
- Code: either `src/runtime/run/compiled/recording/recorder.ts` (`settled`, `#unwind`), or `calls-held.ts`, `stream-steps.ts` and the page's Debugger.
- Tests: `stream-steps.test.ts`, `library-code.test.ts`, `playground/panels/debugger/real-run.test.ts`.
- Size: M.
- Importers: no symbol moves.
- Related: debts line 10 (`Runtime.open`), line 31 (ring in `protocol/`); QR E6.

**10. "in a program that opens its `Runtime` itself…"** HOLDS
- Evidence: the same `chainFrom` rule, with `stdlib/runtime/runtime.ista:120` `Runtime.open` returning. `stack-at-lines.test.ts` covers only the program using `runtimeImport`.
- Code: `runtime.ista`, `recorder.ts` (`#begin`, `#caller`), possibly `calls-held.ts`.
- Tests: `src/playground/session/record/stack-at-lines.test.ts`.
- Size: M.
- Related: line 9.

**11. "what a function's last statement wrote is told with its `return`…"** UNCLEAR
- Evidence: `history/lines.ts` says every call end is passed over. But `playground/frame/code/line-marks.ts:statementsOver` closes a statement at any non-`call` step, a `return` included. So a later place whose steps include that return should show the value.
- Code: `line-marks.ts`, `src/playground/history/{lines,stepping}.ts`.
- Tests: `line-marks.test.ts`, `marks-real-run.test.ts`.
- Size: S to M.
- Related: line 14.

**12. "a value a `case` binds is written beside its `await select`"** HOLDS
- Evidence: `definition/instructions/recording.ts` has only `statement`, with no site for a binding. `lowering/flow/statement-starts.ts` emits it at each `StatementStart` alone.
- Code: `checker/surface/flow/flow-ir.ts`, `lowering/flow/statement-starts.ts`, `definition/instructions/recording.ts`, `codegen/instructions/recording.ts`, `runtime/…/recorder.ts` and `events.ts`.
- Tests: `recorded-writes-and-values.test.ts`, `line-marks.test.ts`.
- Size: M to L.
- Related: line 14; QR D14 (same codegen file).

**13. "a start's stream goes on recording steps while it stands `awaited`"** HOLDS
- Evidence: `session/run/places-stepped.ts:104-105` takes as owner the first moment of the stream with `moment.step >= step`.
- Code: `places-stepped.ts`, `history/stretches.ts`, `session/breakpoints/hits.ts`, `session/run/moments.ts`.
- Tests: `stretches.test.ts`, `hits.test.ts`, `session/places.test.ts`, `stepping.test.ts`. The debt's `walk-real-run.test.ts` was not found.
- Size: M.
- Related: QR D3; debts Session lines on moments and "the wait a stream stands on".

**14. "the record tells what a statement changed whole…"** HOLDS
- Evidence: `playground/frame/code/line-marks.ts:statementsOver` still infers "over" from the next non-`call` step. The debt's `view/history/` path has moved.
- Code: `line-marks.ts`, `runtime/…/recording/{recorder,events}.ts`, `codegen/instructions/recording.ts`, `protocol/record/{stream-steps,calls-held,record-protocol}.ts`, `session/record/statement-record.ts`.
- Tests: `line-marks.test.ts`, `recording.test.ts`, `stream-steps.test.ts`, `statement-record.test.ts`.
- Size: L.
- Importers: `statementsOver` is private; `lookedMarks` has 1 (`code-looked.ts`).
- Related: lines 11 and 12; QR D15.

**15. "a `Decimal` among a log's fields reads quoted"** HOLDS
- Evidence: `stdlib/log/log.ista:57` calls `write(…, json.encode(fields))`. `playground/runner/told.ts:34` does `encodeJson(fields ?? null)`. `playground/panels/logs/logs.tsx:51` uses `writtenValue(value, untyped)`.
- Code: `log.ista`, `runtime/natives/run-capabilities.ts`, `runtime/instance-state.ts`, `playground/runner/told.ts`, `protocol/{runner/runner-told,page-events}.ts`, `session/run/run-kept.ts`, `panels/logs/logs.tsx`.
- Tests: `logs.test.tsx`, `session/event-log.test.ts`.
- Size: L, or M if `log.ista`'s signature holds.
- Importers: 21 non-test files mention `LogRecord`.
- Related: debts The page line `Time{value: …}`; QR E7 (`LogRecord.instance`).

## `ista dev`

**16. "the local page's bundle carries the whole of `/playground`"** HOLDS (the 1.2 MB was not re-measured)
- Evidence: `sideEffects` is not found in `package.json`, and `./playground` is one entry.
- Code: `package.json`. For a separate page entry: `src/playground/entry.ts`, a new entry file, `tsdown.config.ts`, and the importers.
- Tests: none found.
- Size: S for the declaration, L for a new entry.
- Importers: 102 non-`.test` files in `playground/` and `examples/` import from `@istalang/ista/playground`.
- Related: debts line 33 (no light entry for hosts and panels).

**17. "the page's class names reach `ista dev` two ways"** HOLDS
- Evidence: `panels.ts:54` `candidatesOf`; `page-outputs.ts:42` `classes: 'classes.txt'`.
- Code: `src/playground/page/page-outputs.ts`, `panels.ts`, `playground/build/page-outputs.ts`, `playground/vite.config.ts`.
- Tests: `page-outputs.test.ts`, `panels.test.ts`, `dev.test-kit.ts`, `playground-server.test.ts`.
- Size: M.
- Importers: `PageOutputs.classes` is read by `panels.ts`.
- Related: none found.

**18. "`Panels` keeps a bundle while every file it read keeps its stamp"** HOLDS
- Evidence: `panels.ts:changed` compares `diskStamp(file) !== stamp` with no settled-tick rule, unlike `DiskReadings.read` (`settledMilliseconds`).
- Code: `panels.ts`, `src/project/files/disk-files.ts`.
- Tests: `panels.test.ts`, `disk-files.test.ts`.
- Size: M, or S for the comment alone.
- Importers: `DiskReadings` has 1 (a test); `Panels` has 2 non-test (`dev-playground`, `playground-server`).
- Related: line 3; QR Q2-c.

**19. "the scratch file of… `sqlite/playground.ts` stays"** HOLDS
- Evidence: `examples/orm/library/host/sqlite/playground.ts` uses `join(tmpdir(), …process.pid.db)` and calls `rmSync` only at load. `Base` (`runner/stand-in.ts:20`) has no scratch folder.
- Code: that host file, `stand-in.ts`, `runner/connected-stand-ins.ts`, `runner/runner.ts`, `testing/recording-base.ts`, `cli/commands/dev/dev-playground.ts`.
- Tests: `sqlite/playground.test.ts`, `testing/recording.test.ts`, `dev-playground.test.ts`.
- Size: M.
- Importers: `Base` is imported by 3 files in `src/playground` and 3 ORM files (`database.ts`, `database.test-kit.ts`, `discovered.ts`).
- Related: debts Session line `recordingBase.hold`.

## Tests

**20. "`website/src/playground/examples.test.ts` reaches the session's test kits"** HOLDS
- Evidence: lines 12-13 import `../../../src/playground/runner/paired-runner.test-kit.ts` and `…/session.test-kit.ts`. `testing/entry.ts` exports neither.
- Code: `src/playground/testing/entry.ts`, `package.json`, the two kits.
- Tests: `examples.test.ts`, `examples/orm/page/shop-example.slow.test.ts`, `playground/kit/words/two-readers.test.ts`.
- Size: M.
- Importers: 21 import lines for `sessionTest`, 7 for `pairedRunner`; outside `src` there are 3 files.
- Related: line 22.

**21. "the shop's one run takes 11 s"** UNCLEAR on the time; the workaround HOLDS
- Evidence: `shop-example.slow.test.ts` has its own `ended` promise because `session.test-kit.ts` sets `patience = 10_000`.
- Code: not located; the cause is unmeasured. The suspect is `session/record/statement-record.ts`.
- Tests: `shop-example.slow.test.ts`.
- Size: unknown.
- Related: QR Q3-a.

**22. "a session's real-time seams are spelled in…"** HOLDS
- Seams: `every`/`realNow` appear in `dev-playground.ts:70`, `session-host.ts:91` and `thread-runner.slow.test.ts` (`watching`).
- Waits: `until` is written in both `session.test-kit.ts` and `dev.test-kit.ts:112`. The ORM nightly test uses `vi.waitFor` at line 54.
- Path import: `database.nightly.test.ts:9` still reaches `page-program.ts` by path.
- Code: `dev-playground.ts`, `session-host.ts`.
- Tests: the files above, plus `examples.test.ts` and `shop-example.slow.test.ts`.
- Size: M.
- Related: line 20.

**23. "`playground-server.test.ts` 'goes on from the last event…'"** UNCLEAR (flakiness not run)
- Evidence: the test is unchanged in shape at line 67 and still waits through `page.until` on real time.
- Code: none non-test.
- Tests: `playground-server.test.ts`, `dev.test-kit.ts`.
- Size: S.
- Related: line 22.

**24. "`web-shell.nightly.test.ts` 'opens the example picked last…'"** PAID in code (stability not run)
- Evidence: lines 159-161 say "the code follows once the example opened, so it is waited for", then `.view-lines … 'rounds' … waitFor()`. The latest commit on those lines is `c098ac8539`.
- Code: none.
- Tests: that file.
- Size: none.
- Related: none found.

**25. "`dev-page.slow.nightly.test.ts`, 'keeps every past moment drawn…'"** UNCLEAR
- Evidence: the test now lives in `playground/frame/both-shells.test-kit.ts:227`, shared with the web shell. The cause of the Run main wait is unknown.
- Code: not found.
- Tests: `both-shells.test-kit.ts`, `playground/frame/frame-driven.test-kit.ts`, `dev-page.slow.nightly.test.ts`.
- Size: unknown.
- Related: none found.

# Scout: session and protocol

**Scope.** Code read is `/Users/arash/Projects/istalang/.work/playground--p5h` (HEAD e93359226d, plus an uncommitted edit to `playground/frame/both-shells.test-kit.ts` that is not mine). Nothing was run or changed.

**Path keys**, all relative to that root:
- `P/` = `src/playground/`
- `W/` = `playground/`
- `O/` = `examples/orm/`

The debts "Session and protocol" section has 14 lines, labelled S1 to S14 in file order. The line counts are my estimates.

**Importers.** `W/`, `O/` and `website/` reach `src/playground` through package exports, so "sym" counts below are files importing that symbol by name. Path counts are from a basename grep. `website/` imported none of the symbols I searched.

## Debts, "Session and protocol"

**S1 "the page reads two facts out of a start's name"**: HOLDS for `main`, PAID for the number.
- `P/session/session.ts`:256 has `const name = isMain ? 'main' : `${function_}#${live.starts}``; `'main'` is also at :354 and :372.
- `W/view/run.ts`:46 has `const mainStart = 'main'` (`run-words.ts` is not found). `W/kit/words/names.ts`:24 has `MAIN = 'main'`.
- The number is now counted by order (`numberAmong`); no regex found.
- Files: `P/protocol/page-events.ts` (if a field is added), `P/session/run/starts-and-contexts.ts`, `P/session/session.ts`, `W/view/run.ts`, `W/kit/words/names.ts`. Tests: `W/kit/words/names.test.ts`, `P/session/starting.test.ts`.
- Size S. Related: S4 and E7 (same files).

**S2 "stream-steps.ts is a stateful ring"**: HOLDS, moved to `P/protocol/record/stream-steps.ts`.
- `class StreamSteps` with `get state(): StreamState` exposes `Step[]` and the `Frames` maps. `P/protocol/runner/runner-told.ts` carries `recordStands.state: StreamState`.
- Files: the five ring files (`stream-steps`, `step-window`, `future-causes`, `calls-held`, `calls-lost`, all in `P/protocol/record/`), `runner-told.ts`, `runner-turns.ts`, `P/runner/told-record.ts`, `P/session/record/{statement-record,timers-set}.ts`, `P/session/run/run-kept.ts`, `contracts.md`. Check `dependency-layers.mjs`.
- Tests: `P/protocol/record/stream-steps.test.ts`, `P/runner/told-record.test.ts`.
- Path importers of `stream-steps`: src/playground 6 non-test and 2 test; others 0.
- Size M to L (mostly moves). Related: E6 (same), Q3-c, Q3-d, D16.

**S3 "Awaited is a kind with four optionals"**: HOLDS.
- `P/protocol/awaited.ts`: `kind: 'timer'|…|'other'; until?; instance?; call?; standIn?`.
- Files: `awaited.ts`, `P/session/run/starts-and-contexts.ts` (`awaited()`), `P/page/held/run-there.ts` (`timersOf`), `P/history/person-awaited.ts`, `P/session/record/{shown-values,statement-record,timers-set}.ts`, `P/session/run/moments.ts`, `P/protocol/{page-events,record/record-protocol}.ts`, `W/view/awaited/`, `W/frame/code/code-looked.ts`, `W/panels/debugger/frames/frames.tsx`, `contracts.md` §3.
- Tests: `W/view/awaited/awaited.test.ts`, `W/panels/debugger/{context-futures,real-run}.test.ts`, `P/session/run/moments.test.ts`.
- Importers: src/playground 10 non-test and 1 test by path. Sym `Awaited`: W 1. Sym `WaitShown`: W 2.
- Size M. Related: D2, S13, S14, D10.

**S4 "failure pair { message, trace } declared four times"**: HOLDS.
- `runner-told.ts` `StartEnd.failed` and `ContextState.panicked`; `page-events.ts` `RunEnd.panicked` and `Standing.error`.
- Two converters: `starts-and-contexts.ts` `failed()`, and `session.ts` `#mainFailed`, which passes the raw text.
- `runner-told.ts`:86 `AppRequest` repeats the `start` and `call` of `runner-turns.ts` `Turn`, and `session.ts` does `runner.link.turn(told.request)`.
- Files: `runner-told.ts`, `runner-turns.ts`, `page-events.ts`, `starts-and-contexts.ts`, `session.ts`, `P/runner/{told,runner,connected-stand-ins}.ts`. Tests: `run-life.test.ts`, `app-requests.test.ts`.
- Sym `RunEnd`: src/playground 3, W 4. Sym `Standing`: src/playground 5, W 3.
- Size M. Related: E5 (removes `RunEnd.panicked.trace`), D10.

**S5 "Calls.madeByJob finds a job's open call by findLast"**: HOLDS.
- `P/session/run/calls.ts` `madeByJob`: `[...this.#calls.values()].findLast(…)`.
- `anyOpen` and `allEnded` spread and scan all calls. `anyOpen` is read in `P/session/pacing/index.ts` `pace()`.
- Files: `calls.ts`, `starts-and-contexts.ts`, `pacing/index.ts`, maybe `runner-told.ts` or `waits` if the wait carries the call. Tests: `run/calls.test.ts`, `pacing/pacing.test.ts`.
- Path importers: `run-kept`, `starts-and-contexts`.
- Size M. Related: D4, D9.

**S6 "the page's fold appends every save and log for good"**: HOLDS.
- `P/page/held/projection.ts` has `logs: [...held.logs, event]`, `withMoment` copying the array, and `withEntry` doing `new Map(map)`.
- `P/session/event-log.ts` caps at `passingKeptByDefault = 10_000`.
- "save" means the moment of kind saved, and moments are held for the run's life in both places. The cap only concerns logs.
- Files: `projection.ts`, `event-log.ts` (constant), perhaps `protocol/page-events.ts`. Tests: `P/page/view.test.ts`, `event-log.test.ts`.
- Path importers of projection: src/playground 3 non-test and 2 test.
- Size S. Related: D16, S12.

**S7 "recordingBase.hold takes any call"**: HOLDS.
- `P/testing/recording-base.ts` `hold` does `held.push(call)`.
- `P/runner/connected-stand-ins.ts` `baseOf.hold` throws on no number or `!externs.waits(call)`.
- Files: both, plus perhaps `P/runner/watched-externs.ts`. Tests: `P/testing/recording.test.ts`, `P/runner/stand-in.test.ts`, `O/library/host/playground/database.test.ts`.
- Sym `recordingBase`: src/playground 2, O 3.
- Size S. Related: D9 (same `connected-stand-ins.ts`), S8.

**S8 "a host half and a panel have no light entry"**: HOLDS.
- `_type: 'Ok'` is written in `P/testing/fixture/host/mail.ts`:56, `O/library/host/database.ts`:21-25 and `website/src/playground/hosts/{shop,people}.ts`.
- `successOf`/`failureOf` in `P/page/result-sides.ts` are exported only by `P/entry.ts`. Sym users: W 3 files; O's 2 hits are its own `failureOf`.
- `kind === 'done'` unwraps are in `W/view/history/{steps-read,stack-asked}.ts`, `W/frame/code/reading/use-margin.ts`, `W/kit/scripted.test-kit.ts` and `O/.../database-panel.tsx`:113, among other `done` checks.
- `String(error)` is in `W/panels/clock/clock.tsx`, `W/kit/form/form.tsx`, `W/frame/timeline/controls/stepping.ts`, `W/view/base-session.ts` and `O/.../database.ts`:270.
- The "whether the run ended (`lives`, database-panel)" part looks changed: `canAskPage` now tests `run.life === 'playing' || 'paused'`.
- Files: `result-sides.ts`, `P/entry.ts`, `src/hosting/host.ts`, `package.json`, the kit, and the sites above. Tests: fixture, ORM and website example tests.
- Size M. Related: D7, D12 (not in your set), Q4-b.

**S9 "httpTransport.send awaits the session's id"**: HOLDS.
- `P/page/http-transport.ts`: `posted(…, { session: await session.id(), command })`. `lastSession()` resolves only at the first hello, and `send` has no race with `lost`.
- Files: `http-transport.ts`, maybe `transport.ts`. Test: `P/page/http-transport.test.ts`.
- Path importers: `P/entry.ts`, `src/cli/commands/dev/dev.test-kit.ts`. Sym `httpTransport`: W 1.
- Size S. Related: E6 (its `refused` import from `session/commands/`), D9 (not one of its four places).

**S10 "a timer is named by what waits and when it is due"**: HOLDS.
- `P/session/record/timers-set.ts`: `keyOf = (of, at) => `${streamOf(of)} ${at}``, and `this.#set.has(key)` keeps the first.
- Files: `timers-set.ts`, `P/protocol/ran-by.ts` (`TimerNamed`), `runner-told.ts`, `runner-turns.ts`, `P/runner/{runner,told,held-clock}.ts`, `pacing/{index,step-to}.ts`, `starts-and-contexts.ts`, `moments.ts`, `page/held/run-there.ts`, `page-events.ts`. The runtime's wait and timer types would probably need an identity too (`src/runtime`, not traced).
- Tests: `timers-set.test.ts`, `pacing.test.ts`, `run-there.test.ts`.
- Path importers of `ran-by`: about 30 in src/playground, 1 in src/cli, 1 in O.
- Size L. Related: D2, S3.

**S11 "a crash answered into a context's job tells the start's failed before…"**: UNCLEAR (needs a run); the code is consistent with it.
- `session.ts` passes the runner's `ended` straight to `#kept.heard`. The context's failure is added later by `StartsAndContexts.runEnded(crashed)`, which skips starts already over.
- Files: `session.ts`, `starts-and-contexts.ts`, `run-kept.ts`, `moments.ts`, `contracts.md` §7.1. Tests: `run/moments.test.ts`, `run-rules.test.ts`.
- Size M. Related: D10, S14.

**S12 "Viewed.moments is typed dense and holds holes"**: HOLDS.
- `projection.ts` `withMoment` does `held[moment.moment] = moment`.
- Guards: `P/history/stretches.ts` `stretchesOf`, `W/frame/code/line-marks.ts`:87, `W/view/history/stack-asked.ts` `stoodThen` (`moment?.stream`), `W/frame/timeline/controls/stepping.ts`:114.
- Files: `projection.ts`, `P/page/view.ts` or `panel-session.ts` (the type), those guards, and other `viewed.moments` readers (`saves.tsx`, `status.ts`, `timeline-model.ts`, `seek.ts`, `line-stood.ts`, `position.ts`, `looking.ts`, `run-there.ts`). Tests: `view.test.ts`, `stretches.test.ts`.
- Size S if kept dense, M if typed sparse. Related: S6, D3.

**S13 "a moment now says three things twice"**: HOLDS.
- `page-events.ts` `MomentWhat` still has `awaited.on`, `returned.value` and `failed.message`, alongside `stood: Standing`.
- `W/view/history/moment-words.ts` reads `what` (`on`, `message`).
- Files: `page-events.ts`, `moments.ts`, `moment-words.ts`, `stretches.ts`, `looking.ts`, `line-marks.ts`, `contracts.md` §7.6.
- Tests and kits: `moments.test.ts`, `W/panels/testing/{leave-history,leave-library}.test-kit.ts`, `P/testing/record-fixtures.ts`.
- Size M. Related: S3, S4, D10.

**S14 "the wait a stream stands on is chosen in four places"**: HOLDS.
- `starts-and-contexts.ts`:152 (first with a frame, else `heard[0]`) and `#failedAt` (first with a frame).
- `moments.ts`:192 (`waits[0]`).
- `W/panels/debugger/frames/frame-shown.ts`:22.
- `Stood.end` and `endedAt` are still two fields.
- Files: those three. Tests: `moments.test.ts`, `stack-at-lines.test.ts`, `W/panels/debugger/debugger.test.tsx`.
- Size S to M. Related: D10, S11.

## Quality review

**E5 "session converts runtime values"**: HOLDS.
- `starts-and-contexts.ts` imports `traceLines`; `P/session/record/named.ts` imports `siteAt`.
- No non-test reader of `RunEnd.panicked.trace` found in `W/`.
- Files: `starts-and-contexts.ts`, `session.ts`, `P/runner/{told,runner}.ts`, `runner-told.ts`, `page-events.ts`, `docs/arch/playground.md`:56-59. Tests: `run-life.test.ts`:133, `P/runner/told-record.test.ts`.
- `TraceLine` is exported by `P/entry.ts` (sym: W 2).
- Size S. Related: S4, D10.

**E6 "protocol/ says types alone"**: HOLDS.
- The ring is about 887 lines in `P/protocol/record/`.
- `page-events.ts` exports `standInStatesKept = 32` under a "Types alone" banner.
- `page-commands.ts`:14 imports `StepWay` from `../history/stepping.ts`.
- `http-transport.ts` imports `refused` from `../session/commands/command-answers.ts`.
- `docs/arch/playground.md`:64 says "types alone".
- Files: those in S2, plus `page-events.ts`, `event-log.ts`, `projection.ts`, `page-commands.ts`, `history/stepping.ts`, `command-answers.ts` and its 7 importers, `P/entry.ts`.
- Importers, all src/playground: `standInStatesKept` 3, `StepWay` 2, `command-answers` 7.
- Size L (moves). Related: S2, Q3-c, Q3-d.

**E7 "one concept, two shapes"**: HOLDS.
- `src/runtime/instance-state.ts`:50 has `library?: true`; :66 has `LogRecord.instance: string`.
- `src/runtime/host/binding.ts`:109 has `waiting?: (instance: string, …)`.
- `P/runner/runner.ts`:191 and :216 infer `context` or `start` by which callback fired.
- Files: `instance-state.ts`, `compiled/traces/sites.ts`, `host/binding.ts`, `host/live-runs/index.ts`, `host/durable-world.ts`, the `LogRecord` producers and consumers (`run/capabilities.ts`, `host/boundary/log-lines.ts`, `src/hosting/host.ts`, `src/cli/commands/run.ts`), `P/build/program-builds.ts`, `runner.ts`, `told.ts`.
- `site.library` readers: `P/history/{stepping,looking,places}.ts`, `W/frame/timeline/{seek,pace-words}.ts`, `W/panels/debugger/{saves,frames/frames}.tsx` (non-test: W 4, src/playground 3).
- Tests: `runtime/host/boundary/sites*.test.ts`, `compiled/traces/trace-lines.test.ts`, `runtime/host/reports.test.ts`, `P/session/record/library-lines.test.ts`, `run/calls.test.ts`, `W/frame/timeline/seek.test.ts`.
- `O/` and `website/` showed no `HostReports` or `LogRecord` use.
- Size M. Related: D8 (not in your set), S4.

**Q3-c "paired fields"**: HOLDS.
- `stream-steps.ts` has `#authors`/`#others` and `#authorsFrom`/`#othersFrom`. I count three `window === this.#authors` sites (`heard`, and two in `#drops`), not four.
- Files: `stream-steps.ts`, `step-window.ts`. Test: `stream-steps.test.ts`. No outside importers if `StreamState` keeps its shape.
- Size M. Related: S2, E6, Q3-d, D16.

**Q3-d "newestWhere writes a bisection"**: HOLDS.
- `P/protocol/record/step-window.ts`: `while (low < high)`.
- File: `step-window.ts` (its only importer is `stream-steps.ts`). Test: `stream-steps.test.ts`.
- Size S. Related: Q3-c, E6.

**Q4-a "no protocol version"**: HOLDS.
- `page-events.ts` `Hello { kind; session; resumed }`.
- Files: `page-events.ts`, `event-log.ts` (`listen` builds the hello), and `projection.ts` or `http-transport.ts` if checked. Tests: `event-log.test.ts`, `local-addresses.test.ts`, `http-transport.test.ts`.
- Size S. Related: S9.

**D1 "a killed runner says nothing, guarded twice"**: HOLDS.
- `P/session/runner-link.ts` has `#hold: 'held'|'killed'`; `P/runner/runner-handle.ts` has `isKilled`.
- File: `runner-link.ts`. Tests: `run-life.test.ts`, `pacing.test.ts`. No shape change.
- Size S. Related: D9.

**D2 "timers waiting by two rules"**: HOLDS.
- `pacing/index.ts`:157 takes the runner's `quiet.timers` filtered by `awaitsTimer`.
- `page/held/run-there.ts` `timersOf` takes `Math.min` over each stream's awaited waits.
- Files: `pacing/index.ts`, `run-there.ts`, `starts-and-contexts.ts`, a shared home in `P/history/`. Tests: `pacing.test.ts`, `run-there.test.ts`, `W/panels/clock/clock.test.tsx`.
- Size S to M. Related: S10, S3.

**D3 "the moment that owns a step, three times"**: HOLDS.
- `P/session/run/places-stepped.ts` `#placeAt`: no owner gives the stream's newest.
- `P/session/breakpoints/hits.ts` `#places`: no owner gives none.
- `P/history/stretches.ts` `stepsOwned` and `stepsLeadingTo`.
- Files: those three. Tests: `stretches.test.ts`, `breakpoints/hits.test.ts`, `places.test.ts`, `stepping*.test.ts`.
- Sym `stretchesOf`: src/playground 5, W 6.
- Size S to M. Related: S12.

**D4 "starts and contexts in two maps"**: HOLDS.
- `starts-and-contexts.ts` `#starts` and `#contexts`, with `'start' in of ? … : …` repeated.
- File: `starts-and-contexts.ts` (importers `context-calls`, `run-kept`). Tests: `moments.test.ts`, `calls-ran.test.ts`.
- Size S to M. Related: D10, S14, E5 (same file).

**D9 "pending replies by id four times"**: HOLDS.
- `runner-link.ts` `#commands`, `session/run/context-calls.ts` `#asked`, `runner/connected-stand-ins.ts` `calls`, `W/web/session/worker-transport.ts` `answers` (never drained on close).
- Files: those four, plus a new shared home. `worker-transport.ts` needs it exported through the package (`P/entry.ts`).
- Tests: `W/web/session/worker-transport.test.ts`, `stand-in.test.ts`, `app-requests.test.ts`.
- Importers: `runner-link` 7 (src/playground), `context-calls` 1, `connected-stand-ins` 1, `worker-transport` W 1.
- Size M. Related: D1, S7.

**D10 "how a stream ends, two copies"**: HOLDS.
- `starts-and-contexts.ts`: `ended` and `runEnded` repeat the failure path; `startEndStood` and `startEnded` both switch on `end.kind`.
- File: `starts-and-contexts.ts`, maybe `moments.ts` (`Stood`). Tests: `moments.test.ts`, `run-life.test.ts`, `run-rules.test.ts`.
- Size M. Related: D4, S4, S11, S14, E5.

**D15 "a record step converted by two walkers"**: HOLDS.
- `P/session/record/statement-record.ts`: `outline` and `stepRead` each branch on `event.kind` over `read()`'s `StepRead`.
- File: `statement-record.ts` (importers `moments`, `run-kept`). Tests: `statement-record.test.ts`, `record-limits.test.ts`, `library-lines.test.ts`.
- Size S to M. Related: S2, E6.

**D16 "keep the last N five ways"**: HOLDS.
- `event-log.ts` uses `#passing.shift()` over 10,000, and a `slice` for standing events.
- `page/held/projection.ts` `toldBefore` slices.
- `statement-record.ts` `momentAt` deletes the oldest key of `kept.stood`.
- `protocol/record/future-causes.ts` `ended` forgets the oldest key.
- `step-window.ts` is the fifth.
- Files: those, plus a shared home. Tests: `event-log.test.ts`, `view.test.ts`, `record-limits.test.ts`, `stream-steps.test.ts`.
- Size M. Related: S6, Q3-c, S2, E6.

## Shared files
- **`starts-and-contexts.ts`:** S1, S3, S4, S5, S11, S14, E5, D2, D4, D10.
- **`page-events.ts`:** S1, S3, S4, S13, E5, E6, Q4-a.
- **The record ring:** S2, E6, Q3-c, Q3-d, D16.
- **Where one fix removes another's subject:** S2 and E6 are the same move. E5 removes one of S4's four declarations (`RunEnd.panicked.trace`). D10 and S14 overlap in `ended`.

# Scout: the page, the plug-ins and the open questions

Root for every path below: `/Users/arash/Projects/istalang/.work/playground--p5h/` (HEAD e93359226d). It has one uncommitted change that isn't mine: `playground/frame/both-shells.test-kit.ts`.

Importer counts are non-test files (+test files), written as `sp` = src/playground, `pg` = playground/, `orm` = examples/orm. They include re-exports and match by name. **website is 0 for every symbol.** Sizes are estimates.

Abbreviations: `orm-pg/` = `examples/orm/library/host/playground/`.

## For the human to rule

**H1 – library tables, Tables vs Schema view**
- **Status:** PAID where the program declares a schema, HOLDS where it declares none.
- **Now:** with a schema, Tables lists only the declared tables (`orm-pg/tables-listed.ts:tablesListed`, `declared.map`). With none, Tables lists every table, `_orm_*` included, and Schema is empty. The file's banner says this is intended.
- **Choice, hide them with no schema:** `tables-listed.ts` or `database.ts` (`tablesRead`). No list of library table names exists in the host code; they are in `migrations/applied.ista` and `running/done.ista`.
- **Choice, show them in Schema:** `discovered.ts:tablesDeclared` (`!key.startsWith(`${library}/`)`), `database-panel.tsx`, `schema-diagram.tsx`.
- **Tests:** `orm-pg/database-panel.test.tsx` (lines 100-115 assert the current behaviour), `examples/orm/page/shop-example.slow.test.ts`, `examples/orm/shop/dev-playground.slow.nightly.test.ts`.
- **Size:** S. **Importers:** `tablesListed` orm 1.
- **Related:** G3, G4 (same plug-in).

**H2 – quiet call is a paused step**
- **Status:** HOLDS.
- **Now:** only the Calls list reads `quiet` (`playground/panels/calls/calls-made.ts:callsMade`, `words?.quiet !== true`). Pacing takes `kept.calls.held[0]` whatever its words are (`src/playground/session/pacing/index.ts:#next`), and nothing in `session/` or `history/` reads `quiet`.
- **Choice, not stepped:** `session/pacing/index.ts`, `pacing/step-to.ts`, `session/run/moments.ts`, `session/run/places-stepped.ts`, `history/stretches.ts`, `playground/view/history/moment-words.ts`, `playground/frame/timeline/pace-words.ts`.
- **Choice, shown:** `calls-made.ts`, `panels/calls/calls.tsx`, and `docs/arch/playground-plugins.md:71` (says `quiet` keeps plumbing out of Calls). The field is `protocol/runner/runner-told.ts:64`.
- **Tests:** `session/pacing/pacing.test.ts`, `session/stepping.test.ts`, `session/run/moments.test.ts`, `panels/calls/calls.test.tsx`, `orm-pg/database.test.ts`.
- **Size:** M (not stepped) or S (shown).

**H3 – `a future` / `Runtime`**
- **Status:** HOLDS.
- **Now:** `playground/kit/words/recorded.ts:futurePlainly` returns `'a future'` when `of === undefined`. A struct with only `_` fields is written as its type name (`recorded.ts:104`).
- **Choice, keep:** nothing.
- **Choice, match the canvas:** the record would have to carry settling or meaning. That is `src/runtime/run/compiled/recording/{shown.ts,events.ts}`, `src/playground/session/record/shown-values.ts`, `protocol/record/record-protocol.ts`, `kit/words/recorded.ts` and `playground/view/awaited/awaited.ts`.
- **Tests:** `kit/words/recorded.test.ts`, `view/awaited/awaited.test.ts`, `panels/debugger/context-futures.test.ts`.
- **Size:** M to L.
- **Importers:** `futurePlainly` pg 1; `futureWords` pg 2 (+3).
- **Related:** P5, H4.

**H4 – start result is cut**
- **Status:** HOLDS.
- **Now:** `src/runtime/host/entries/paced-run.ts:172` sends `run.recorder.shown(end.value)`, cut by `recording/shown.ts:shownLimits = { parts: 64, text: 400, depth: 8 }`.
- **Choice, keep:** nothing.
- **Choice, whole result:** `paced-run.ts`, `recording/{recorder.ts,shown.ts}`, `runner/{runner.ts,told.ts:startEnd}`, `protocol/page-events.ts` (`returned?: RecordedValue`), `protocol/runner/runner-told.ts`, `session/record/shown-values.ts`, `session/run/starts-and-contexts.ts`, `playground/panels/debugger/debugger.tsx`, `view/awaited/awaited.ts`.
- **Tests:** `session/starting.test.ts`, `session/record/record-limits.test.ts`, `session/record/values-read.test.ts`.
- **Size:** M.
- **Importers:** `shownLimits` 0 in all four areas (runtime only).

**H5 – held calls are told neither `called` nor `returned`**
- **Status:** HOLDS by reading; not run.
- **Now:** `src/runtime/run/instances/held-calls/{across.ts:41,within.ts:36}` set `bookkeeping = 'heldCall'`, and `invocations.ts:isCall` is true only when `bookkeeping === undefined`.
- **Choice, keep:** nothing (documentation at most).
- **Choice, shown as a call:** `invocations.ts`, `held-calls/{across,within}.ts`, `run/executions/executions.ts` (`invoked` also counts own steps through `isCall`), and possibly `session/run/moments.ts` and `playground/view/history/moment-words.ts`.
- **Tests:** `run/instances/invocations.test.ts`, `session/run/calls-ran.test.ts`.
- **Size:** S to M.

## The page

**P1 – "P2a re-review nits" (four parts)**
- **(i) `Transport.retry`: HOLDS.** It is required while `lost?` is optional (`page/transport.ts`). Stubs: `page/session-transport.ts`, `playground/web/session/worker-transport.ts`. Also touched: `page/http-transport.ts`, `page/view.ts`, `kit/scripted.test-kit.ts`, tests `page/view.test.ts` and `page/http-transport.test.ts`. S. Importers of `Transport`: sp 4, pg 1 (+1).
- **(ii) `outOfReach` spread: HOLDS.** `playground/frame/frame.tsx:125`, used three times (around 218, 316, 354). Test `frame/frame.test.tsx`. S. Local, no importers.
- **(iii) `second = 1000`: HOLDS.** `kit/words/times.ts:14`, `panels/debugger/use-now.ts:10`. S. Not exported.
- **(iv) `defaulted` draft: HOLDS** (latent). `kit/form/draft.ts` returns `missing` and says "Read by the struct holding it". Also `value-fields.tsx`. Tests `draft.test.ts`, `value-fields.test.tsx`. S. Importers of `Draft`: pg 4 (+1).

**P2 – "a `BaseSession` holds `selection`… twice"**
- **Status:** HOLDS.
- **Evidence:** `playground/view/base-session.ts` (`extends PageSession` plus `there`/`now`), `src/playground/page/panel-session.ts:pageSessionOf`.
- **Files that read the fields off a view:**
  - `frame/`: `header.tsx`, `message/use-message.ts`, `code/line-marks.ts`, `code/reading/{read-file.tsx,use-margin.ts}`, `timeline/{timeline.tsx,timeline-model.ts,pace-words.ts,controls/stepping.ts}`
  - `panels/`: `debugger/{status.ts,contexts.tsx,debugger.tsx,breakpoints.tsx,failure.tsx,frames/frames.tsx,saves.tsx}`, `logs/{lines-logged.ts,logs.tsx}`, `start/start.tsx`, `answer/to-answer.tsx`
  - other: `view/run.ts`, `web/editor/breakpoints/breakpoints-in-editor.ts`
  - all under `playground/`. Some of these read `now.build`, which the banner may intend.
- **Tests:** the `panels/**` and `frame/**` tests.
- **Size:** M for the code; S if only the banner changes.
- **Importers:** `BaseSession` pg 36; `PageSession` sp 1, pg 1; `PanelSession` sp 4 (+2), pg 1 (+4), orm 3 (+2); `Viewed` sp 2 (+3), pg 34 (+4), orm 0 (+1).

**P3 – capitalising twice**
- **Status:** HOLDS.
- **Evidence:** `panels/debugger/status.ts:111 capital`, `panels/logs/logs.tsx:148 titled`.
- **Files:** those two, plus a kit home if moved. Tests `debugger/status.test.ts`, `logs/logs.test.tsx`. S.

**P4 – "Due now" beside "Move to it"**
- **Status:** HOLDS.
- **Evidence:** `kit/words/times.ts:untilWords` (`milliseconds < minute ? 'Due now'`), `panels/clock/clock.tsx` (`canMove && timer.at > now`).
- **Tests:** `clock/clock.test.tsx`, `kit/words/times.test.ts`. S.
- **Importers:** `untilWords` pg 1.
- **Related:** D2 (timers), D11 (`clock.tsx`).

**P5 – `Time{value: …}` and `struct{…}`**
- **Status:** HOLDS for `Time`. UNCLEAR for the nameless struct (not run).
- **Evidence:** `recorded.ts:kinds.struct` has no `Time` case; `Time` is `struct Time: value` (`src/stdlib/time/time.ista:33`). The type name comes from `session/record/shown-values.ts:typeName`.
- **Files:** `kit/words/{recorded.ts,written.ts}`, possibly `shown-values.ts`.
- **Tests:** `kit/words/recorded.test.ts`, `two-readers.test.ts`.
- **Size:** S.
- **Importers:** `recordedWords` pg 3 (+4).
- **Related:** H3.

**P6 – "Stopped" flashes after picking an example**
- **Status:** HOLDS as a code path; the timing was not verified.
- **Evidence:** `playground/web/session/session-host.ts:example` sends `{kind:'stop'}`. `session.ts:stop` is refused only with no runner. `status.ts:endings.stopped` gives `LAST_HELD`.
- **Files:** `session-host.ts`, `src/playground/session/session.ts`, `panels/debugger/status.ts`.
- **Tests:** `debugger/debugger.test.tsx`, `web/web-shell.nightly.test.ts`. S to M.

**P7 – 390 px header**
- **Status:** HOLDS for the word; the 61 px height was not verified.
- **Evidence:** `web/examples/example-picker.tsx` has `<span className="text-mute mid:hidden">{words.example}</span>`, and `mid` is max-width 1100px (`playground/page.css:47`). Display-none drops it from the accessible name.
- **Files:** `example-picker.tsx`, `frame/header.tsx`.
- **Tests:** `examples/example-picker.test.tsx`, `web/testing/example-picked.test-kit.ts`. S.

**P8 – "answer the calls"**
- **Status:** HOLDS.
- **Evidence:** `status.ts:standing` uses `externs.some((extern) => extern.async)`.
- **Files:** `status.ts`; possibly `viewed.standIns`.
- **Tests:** `debugger/debugger.test.tsx` (lines 70-91). S.
- **Related:** Notes (status derivations).

**P9 – `functionName(start.key)`**
- **Status:** HOLDS.
- **Evidence:** `panels/start/start.tsx:64,100`. `start.name` exists (`src/definition/formats/interface.ts:127`; a static function's includes its type).
- **Files:** `start.tsx`. Test `start/start.test.tsx`. S.
- **Importers:** `functionName` sp 4, pg 11 (+1); no change of shape is needed.

**P10 – "derived from the view… at every call"**
- **Status:** HOLDS.
- **Evidence:** no memo exists. `stretchesOf` is called in `seek.ts`, `controls/stepping.ts`, `timeline-model.ts`, `saves.tsx`, `status.ts`, `view/history/line-stood.ts`, `history/places.ts`, `session/breakpoints/hits.ts` and `session/run/places-stepped.ts` (twice). `web/editor/editor-marks.ts:written` compares marks as JSON.
- **Files:** those, plus `history/stretches.ts`, `frame/code/{code-looked.ts,line-marks.ts}`, `frame/frame.tsx`.
- **Tests:** `history/stretches.test.ts`, `frame/code/line-marks.test.ts`, `marks-real-run.test.ts`, `timeline/seek.test.ts`.
- **Size:** M.
- **Importers:** `stretchesOf` sp 4 (+1), pg 6; `standingMarks` pg 1 (+1); `lookedMarks` pg 1 (+2); `useCodeLooked` pg 1.
- **Related:** D13.

## Plug-ins: the ORM's and the fixture

**G1 – `sameRan` vs `scopeOf`**
- **Status:** HOLDS.
- **Evidence:** `src/playground/testing/fixture/host/{held-panel.ts,outbox-panel.ts}` use `!sameRan(by, selection)`. `scopeOf`/`scoped` live in `playground/kit/session/scope.ts`.
- **Files:** those two, `scope.ts`, `kit/kit.ts`, `src/playground/entry.ts`, `protocol/ran-by.ts`, and `docs/arch/playground-plugins.md:137` mentions it. If `scopeOf` moves, its pg importers change.
- **Tests:** `testing/recording.test.ts`, `page/view.test.ts`, `runner/stand-in.test.ts`.
- **Size:** M.
- **Importers:** `sameRan` sp 6, pg 7; `scopeOf` pg 7, orm 1; `scoped` pg 5, orm 1.
- **Related:** D11.

**G2 – `heard` and `latest`**
- **Status:** HOLDS.
- **Evidence:** `orm-pg/database.ts:120 heard`, `:143 latest`, both local; `fixture/host/mail.ts` describes by hand.
- **Files:** `database.ts`; `src/playground/runner/{stand-in.ts,connected-stand-ins.ts}` (`Base`), `testing/recording-base.ts`, `fixture/host/mail.ts`.
- **Tests:** `orm-pg/database.test.ts`, `runner/stand-in.test.ts`, `testing/recording.test.ts`.
- **Size:** M.
- **Importers:** both local, 0.

**G3 – "a refused statement… words the failure twice"**
- **Status:** PAID, as far as the current code reads.
- **Evidence:** the only wording of the refusal is `orm-pg/statements.ts:failureOf`, shown as `problem={failure}` in `statements-view.tsx:StatementRow` (not `database-panel.tsx` any more). `call.words.result` is `'nothing written, N ms'` for a non-`Ok` (`database.ts:resultWords`). `database-panel.test.tsx:235-241` sets up that case.
- **Still visible:** a refused row shows the refusal and "nothing written". The Calls panel shows `words.result` instead of the refusal (`panels/shared/outcome-words.ts`).

**G4 – `DbError` has three names**
- **Status:** mostly HOLDS.
- **Three names:** `DbError` (`host/database.ts:17`) and `Refusal` (`orm-pg/shown.ts:58`) hold. The cast is now in `statements.ts:32 failureOf`, not in `resultWords`.
- **Page path:** holds. `database.ts` has `page: '../playground/database-panel.tsx'`, used by host files in `host/sqlite/` and `host/sqlite-wasm/`.
- **Names used twice:**
  - `refusalWords`: `orm-pg/shown.ts` and `playground/view/start-refusal.ts:27`.
  - `failureOf`: `statements.ts`, `host/failures.ts:70`, `src/playground/page/result-sides.ts:47`.
  - `cellWords`: a second use was not found (only `database-panel.tsx:72`).
  - `Refusal` is also a different type in `host/failures.ts:41`.
- **Files:** `host/database.ts`, `host/failures.ts`, `orm-pg/{shown,statements,database}.ts`, `database-panel.tsx`, the two `playground.ts` host files.
- **Tests:** `orm-pg/database*.test.*`, `panel-bundle.test.ts`.
- **Size:** M.
- **Importers:** `Refusal` orm 3; `refusalWords` orm 1, pg 2 (the other function).

## Quality review

**Q4-b – reading an answer at every caller**
- **Status:** HOLDS; `resultOf`/`refusalOf` not found.
- **`done` with a fallback:** `web/editor/breakpoints/project-breakpoints.ts:40`, `frame/code/reading/use-margin.ts:26`, `view/history/{steps-read.ts:24,stack-asked.ts:118}`, `frame/timeline/places-asked.ts:56`, `orm-pg/database-panel.tsx:113`.
- **Other `done` or refusal reads:** `panels/answer/answer-form.tsx:127`, `panels/start/start.tsx:46`, `panels/clock/clock.tsx:93`, `frame/timeline/controls/stepping.ts:199`, `local/local-page.tsx:26`, `view/base-session.ts:82`, `web/web-shell.ts:352`.
- **Files:** those (under `playground/` unless marked), plus `src/playground/protocol/page-commands.ts`, `entry.ts` and `kit/kit.ts` for the orm caller.
- **Tests:** the matching panel and frame tests, `view/history/steps-read.test.ts`.
- **Size:** M.
- **Importers:** `Answered` sp 8 (+1), pg 3 (+1).
- **Related:** D13 (same ask callbacks), debts line 53 (not in your set).

**D7 – playing/paused spelled out**
- **Status:** HOLDS; `isPlaying` in `view/run.ts` not found.
- **`live && !paused`:** `frame/code/code-followed.ts:48`, `frame/timeline/{timeline.tsx:52,places-asked.ts:37,controls/run-controls.tsx:107}`, `view/history/position.ts:65`, `src/playground/history/looking.ts:77`.
- **`live && paused`:** `looking.ts:62,76`, `timeline.tsx:138`.
- **Note:** `looking.ts` is in `src/`, so it cannot import `playground/view`.
- **Tests:** `code-followed.test.ts`, `timeline.test.tsx`.
- **Size:** S.
- **Importers:** `isEnded` (its neighbour) pg 4.

**D11 – the scoped list repeated per panel**
- **Status:** HOLDS.
- **Files:** `panels/calls/{calls.tsx,calls-made.ts}`, `panels/answer/{to-answer.tsx,answer-report.ts}`, `view/calls.ts`, `panels/clock/{clock.tsx,timers-due.ts}`, `panels/logs/{logs.tsx,lines-logged.ts}`, `orm-pg/{database-panel.tsx,statements.ts,statements-view.tsx}`, `kit/session/scope.ts`, `kit/kit.ts`, `kit/blocks/{links,layout}.tsx`, `panels/built-in.ts` if report signatures change.
- **Tests:** `calls.test.tsx`, `to-answer.test.tsx`, `clock.test.tsx`, `logs.test.tsx`, `database-panel.test.tsx`.
- **Size:** M to L.
- **Importers:** `scoped` pg 5, orm 1; `Elsewhere` pg 5, orm 1.
- **Related:** G1, D12.

**D12 – a call as a row, three times**
- **Status:** HOLDS.
- **Evidence:** `panels/shared/call-row.tsx:CallRow`, `panels/answer/to-answer.tsx:Waiting` (its own `<Item>`), `orm-pg/statements-view.tsx:StatementRow`. `CallRow` is not exported by `kit/kit.ts`.
- **Files:** those three, `kit/kit.ts`, `kit/blocks/list.tsx`, `panels/calls/calls.tsx`.
- **Tests:** `calls.test.tsx`, `to-answer.test.tsx`, `database-panel.test.tsx`.
- **Size:** M.
- **Importers:** `CallRow` pg 2; `Item` pg 4, orm 1.
- **Related:** D11.

**D13 – `useAsked` guards twice; "latest ask wins" by hand**
- **Status:** HOLDS.
- **Double guards:** `view/history/stack-asked.ts` (`useStoodPlace`, `useStack`), `frame/code/reading/{use-source.ts,use-margin.ts}`, `frame/code/code-looked.ts`; `orm-pg/database-panel.tsx:usePage` guards through the key only.
- **Hand-written:** `kit/session/use-asked.ts` itself (`isCurrent`), `controls/stepping.ts` (`asks.current`), `timeline/places-asked.ts` (`asking.current`), `web/web-shell.ts:exampleChoice` (`coming`). The review names `seek.ts`; no such guard is there.
- **Tests:** `steps.test.tsx`, `reader.test.tsx`, `use-margin.test.tsx`.
- **Size:** M.
- **Importers:** `useAsked` pg 5, orm 1.
- **Related:** Q4-b, P10.

**Notes paragraph under question 5**

| Part | Status and evidence | Files (tests) | Size; importers; related |
|---|---|---|---|
| "start is refused" derived 3 times | HOLDS: `startRefusal` is worded separately in `status.ts:refused`, `frame/message/strip.ts:refusedStrip`, `view/start-refusal.ts:refusalWords`, `timeline/pace-words.ts:overWords` | those four (`debugger`, `frame`, `timeline` tests) | S; `startRefusal` pg 3; P8 |
| three walkers up callers | HOLDS: `history/stepping.ts:isUnder`, `history/calls-told.ts:leadingTo`, `protocol/record/calls-held.ts:chainFrom` | those three (`record/stream-steps.test.ts`, `session/stepping.test.ts`) | S; `leadingTo` sp 2, `chainFrom` sp 1 |
| `thrownMessage` not exported | HOLDS: `String(error)` in `view/base-session.ts:86`, `clock.tsx:96`, `kit/form/form.tsx:88`, `controls/stepping.ts:205`. Variants in `dock/panel-modules.ts:29`, `dock/panel-boundary.tsx:56`, `orm-pg/database.ts:270` | those, `entry.ts`, `kit/kit.ts`, `src/foundation/structures/thrown.ts` (panel tests) | S; `thrownMessage` sp 6; debts line 53 |
| two `inDeclaredOrder` | HOLDS: `src/definition/values/declared-values.ts:37` (private) and `src/compiler/program/declared-fields.ts:59` | those two; callers `compiler/.../json-schemas.ts`, `playground/build/record-names.ts` | S; sp 1; none in these lists |
| `draftOf` has no production caller | HOLDS: only its own recursion and the re-export at `kit/kit.ts:43`, which is public kit API | `kit/form/draft.ts`, `kit.ts` (`draft`, `value-fields`, `real-interface` tests) | M (about 75 lines); pg 1 (+3); P1-iv |
| `shown.ts` ends in a plain `default` | HOLDS: `src/runtime/run/compiled/recording/shown.ts:#composite`, `default: return { kind: 'object' … }` | that file | S; 0; H4 |
| which entries show a frame, decided twice | HOLDS: `src/codegen/program-debug.ts:lineFrameOf` and `codegen/instructions/recording.ts:recordsOf` both test `wrapping` and `untraced` | those two (`test/golden/emitted.test.ts`, `test/written-functions.test.ts` are nearby; coverage not checked) | S; 0; none in these lists |
