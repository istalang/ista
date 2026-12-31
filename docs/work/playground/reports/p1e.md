---
status: done
---
PHASE p1e (reopened, plan.md § P1e) — done

SHIPPED:
- One rule of "still as it was read", in the files seam: `ProjectFiles.readings()` → `{ files, note(path), isCurrent(), paths() }` (`src/project/project-files.ts`). Disk: stamps and the settled tick (`files/disk-stamps.ts` `DiskStamps`, which `DiskReadings` is built on too). Memory: the texts re-asked. What was looked for and not found is a reading.
- Kept by it: a program (`LoadedProgram { program, isCurrent, paths }`), a package layout (`project-loader.ts` `layoutOf`, keyed by side runner, files object, root), a panel's bundle (`dev/panels.ts`). `Workspace.filesChanged` is gone; `Workspace.refresh()` begins a pass and `ProgramBuilds.pending` and the diagnostics publisher call it.
- The server takes `workspace/didChangeWatchedFiles` as "a pass, please", reading nothing of what changed; the VS Code client watches `**/*.ista`.
- `ista dev` watches the paths the build's readings noted (`ProjectBuilds.paths` → `Workspace.pathsRead`), found or not.
- `ProjectFiles.isDirectory`; `ista test` asks it (`testModulesOf`).
- `programInterface` in `src/compiler/program-interface/` with the `echoing` kit.
- `@istalang/ista/language-configuration` (`src/editor/language-configuration.ts`): the extension's `language-configuration.json` imported as data; the web editor sets it on Monaco, with `autoIndent: 'full'`.
- The six lines of debts.md § P1e are paid and deleted.

DEVIATED:
- Currency is asked once per pass (`Workspace.refresh`), not at every read of the program: at every read it cost a stat per project file per request and timed out the editor's corpus sweeps. A request between two passes reads the last pass's program.
- `programInterface` is at `src/compiler/program-interface/`, not `src/compiler/program/`: `compiler/program` may not import `compile.ts`. New layer in `dependency-layers.mjs`; `tsm.json` `src/compiler` 12 → 13 entries. The CLI's `program-interface*.test.ts` stayed in `src/cli` (they run the command).
- A panel is told changed only where its bundled module differs.
- An open document keeps the project and module of its opening until it closes (`served-projects.ts` `opened`, `closed`): a layout renewed or unreadable must not move its text. A project that comes to link such a file reads it as saved until it is reopened.
- Files touched outside the plan's list: `dependency-layers.mjs`, `.dependency-cruiser.mjs` (the one JSON import allowed), `tsm.json`, `knip.jsonc`, `test/project.test-kit.ts` (`settledProject`, `settledUnder`), `packages.test-kit.ts` (`shopLinkingKit`), `dev/watched-folders.ts` and `dev/dev-playground.ts` (P2b's: the watch built from the readings' paths; a folder looked in for one file tells of that file alone; a refused watch goes quiet), `playground/web/end-to-end.nightly.test.ts` (broken code written as `fn !`, since `(` now closes itself).
- Refused, as the plan rules: Q2-a and Q2-b. `package-files.ts` hashes bytes and links as the disk holds them, so a seam's list over other bytes would lie; a document's examples are already checked from text with no files (`checkExamples`).

PLAN IMPACT:
- A `ProgramLoader` returns `{ program, isCurrent, paths }`. Whoever holds a `Workspace` calls `refresh()` to begin a pass.
- `editorView` is the layout the last load left, for placing documents; whoever asks ahead of a load takes `standingView`.
- `ServedProjects` gains `opened(uri)` and `closed(uri)`; `projectDocuments` takes the open documents as a fourth argument.
- `ProjectBuilds.files` is `ProjectBuilds.paths`; `WatchedFolders.watching` takes paths, files or folders, there or not.
- The build emits `dist/.vscode/extensions/ista/language-configuration.js`; `npm pack` ships it.
- P1c, P2b, P4a are merged into the phase's branch.

DEFERRED:
- The file watch is each client's: with none, or for a library linked from outside the workspace folder, a change outside the editor shows at the next edit (`server.ts` banner). A server-registered watch would be one home for every client; not built.

DEBT FILED:
- debts.md § P1e: a panel bundle that succeeded keeps no reading of what rolldown looked for and didn't find; for the lead to rule.

QA:
QA p1e recheck 3 — VERDICT: pass (herd verdict p1e approve). e381bf3e31 cures the watch noise: with a file written every 20 ms in the parent folder of a project with no manifest, an edit now builds in 87 ms (it was not built in 6 s before). A folder looked in for one file tells of that file alone, held by its own tests on the real disk. The unsaved-text limit is now stated in the served-projects.ts banner. Ran: src/cli/commands/dev and the two LSP suites touched, 64 pass, three times in a row; typecheck and lint clean. Watches run on macOS only; nightly tests not rerun. Nothing new found.

Earlier rounds: (1) fail: a library file opened before the next pass lost its later edits; a module added after its failing import was not built until another save. (2) pass, both fixed, its 3 failing tests passing.

REVIEW:
p1e recheck of e381bf3e31 and 8234b726ef: APPROVE, nothing open. A refused watch goes quiet, which pays the debt I filed, and a folder looked in for one file tells of that file alone, so a project with no manifest is no longer asked again at every write in the folders above it. watched-folders and dev-playground tests run by me; no other suite run. Validate on your own.

Earlier rounds, each closed by the next: (1) the diagnostics pass asked the files outside its error boundary, so a refusal ended the server; a false sentence in `server.ts`; the layout re-read per URI. (2) `ista dev` placed hosts by a layout from before the change. (3) an open document's home and the watch list were both derived from a layout that reads as "no packages" when it doesn't read.

RISK:
- `dev-playground.test.ts` "where the program reads nothing of the library any more" failed once in a whole-file run and never again in some fifteen; macOS tells a new watch of events from before it began, which may be it. Watch for it in the merge.
- macOS only: Linux and Windows watches, and the VS Code extension's watcher, were read, not run.
- Nightly browser tests were last run whole before the P1c merge; after it, `web-shell.nightly.test.ts` alone.
