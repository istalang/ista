---
description: debts the playground task made or found that are still open, by the phase that pays each — read before closing a phase or the task
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, debts]
---

# Debts

Open ones alone: a paid line is deleted, not ticked. Grouped by the phase of `plan.md` that pays each.

## P2c

- [ ] P2c wave 4 review: the shop's two slow tests (`examples/orm/page/shop-example.slow.test.ts`, `shop-stacks.slow.test.ts`) still take about 33 s each under vitest, whose `prepareStackTrace` decodes the program's megabyte `data:` address at every stack read (measured by P2c, `reports/p2c.md` REOPENED 3, with two ways out). The product's half is paid (`textModuleAddress`).

## P6

- [ ] Last review, not blocking: `replaced` (`playground/web/editor/breakpoints/project-breakpoints.ts`) takes what is held off the view, so a file renamed or deleted before the session first answers after a reload sends nothing, and the session then restores its breakpoints under the old module. Take it from `read()`. Read from the code, not run.
- [ ] P4b, for the lead to place (the record's contract): what a statement gives that is written in blocks is told beside its arm's last line, not beside itself: `const chosen = await select:` writes `chosen` beside the last line of the case that won, and a `match` or an `if` giving a value does alike (`src/runtime/run/compiled/recording/recorded-writes-and-values.test.ts`, "tells what a `case` binds"). The record gives a write to the statement its frame last began, and each block's tail begins one. It needs the write told of the statement it is of.
- [ ] P4b, what is left of Q3-a: a `variables` answer still reads its stream's whole outline to say which frames are waited for (`StatementRecord.variables`, `framesWaitedFor` over `callsIn`, `src/playground/history/`), tens of thousands of steps for one stack, where the stack itself is now read on from the last. Keep the calls told of a stream while it stands unchanged, and lay the stack's frames over them (`callsIn` builds both anew at each call).
- [ ] P2b's review: `package.json` says `"sideEffects": false`, and nothing enforces that no module of `src` is imported for its effect. A lint rule against unassigned imports in `src` would (`biome.jsonc`).
- [ ] Close re-read (quality reviewer), D7's rest: `src/playground/history/looking.ts` spells playing and paused inline beside `isPlaying` (`playground/view/pace/pace.ts`); the rule moves to the package and is exported.
- [ ] Close re-read: `Place` and a breakpoint have no constructor, key or equality beside their type, so each is spelled again: a `Place` from `(moment, step?)` three times (`timeline/controls/stepping.ts` `placeOf`, `view/pace/breakpoints.ts`, `timeline/timeline-model.ts`), same-place twice (`timeline/seek.ts` `isSamePlace`, `view/pace/breakpoints.ts` `isAtHit`), a breakpoint's identity four ways (`session/breakpoints/breakpoints.ts`, `panels/debugger/breakpoints.tsx`).
- [ ] Close re-read: the last moment of a stream three times (`stepping.ts` `lastOf`, `session/run/places-stepped.ts`, `view/history/stood-then.ts`): one `lastOf(moments, stream)` in `history/`.
- [ ] Close re-read: `Calls.#byJobs` mirrors `#madeBy` (`session/run/calls.ts`), read once: derive it.
- [ ] Close re-read, to confirm then pay or drop: `wholeRecord` (`view/history/steps-read.ts`) caches what `askedOnce` caches beneath it; a module's built text asked twice (`web/editor/breakpoints/project-breakpoints.ts` `builtTexts`, `frame/code/reading/use-margin.ts`); the build-in-use-then-project lookup twice (`kit/words/sites.ts` `filesNamed`, `kit/words/library-words.ts` `libraryOfFile`).
- [ ] Final QA (`research/exploratory-qa-4.md` § Rough), R1: the first breakpoint pressed in a library's file, in the web, shows nothing for about 4 s, then its dot.
- [ ] Final QA, R2: the two edges tell a value that is not their size until dragged (the side panel says 180 and is 272 wide), and no greatest one.
- [ ] Final QA, R3: the words for where one stands name a library's file and not one of the person's ("main, line 29" is `purchase.ista:29`).
- [ ] Final QA, R6: neighbouring places can look the same but for the step's number (`main`, line 22, places 32 to 34 of Leave after an answer), so a key pressed there seems to do nothing.
- [ ] P5b, seen three times under load: `src/cli/commands/dev/dev-playground.test.ts` ("is built with nothing else touched", another case each time) takes 0.6 s or its whole 20 s, and passes alone: a build is waited for that never comes, as if the watch missed a change. May be what once kept `ista dev`'s page 30 s without Run main. Not looked into.
- [ ] P8c, found, older than it: a statement that read no row (a `select` with no match) is worded "nothing written" by the database plug-in (`examples/orm/library/host/playground/database.ts` `gaveWords`), as before P8c: a result does not say whether it was a read, so the words cannot ("no rows" would be true of both).
- [ ] P8c's review: `CallWords.failed` is read by Logs alone (`playground/view/calls.ts` `hasFailed`). A call listed in Calls whose stand-in says it failed still reads there as answered (`playground/panels/shared/standing-words.ts` `callStanding`), though the contract limits the field to no list. Pay it after P8a merges, which owns Calls.
- [ ] P8c's review: a row of a side panel (icon, name, count at its end) is styled by hand in `examples/orm/library/host/playground/databases-panel.tsx`, beside the explorer's own (`playground/frame/code/explorer/tree-row.tsx`), and their hover differs. A plug-in cannot import `frame/`, so the kit needs the one row, which both use; the next plug-in with a list would copy it again.
- [ ] P8c's QA, older than it: an insert or update with `returning` is worded "1 row read" (`gaveWords`, `examples/orm/library/host/playground/database.ts`): the shop's `insert into "orders" … returning` at `purchase.ista:39` says so. The drawing has "1 row written" for that line.
- [ ] P8c's QA, for P8a (it owns Calls): after a run whose calls are all listed in Logs or nowhere, Calls says "This context has not called the outside." (`playground/panels/calls/calls.tsx`), over the shop's 28 statements.
- [ ] Found by P8a, older than it: `website/src/playground/page.nightly.test.ts`, "leaves Rollout's deploy to the person…" is flaky. It timed out waiting for the count 1 of calls to answer after Run main in P8a's run and in one on the task branch at 7611ad4f39, and passed in QA's run of P8a.
- [ ] P8b's QA, not P8b's (as slow at `e10ab3dd91`): in the site's Leave request example, moving the clock about 60 days ahead (Go to `2027-03-01 10:00` from 31 Dec, some 30 reminders for each of two contexts) freezes the page for 21 to 24 s with Debugger open, and 50 s with Calls open (measured once), on the dev server's page. Stop cannot be pressed meanwhile.
- [ ] P8c's QA, older than it: in the shop's web page, opening a library's file from a row of the Debugger (`connections.ista:38, library orm`) turns "Build 1, up to date" into "Build 1, behind your code" and Run main into Build with nothing edited, and the line stood on is not marked. Two tests of `examples/orm/page/page.nightly.test.ts` ("moves over the shop's own lines…", "steps the shop from its beginning…") fail on the unmarked line (`library none`), at `e10ab3dd91` as at `abf2ea9db9`. Cause not looked into.
