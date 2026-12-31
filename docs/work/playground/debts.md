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

- [ ] P5e QA, outside the criteria: a call its stand-in described as `quiet` is still a step of a paused run. The shop paused holds at `connect`: the strip says "Forward lets through the answer to connect for main", the Debugger lists `call connect`, and Calls says "No calls yet". For the lead to rule whether plumbing is stepped through, and if so where it is shown.
- [ ] P5b QA, for the lead to place (P5a's contract, §7.1 and §7.3): a start's stream goes on recording steps while it stands `awaited`: `main` awaiting a context through `runtime.once` records, under its own frames, the std's serving of that context and the context's delegated call (the steps after its `awaited` moment's `step`). §7.3 gives a step to the first moment of its stream whose `step` is at least it, so those steps are owned by the start's next stop, its `returned`: the walk shows the line that made the call after the call's answer, at the time of the return, and Forward's order is not the order things ran. Seen in `playground/frame/timeline/walk-real-run.test.ts`'s program: `start:main` step 9 (line 9, in `requestLeave.lambda`) is a place of moment 9, after moments 3 to 8.
- [ ] Merge review: `Calls.madeByJob` (`src/playground/session/run/calls.ts`) finds a job's open call by `findLast` over every call, so two open calls of one job show one call for both waits, the class paid for `call` waits; and `anyOpen`/`allEnded` scan every call at each `pace()`. Tie a job's wait as a call's is tied, and keep counts.
- [ ] P5e review, what is left of it after P5f: a timer has its identity now (`Awaited.timer`, the id of the future it fills in its run) and where one was made is kept by it (`session/record/timers-set.ts`), but the Clock's rows and the `timer` event are still a run's earliest instant (`TimerNamed`: `of`, `at`; `waitsFor` in `playground/view/timers.ts` finds the wait by `until`), so two timers of one start or context due at the same instant show one row, with the first wait found. A row each, with its own line, and a test of it.
- [ ] P5f recheck, for the lead to rule: a call that returned into a context still waiting is a `returned` moment with no value anywhere on it (`stood` is `waiting`; `contracts.md` §7.1 says its value is its caller's to show), where the moment carried it before, and `moments.test.ts` asserted it ("a call into a context that waits"). No reader shows it today. What a call returned is a fact of what happened, not of how the stream stands, so the two only coincide when the context rests: keep `value` on the `returned` moment, or confirm that history need not hold it.
- [ ] P5f QA: a crash answered into a context's job tells the start's `failed` before the context's `answered` and `failed` that caused it (the runtime tells the start, the session adds the context's as the run ends), and that start, which awaited the context, is told `failed` with no `answered` before it. `contracts.md` §7.1 orders one stream's change, not two streams'.
- [ ] P5a recheck 10 (7907946fb4), DRY, not blocking: "the wait a stream stands on" is chosen in four places by rules that only nearly agree: `StartsAndContexts.ended` (`first naming a frame ?? heard[0]`), the tail of `#failedAt` (first naming a frame, no fallback), `Moments.#stopped` (`waits[0]`), and the page's `frame-shown.ts` (first naming a frame). One named choice in the session, and the page reading what the session chose (a moment's site, `error.frame`), leaves one rule. Also `Stood.endedAt` means nothing unless `as` says the stream ended (`endOf`, `session/run/moments.ts`): where it ended belongs with how.

## P5b

- [ ] P5b review (0c7c659c78), cohesion, not blocking, once P5a is merged (`frame-shown.ts` is its): the stack at the place looked at is read by the timeline and by the debugger, yet it lives among the debugger's own frames (`playground/panels/debugger/frames/stack-there.ts`, with `line-stood.ts`, `record-of.ts`), so the frame's `timeline/controls/stepping.ts` reaches into a panel. Move the reading to `playground/view/history/`, where it was, and `standingPlace` with it; the panel keeps `shownFrame` and what it draws.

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
