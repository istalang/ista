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

## P5e

- [ ] Merge re-review, not blocking: capitalising a word is written twice in the panels (`capital`, `playground/panels/debugger/status.ts`; `titled`, `playground/panels/logs/logs.tsx`).
- [ ] P5e QA, outside the criteria: a timer due seconds ahead reads "Due now" in Clock while its "Move to it" is offered (the shop's `time.delay(2s)`, paused): `untilWords` rounds to the minute, the button compares exactly. One of the two decides whether a timer is due.
- [ ] P5c QA, outside its criteria: a `Time` held in a variable reads `Time{value: 1798622718006}` (the shop's `customer.since`, `placed.placedAt`), a struct of the std's own field, where W13 has `2026-12-29 10:00` for the same value in Database; and a struct with no name (`struct{…}`, a query's row) reads `{id: 2, name: "chair", price: 45}`.
- [ ] P5e review, for the lead: `functionName(start.key)` in `playground/panels/start/start.tsx` reads off a key what the interface now says as `start.name` (P5a).
- [ ] P3, for the lead to place: the fixture's two panels count what is outside the selection by `sameRan` (`src/playground/testing/fixture/host/held-panel.ts`, `outbox-panel.ts`), where the built-in panels and the ORM's count by the kit's `scopeOf` (a context a start began is inside it); the fixture is in the package, which cannot import the kit from the workspace, so the rule has two spellings until `scope.ts` has its home in the package.

## P1e

- [ ] P1e QA, for the lead to rule: a panel's bundle that succeeded keeps no reading of what rolldown looked for and didn't find (`src/cli/commands/dev/panels.ts`), so a file made where an import would now resolve first (`part.ts` beside `part/index.ts`) leaves the old bundle served until a file it read changes. A failed bundle is tried again at any change; rolldown tells nobody what it missed, so paying this is a resolver of our own noting each candidate, or a rebundle at every change.

## P5f

- [ ] Merge review: `src/playground/protocol/stream-steps.ts` is a stateful ring importing a runtime value, in the folder `contracts.md` §1 calls types only, and its mutable internals (`Step`, `Frames`' maps) are the wire shape of `recordStands.state`, which survives structured clone alone; give the ring a shared home outside `protocol/` and a stated wire shape.
- [ ] P2a review, for the lead to place (P1c's protocol): the page reads two facts out of a start's name, which is the session's own spelling (`src/playground/session/session.ts`, `'main'` and `` `${function}#${n}` ``): whether a start is the program's `main` (`mainStart`, `playground/panels/shared/run-words.ts`) and its number among the run's starts (`numbered`, `playground/kit/words/names.ts`). Carry both in the `start` event (or compare `start.function` with `build.taken.main`), and delete the constant and the regex.
- [ ] Merge review: `Awaited` (`src/playground/protocol/awaited.ts`) is a kind with four optionals, so `{ kind: 'timer' }` with no `until` typechecks, where its source (`Wait`) and its sibling (`RecordedValue`) are unions by kind; make it one, which is a change of `contracts.md` §3 and cheapest before a release.
- [ ] Merge review: the failure pair `{ message, trace }` is declared four times in the protocol (`StartEnd.failed`, `ContextState.panicked`, `RunEnd.panicked`, `Standing.error`) with two converters to one `Ended` (`session/run/starts-and-contexts.ts`), and `AppRequest` (`protocol/runner-told.ts`) declares `Turn`'s `start` and `call` again, passed as one another by structure (`session.ts`); name the pair once and derive `AppRequest` from `Turn`.
- [ ] P5b review, for the lead to place (P5a's contract): `Viewed.moments` is typed dense and holds holes (a moment not heard yet), so `stretchesOf`, `markStanding` and `stoodThen` each guard `undefined` against their own types; the projection is the one place to keep it dense or type it sparse.
- [ ] P5a review, recheck 8, not blocking: a `moment` now says three things twice, `what.on` and `stood.waits` of an `awaited`, `what.value` and `stood.returned` of a `returned`, `what.message` and `stood.error.message` of a `failed` (`contracts.md` §7.6 says so). One of each pair can go once the readers of `what` (`playground/view/history/`) read `stood`. (Paid since: whether a stop is told is decided before a change's moments are, so none is patched, and `Ended` is `StoodAs`.)

## P4b

- [ ] Final QA R5, its second half (P5e reopened): a `Decimal` among a log's fields reads quoted, `total="84.8"`. The fields reach the page as untyped JSON (`log.fields`), where a `Decimal` is its text, so the page cannot tell it from a `String`; the record tells one as `decimal`. The log would tell its fields as recorded values, as a start's result is told (session and runtime, P5a's).
- [ ] End-to-end QA, outside the criteria: in a real record a library frame whose caller was unwound first is shown alone, the person's frames beneath it gone for that step (`unwound` of `/std/runtime._serve`, then of `_serveInstance`, step 20 of the fixture's `main`: the debugger says "Variables of _serveInstance" and no line). The stack of a step is cut at the first frame that ended (`src/playground/session/record/stream-steps.ts`); either the run tells a callee unwound before its caller, or the page keeps showing the nearest step that has a frame of the person's.
- [ ] P5c QA, outside its criteria: in a program that opens its `Runtime` itself (`await Runtime.open(runtime.hostStore())`), the lines `main`'s stream runs for its contexts have a stack ending in the library (`block in requestLeave < block in delegate < _runJob < _serveInstance < _serve`), no `main` under it: `_serve`'s parent is `Runtime.open`'s frame, which returned. With the runtime opened for it, `main` is there (`stack-at-lines.test.ts`). The neighbour of the `_serveInstance` debt above.
- [ ] P5c, the record: what a function's last statement wrote is told with its `return`, which is no stop, so it shows in no replay.
- [ ] P5b stepping, p4a's (the lead placed it): a value a `case` binds is written beside its `await select`, not beside the `case` (final QA, W9's second half): the record tells what a statement changed on the statement's own line, and a `case` is none. It needs a site for a binding in the record.
- [ ] P5b review, for the lead to place (the record's contract): the record tells what a statement changed whole, on the statement's own step, also what it wrote many steps later, so the page infers which statements were over by a place from the shape of the steps (`statementsOver`, `playground/frame/code/line-marks.ts`: a frame's next step that is no call). A change told at the step it happened, or a statement's end told, would delete the inference.

## P5a

- [ ] P5e QA, outside the criteria: a call its stand-in described as `quiet` is still a step of a paused run. The shop paused holds at `connect`: the strip says "Forward lets through the answer to connect for main", the Debugger lists `call connect`, and Calls says "No calls yet". For the lead to rule whether plumbing is stepped through, and if so where it is shown.
- [ ] P5b QA, for the lead to place (P5a's contract, §7.1 and §7.3): a start's stream goes on recording steps while it stands `awaited`: `main` awaiting a context through `runtime.once` records, under its own frames, the std's serving of that context and the context's delegated call (the steps after its `awaited` moment's `step`). §7.3 gives a step to the first moment of its stream whose `step` is at least it, so those steps are owned by the start's next stop, its `returned`: the walk shows the line that made the call after the call's answer, at the time of the return, and Forward's order is not the order things ran. Seen in `playground/frame/timeline/walk-real-run.test.ts`'s program: `start:main` step 9 (line 9, in `requestLeave.lambda`) is a place of moment 9, after moments 3 to 8.
- [ ] Merge review: `Calls.madeByJob` (`src/playground/session/run/calls.ts`) finds a job's open call by `findLast` over every call, so two open calls of one job show one call for both waits, the class paid for `call` waits; and `anyOpen`/`allEnded` scan every call at each `pace()`. Tie a job's wait as a call's is tied, and keep counts.
- [ ] P5e review, not blocking: a timer is named by what waits and when it is due alone (`TimerNamed`: `of`, `at`), so `session/record/timers-set.ts` keys where one was made by the same pair, the first making standing. Two timers of one start or context due at the same instant (two `time.delay(1h)` in one `select`; a `delay(2h)`, then a `delay(1h)` an hour later) share a key: the second shows the line and the time of the first. Rooted in the protocol having no identity of a timer; a fix gives it one, never a wider key here.
- [ ] P5f QA: a crash answered into a context's job tells the start's `failed` before the context's `answered` and `failed` that caused it (the runtime tells the start, the session adds the context's as the run ends), and that start, which awaited the context, is told `failed` with no `answered` before it. `contracts.md` §7.1 orders one stream's change, not two streams'.
- [ ] P5a recheck 10 (7907946fb4), DRY, not blocking: "the wait a stream stands on" is chosen in four places by rules that only nearly agree: `StartsAndContexts.ended` (`first naming a frame ?? heard[0]`), the tail of `#failedAt` (first naming a frame, no fallback), `Moments.#stopped` (`waits[0]`), and the page's `frame-shown.ts` (first naming a frame). One named choice in the session, and the page reading what the session chose (a moment's site, `error.frame`), leaves one rule. Also `Stood.endedAt` means nothing without `end`: the two are one fact (`end: { what, at? }`).

## P5b

- [ ] P2a re-review nits, left so both approvals stand: `Transport.retry` is required though two of three transports stub it, beside an optional `lost` (`src/playground/page/transport.ts`); `{...outOfReach(lost)} className={…}` is written three times in `playground/frame/frame.tsx`; `second = 1000` is in `playground/kit/words/times.ts` and `playground/panels/debugger/use-now.ts`; a `defaulted` draft left to its default reads as missing with no problem noted, safe only while a struct reads it (`playground/kit/form/draft.ts`).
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

- [ ] P2c recheck, the second half for the lead to decide: `website/src/playground/examples.test.ts` reaches the session's test kits by path into `src/` (`sessionTest`, `pairedRunner`), as the workspace's own test page reaches the fixture; exporting them through `/playground/testing` makes two test kits shipped units of the package. (The first half is paid: the import over a bundle's table is `bundleImport`, `playground/web/runner-host.ts`.)
- [ ] P3: the shop's one run takes 11 s where a session and its runner share a thread (`examples/orm/page/shop-example.slow.test.ts`, by `sessionTest` and `pairedRunner`), so the test waits on the view itself, past `until`'s fixed 10 s. Where the time goes is not measured (the statement record of a hundred library modules is the first suspect); in a page's two workers and under `ista dev` the same run ends within seconds.
- [ ] Merge review, tests: a session's real-time seams are spelled in `dev-playground.ts`, `session-host.ts` and `thread-runner.slow.test.ts`; "wait until the view stands" in `session.test-kit.ts`, `dev.test-kit.ts` and the ORM's nightly test; "an example builds and runs to its end as a page runs it" in the site's `examples.test.ts`, the ORM's `shop-example.slow.test.ts` and `database.nightly.test.ts` (which also reaches `page-program.ts` by path where its siblings use the workspace's name).
- [ ] P5b stepping, seen once: `playground/local/dev-page.slow.nightly.test.ts`, "keeps every past moment drawn…", waited 30 s for Run main to be enabled right after the page opened (merged branch, a busy machine); 3 of 3 alone and 2 of 2 of the whole file since. Cause unknown: no build was taken in that time.
- [ ] Found by P1c, failing since P5h: `playground/page.nightly.test.ts`, "lays its panels out by the width of its own box", expects the panels' tabs in a column at 1280 px, where they are now in a row. Say what the layout is since the sizes a person drags, or mend it.

## P5h

- [ ] Last review, not blocking: `replaced` (`playground/web/editor/breakpoints/project-breakpoints.ts`) takes what is held off the view, so a file renamed or deleted before the session first answers after a reload sends nothing, and the session then restores its breakpoints under the old module. Take it from `read()`. Read from the code, not run.

## P6

- [ ] P2b's review: `package.json` says `"sideEffects": false`, and nothing enforces that no module of `src` is imported for its effect. A lint rule against unassigned imports in `src` would (`biome.jsonc`).

## Closed by the plan's rulings, once approved

- [ ] P3 QA, for the human to rule: the Database panel's Tables view lists the library's own tables (`_orm_done`, `_orm_migrations`), its Schema view leaves the library's out; the plan says neither.
- [ ] P5c, the record (P6): a future whose record says nothing of what it is of (`of: undefined`) reads `a future`, where the canvas has `no answer yet` (a delegated call's is told by its job since QA's round, `no answer yet` then `answered`; what is left is a future of code the run made no cause for); a runtime reads `Runtime`, where the canvas has `Store, open`: the record holds neither a future's settling nor what a library's struct stands for.
- [ ] P5f QA, not verified: a call of a function a context holds (§18, `held-calls/`) is the runtime's own (`Invocation.bookkeeping: 'heldCall'`), so its commit tells neither `called` nor `returned` of it. Whether a person should see it as a call into the context is not said anywhere.
