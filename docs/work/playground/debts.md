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
- [ ] P5a recheck 13 (2b3b1ab038), by reading, not reproduced, narrow: a step under way that comes to a breakpoint on its way ends in `Pacing.cameTo`, but stands at it only once `stepTo` goes on (`landed`, `session/pacing/step-to.ts`), after `Session.#quiet` has paced again. Plumbing already held at that quiet passes in between, `#hit.place` not being set yet. Ending a step and standing at its breakpoint in one go leaves no gap.

## P5b

- [ ] P5e (the refactor), for the lead to place: a `Time` that crossed as JSON (a call's arguments and answer, a start's result) still reads as its text, `"2026-12-29T10:00:00.000Z"`: its schema is `{type: "string"}` with nothing saying it is a time, so `playground/kit/words/values.ts` cannot tell it from a `String`. The interface's schema would mark it (`format`), then the reader writes it by `stamp` as the record's reader does.
- [ ] P5e review (the refactor), not blocking: what a command threw is still worded by hand outside the panels and the kit, now that the package gives `thrownMessage`: `saying` (`playground/view/base-session.ts`) and `playground/frame/timeline/controls/stepping.ts` by `String(error)`, which says `Error: …` where a panel says the message alone, and `said` (`playground/frame/dock/panel-modules.ts`), a copy of `thrownMessage` word for word. To go with this phase's `resultOf` in the frame and the views (Q4-b); `local/local-page.tsx`, `web/web-shell.ts` and `web/editor/breakpoints/project-breakpoints.ts` read an answer by hand too.
- [ ] P2a re-review nits, left so both approvals stand: `Transport.retry` is required though two of three transports stub it, beside an optional `lost` (`src/playground/page/transport.ts`); `{...outOfReach(lost)} className={…}` is written three times in `playground/frame/frame.tsx`.
- [ ] Reopened P2a, reviewer's note, not blocking: a `BaseSession` holds `selection`, `starts`, `contexts` and `build` twice, as the `PageSession` names them and under `viewed`, and the frame and its panels still read them off `viewed` (`viewed.selection` in a dozen places: `playground/panels/debugger/`, `playground/frame/timeline/`, `header.tsx`, `logs/lines-logged.ts`), where the banner of `playground/view/base-session.ts` says what the contract names is read by its name. One snapshot, so they cannot disagree; the rule is kept for `manifest`, `item`, `start` and `select` alone. Either read all of them by the contract's name, or say in the banner which the rule covers.
- [ ] After an example is picked, the Debugger flashes "Stopped · Panels show what they last held" for ~75 ms, even when nothing ran (P5d QA).
- [ ] At 390 px the header is 61 px and the picker's button loses the word "Example", its accessible name with it (P5d QA).
- [ ] `status.ts` `asks` says "answer the calls" for any async extern, also where host modules answer them all (P5d review).
- [ ] P5b review, what is left of it after P5h, whose frame reads the code once for the page: `stretchesOf(viewed.moments)` is derived again at every call in several places, `standingMarks` and `lookedMarks` at every render, which `playground/web/editor/editor-marks.ts` makes up for by comparing the marks as JSON (`written`); and `useStepping` asks the stack the debugger asks (`useStoodPlace`, `useStack`). Memoize by the view's own immutable values (`memo`).
- [ ] P1c's review: a page whose server is of another version, which loading it again did not cure (a page kept by a cache), says "Lost the connection… Trying again", and only a command's refusal says why, which the frame takes none of while it is lost. `Transport`'s `lost` should carry why, `Viewed.lost` hold it and `lostStrip` (`playground/frame/message/strip.ts`) word it: load the page again.

## P3

- [ ] Merge review: `recordingBase.hold` takes any call (`src/playground/testing/recording-base.ts`) where the runner's `baseOf.hold` refuses one not its own or with no future (`runner/connected-stand-ins.ts`): a plug-in's test passes where a run refuses. One rule, read by both.
- [ ] Merge review, the root of several debts above (`heard`/`latest`, `counted`, the "types only" rule): a host half and a panel have no light entry to take values from, so each plug-in writes again a Result's JSON (`_type: 'Ok'` in the fixture's `mail.ts`, the ORM's `database.ts` and `statements.ts`, the site's hosts, beside `successOf`/`failureOf` in `src/playground/page/result-sides.ts`), whether the run ended (`lives`, the ORM's `database-panel.tsx`, beside `isEnded` in `playground/view/run.ts`), `thrownMessage`, and unwrapping a `done` answer (five places). Give the Result's sides a home beside `resultVariants` exported by `/host`, and the rest to the kit.
- [ ] P3, for the lead to place: the scratch file of `examples/orm/library/host/sqlite/playground.ts` stays in the system's temporary folder when `ista dev` ends (one per process, emptied when a runner loads the module, a few kilobytes): a runner is a thread the session terminates, so no exit handler of the module runs. Removing it needs a scratch folder the dev server owns and removes, given to a host half through `Base`; not built for one plug-in.
- [ ] P3 review: `heard` and `latest` (`examples/orm/library/host/playground/database.ts`) are no database's: any stand-in that describes its calls as they are asked and settle, and publishes again after, needs both (the fixture's `mail.ts` describes by hand). With a second plug-in that does, they are the base's to give (`Base`), not each plug-in's to write.
- [ ] Merge review, the ORM plug-in: the library's `DbError` as JSON has three names (`DbError` in `host/database.ts`, `Refusal` in `host/playground/shown.ts`, a cast in `resultWords`); the panel's `page` path is resolved against the host file, not the module declaring it, so three files agree by folder depth with no word of it; `cellWords`, `refusalWords` and `failureOf` each name two things.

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
