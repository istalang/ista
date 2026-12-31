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

## P5a

- [ ] P5a recheck 12 (3c663299bb), derive never mirror, not blocking: the `timer` event is now all derived from what the page already holds, the waits of its starts and contexts and the clock (`timersWaiting`, `src/playground/history/waits-stood.ts`), and `runThere` derives it so for a place in the past. The session still tells it, the projection still stores it, and `timersOf` (`playground/view/timers.ts`) then finds by name the very wait each timer was read off. The page deriving it at the present too, each with its wait, would delete the event, the held field and that search. To check first: the event stands as the runner last went quiet, where the waits move at once.

## P5b

- [ ] P5b review (0c7c659c78), cohesion, not blocking, once P5a is merged (`frame-shown.ts` is its): the stack at the place looked at is read by the timeline and by the debugger, yet it lives among the debugger's own frames (`playground/panels/debugger/frames/stack-there.ts`, with `line-stood.ts`, `record-of.ts`), so the frame's `timeline/controls/stepping.ts` reaches into a panel. Move the reading to `playground/view/history/`, where it was, and `standingPlace` with it; the panel keeps `shownFrame` and what it draws.

## P2c

- [ ] Seen once by P5e on the merge with P1c, for the lead to place (`ista dev`'s, P2b's before): `src/cli/commands/dev/dev-playground.test.ts` "tells the page of a panel whose file was edited, that panel alone, and bundles it again" timed out at 20 s waiting for the panel told changed, in a run of the playground's whole quick tier on a busy machine; 3 of 3 of the file alone since, about 10 s each. Cause unknown: the edit is heard through the file watcher.
- [ ] P2c recheck, the second half for the lead to decide: `website/src/playground/examples.test.ts` reaches the session's test kits by path into `src/` (`sessionTest`, `pairedRunner`), as the workspace's own test page reaches the fixture; exporting them through `/playground/testing` makes two test kits shipped units of the package. (The first half is paid: the import over a bundle's table is `bundleImport`, `playground/web/runner-host.ts`.)
- [ ] P3: the shop's one run takes 11 s where a session and its runner share a thread (`examples/orm/page/shop-example.slow.test.ts`, by `sessionTest` and `pairedRunner`), so the test waits on the view itself, past `until`'s fixed 10 s. Where the time goes is not measured (the statement record of a hundred library modules is the first suspect); in a page's two workers and under `ista dev` the same run ends within seconds.
- [ ] Merge review, tests: a session's real-time seams are spelled in `dev-playground.ts`, `session-host.ts` and `thread-runner.slow.test.ts`; "wait until the view stands" in `session.test-kit.ts`, `dev.test-kit.ts` and the ORM's nightly test; "an example builds and runs to its end as a page runs it" in the site's `examples.test.ts`, the ORM's `shop-example.slow.test.ts` and `database.nightly.test.ts` (which also reaches `page-program.ts` by path where its siblings use the workspace's name).
- [ ] P5b stepping, seen once: `playground/local/dev-page.slow.nightly.test.ts`, "keeps every past moment drawn…", waited 30 s for Run main to be enabled right after the page opened (merged branch, a busy machine); 3 of 3 alone and 2 of 2 of the whole file since. Cause unknown: no build was taken in that time.
- [ ] Found by P1c, failing since P5h: `playground/page.nightly.test.ts`, "lays its panels out by the width of its own box", expects the panels' tabs in a column at 1280 px, where they are now in a row. Say what the layout is since the sizes a person drags, or mend it.

## P5h

- [ ] Last review, not blocking: `replaced` (`playground/web/editor/breakpoints/project-breakpoints.ts`) takes what is held off the view, so a file renamed or deleted before the session first answers after a reload sends nothing, and the session then restores its breakpoints under the old module. Take it from `read()`. Read from the code, not run.

## P6

- [ ] P4b, for the lead to place (the record's contract): what a statement gives that is written in blocks is told beside its arm's last line, not beside itself: `const chosen = await select:` writes `chosen` beside the last line of the case that won, and a `match` or an `if` giving a value does alike (`src/runtime/run/compiled/recording/recorded-writes-and-values.test.ts`, "tells what a `case` binds"). The record gives a write to the statement its frame last began, and each block's tail begins one. It needs the write told of the statement it is of.
- [ ] P4b, what is left of Q3-a: a `variables` answer still reads its stream's whole outline to say which frames are waited for (`StatementRecord.variables`, `framesWaitedFor` over `callsIn`, `src/playground/history/`), tens of thousands of steps for one stack, where the stack itself is now read on from the last. Keep the calls told of a stream while it stands unchanged, and lay the stack's frames over them (`callsIn` builds both anew at each call).
- [ ] P2b's review: `package.json` says `"sideEffects": false`, and nothing enforces that no module of `src` is imported for its effect. A lint rule against unassigned imports in `src` would (`biome.jsonc`).

## Closed by the plan's rulings, once approved

- [ ] P3 QA, for the human to rule: the Database panel's Tables view lists the library's own tables (`_orm_done`, `_orm_migrations`), its Schema view leaves the library's out; the plan says neither.
- [ ] P5c, the record (P6): a future whose record says nothing of what it is of (`of: undefined`) reads `a future`, where the canvas has `no answer yet` (a delegated call's is told by its job since QA's round, `no answer yet` then `answered`; what is left is a future of code the run made no cause for); a runtime reads `Runtime`, where the canvas has `Store, open`: the record holds neither a future's settling nor what a library's struct stands for.
- [ ] P5f QA, not verified: a call of a function a context holds (§18, `held-calls/`) is the runtime's own (`Invocation.bookkeeping: 'heldCall'`), so its commit tells neither `called` nor `returned` of it. Whether a person should see it as a call into the context is not said anywhere.
