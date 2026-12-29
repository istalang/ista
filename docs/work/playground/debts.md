---
description: debts the playground task made or found, each a line ticked when paid — read before closing a phase or the task
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, debts]
---

# Debts

- [x] `.vscode/extensions/ista/package.json` ends with no newline on main, so `biome ci` (`npm run lint`) fails on it before the layer check runs; found by P1a and P1d, neither's change.
- [ ] The shipped declarations don't typecheck for a consumer with `skipLibCheck: false`: TS1170 on the computed key `[-Infinity]` of a zod enum in `dist/definition/tables/types.d.ts`, `dist/definition/tables/index.d.ts` and `dist/definition/run/run-tables.d.ts`, reached from `@istalang/ista/runtime` already, and from `/compiler` through `dist/compiler/lowering/tables/folding/unfolded.d.ts` too; found by P1a's QA, not its change.
- [ ] Found by P1d's review, to pay in P1c (`contracts.md` §1): the page outputs' file names and formats (`importmap.json`, `react-exports.json`, `classes.txt`) have their only home in `playground/page-outputs.ts`, which `ista dev` (`src/cli/commands/dev/`) cannot import, so the reader would state them a second time. Give names and shapes one home in the package (an export the workspace imports).
- [x] Found by P1d's review, the lead's: `contracts.md` §1 "Build order" said the workspace's output "is copied under `dist/playground/`"; P1d builds straight into it (no copy). The line is amended.
- [x] `--public-consts` probes every public constant by walking it, and `used.use` marks it used before the walk decides it can't be exported (`description.ts` `exportedConstants`): a discarded one stays in the build with all it reaches, and its diagnostics count as the build's. Decide exportability before using it, or un-use what is dropped; found in P1b review.
- [x] A commit tells one fact twice: `Commit.state` (`until`, `watching`, from the snapshot) and `Commit.waits` (timers and instances, from the run). Pick one source for a host that hears commits; found in P1b review.
- [x] `isProgramCode` (whose code an entry is: any package's but the std's) sits in `run/executions/executions.ts`, beside neither `isAuthored` (`run/compiled/code-owners.ts`, the home made for that question) nor any shared "is a std module" predicate; `Executions.ranOwn` keeps a set of resumed std calls and walks their awaiters for one rare case (a std call resumed and parked again under the program's await). Move the predicate, and check a test needs the set; found in P1b re-review.
- [x] `isRecorded` (`src/compiler/lowering/functions/recorded.ts`) asks the root package itself, standing in for the authored mark of `contracts.md` §5 (P1b): once P1b is merged, P4a's `isRecorded` and the recorder's "is this frame the person's" read that mark, and the stand-in goes; `isToldByStatement` (`src/definition/tables/functions.ts`) then reads "a recording build, and authored" instead of "lists variables", in that one place.
- [ ] The streams of a record are kept in a module-level map keyed by the identity of the host's `Listening` function (`recordingOf`, `src/runtime/run/compiled/recording/recording.ts`): a host reusing one function across starts goes on in the old stream's counts and frames. P4b, the stream's first user, either gets the map owned by the host runtime that holds the binding, or `contracts.md` §4 says a new `Listening` per start is what begins a stream afresh.
