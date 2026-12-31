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

## P5b

- [ ] P5b review (261f0db99b), derived once: the outline of a stream, all its steps without their values, is made again at each question (`StatementRecord.outline`, `src/playground/session/record/statement-record.ts`): by `variables`, only to say which frames are waited for, by `stepTo`, again at each look of `isThere`, and by `places`. The window it walks went from 25,000 steps to 100,000. Measured on a loop of std calls, 68,510 steps held: a stack takes 38 ms at every place of a drag, a step 55 to 75 ms, in which the session does nothing else; `run-kept.ts` counts the stack's own reading alone. Keep the outline for as long as the stream stands so (`memo`), and read who waits for a frame from the ends of the stack's frames.
- [ ] P5b review (261f0db99b), docs: `docs/arch/definition.md`, "Recording", still says `isToldByStatement` reads `written`; it reads `variables` now. `contracts.md` §7.1a is left with a blank member in `Site`.

## P2c

- [ ] P2c wave 4 review: the shop's two slow tests (`examples/orm/page/shop-example.slow.test.ts`, `shop-stacks.slow.test.ts`) still take about 33 s each under vitest, whose `prepareStackTrace` decodes the program's megabyte `data:` address at every stack read (measured by P2c, `reports/p2c.md` REOPENED 3, with two ways out). The product's half is paid (`textModuleAddress`).

## P6

- [ ] P4b, for the lead to place (the record's contract): what a statement gives that is written in blocks is told beside its arm's last line, not beside itself: `const chosen = await select:` writes `chosen` beside the last line of the case that won, and a `match` or an `if` giving a value does alike (`src/runtime/run/compiled/recording/recorded-writes-and-values.test.ts`, "tells what a `case` binds"). The record gives a write to the statement its frame last began, and each block's tail begins one. It needs the write told of the statement it is of.
- [ ] P4b, what is left of Q3-a: a `variables` answer still reads its stream's whole outline to say which frames are waited for (`StatementRecord.variables`, `framesWaitedFor` over `callsIn`, `src/playground/history/`), tens of thousands of steps for one stack, where the stack itself is now read on from the last. Keep the calls told of a stream while it stands unchanged, and lay the stack's frames over them (`callsIn` builds both anew at each call).
- [ ] P2b's review: `package.json` says `"sideEffects": false`, and nothing enforces that no module of `src` is imported for its effect. A lint rule against unassigned imports in `src` would (`biome.jsonc`).
- [ ] Close re-read: `Calls.#byJobs` mirrors `#madeBy` (`session/run/calls.ts`), read once: derive it.
- [ ] Final QA (`research/exploratory-qa-4.md` § Rough), R1: the first breakpoint pressed in a library's file, in the web, shows nothing for about 4 s, then its dot.
- [ ] Final QA, R2: the two edges tell a value that is not their size until dragged (the side panel says 180 and is 272 wide), and no greatest one.
- [ ] Final QA, R3: the words for where one stands name a library's file and not one of the person's ("main, line 29" is `purchase.ista:29`).
- [ ] Final QA, R6: neighbouring places can look the same but for the step's number (`main`, line 22, places 32 to 34 of Leave after an answer), so a key pressed there seems to do nothing.
- [ ] P5b, seen three times under load: `src/cli/commands/dev/dev-playground.test.ts` ("is built with nothing else touched", another case each time) takes 0.6 s or its whole 20 s, and passes alone: a build is waited for that never comes, as if the watch missed a change. May be what once kept `ista dev`'s page 30 s without Run main. Not looked into.
- [ ] P8c, found, older than it: a statement that read no row (a `select` with no match) is worded "nothing written" by the database plug-in (`examples/orm/library/host/playground/database.ts` `gaveWords`), as before P8c: a result does not say whether it was a read, so the words cannot ("no rows" would be true of both).
- [ ] P8c's review: a row of a side panel (icon, name, count at its end) is styled by hand in `examples/orm/library/host/playground/databases-panel.tsx`, beside the explorer's own (`playground/frame/code/explorer/tree-row.tsx`), and their hover differs. A plug-in cannot import `frame/`, so the kit needs the one row, which both use; the next plug-in with a list would copy it again.
- [ ] P8c's QA, older than it: an insert or update with `returning` is worded "1 row read" (`gaveWords`, `examples/orm/library/host/playground/database.ts`): the shop's `insert into "orders" … returning` at `purchase.ista:39` says so. The drawing has "1 row written" for that line.
- [ ] Found by P8a, older than it: `website/src/playground/page.nightly.test.ts`, "leaves Rollout's deploy to the person…" is flaky. It timed out waiting for the count 1 of calls to answer after Run main in P8a's run and in one on the task branch at 7611ad4f39, and passed in QA's run of P8a.
- [ ] P8b's QA, not P8b's (as slow at `e10ab3dd91`): in the site's Leave request example, moving the clock about 60 days ahead (Go to `2027-03-01 10:00` from 31 Dec, some 30 reminders for each of two contexts) freezes the page for 21 to 24 s with Debugger open, and 50 s with Calls open (measured once), on the dev server's page. Stop cannot be pressed meanwhile.

## Waves 5 and 6 read whole (quality reviewer, `353745acae..904efd55d1`)

A second witness: check each against the code before paying it. The first two are to pay before the task closes.

- [ ] `useStanding` (`playground/frame/places/panel/panel-standing.tsx`) is the one reading of a panel, and every `Count` (an icon, a section's head, a tab) pays the whole of it: a session made anew (`runThere` over the view) and the panel's element built, to read `report`. Not measured. To look at with the freeze P8b's QA filed (a clock moved 60 days, 21 s with Debugger open, 50 s with Calls): the count's reading could be `report` alone, and a panel's session made once a view.
- [ ] After wave 6, same run: `examples/orm/page/page.nightly.test.ts`, "shows the shop on a database…" failed once beside the ten other files ("Waited for the panel Databases to be listed"), and passes alone.
- [ ] Final QA 5, R1: Next due names its timer "re…" once the time has a year, at 1440 px too.
- [ ] Final QA 5, R2 (ruled, `decisions.md`): a failed attempt's errors are forgotten once the texts are the build in use's own again; today a later edit brings them back and paints a right line red.
- [ ] Final QA 5, R5: the shop's first comment points to a "Database panel" that is gone.
