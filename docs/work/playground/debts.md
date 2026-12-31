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
- [ ] Final QA, R4: looking back at a run that played, Clock says "Due, held" of the second of two timers of one instant; nothing was held.
- [ ] Final QA, R5: a move of the clock cut by a breakpoint ends there (`decisions.md`), and the page says so; today the rest is dropped with no word.
- [ ] Final QA, R6: neighbouring places can look the same but for the step's number (`main`, line 22, places 32 to 34 of Leave after an answer), so a key pressed there seems to do nothing.
- [ ] P7a, for P8c to pay: the database panel stands in the main area, opened only by “See in Database” of a call until P8c gives it its list in the side panel, so `examples/orm/page/page.nightly.test.ts` cannot open it before a run (`panel(page, 'Database')` waits for a panel listed somewhere). P8c opens it from its section.
- [ ] P5b, seen three times under load: `src/cli/commands/dev/dev-playground.test.ts` ("is built with nothing else touched", another case each time) takes 0.6 s or its whole 20 s, and passes alone: a build is waited for that never comes, as if the watch missed a change. May be what once kept `ista dev`'s page 30 s without Run main. Not looked into.
- [ ] Found by P8a, older than it (fails the same on the task branch at 7611ad4f39): `website/src/playground/page.nightly.test.ts`, "leaves Rollout's deploy to the person…" times out waiting for the count 1 of calls to answer after Run main.
- [x] P8a's review: a panel opened again at the same item after its section was folded by hand stays folded, so the link does nothing (Calls: open call 1, fold To answer, open call 1 again). `useChosenUntil` (`playground/kit/page-state.ts`) tells one opening from the next by the item's value, and a panel is given `session.item` alone. `View.open` already makes a new `opened` each time (`src/playground/page/view.ts`): lead by that identity, for every reader of `useChosenUntil`.
