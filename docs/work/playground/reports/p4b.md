---
status: done
---
PHASE p4b — done

SHIPPED: The statement record kept by the session. Every playground build records; the runner
passes the runtime's events on raw, in stretches, a stream per start and per context
(`streamOf`); the session keeps the last steps of each (10,000, `SessionSeams.stepsKept`) with
the calls' state before them (`src/playground/session/record/`). `steps { stream, from, to }`
(inclusive) and `variables { stream, at | frame }` answer with names resolved and values as
`RecordedValue`; a `record` event tells each stream's span and that earlier steps were dropped.
A context event says the `function` it runs and its first `input`. Also: `test/run-path.test.ts`
green again; a start the runtime refuses fails that one start (no schema pre-check).

DEVIATED:
- Streams are owned by a record a host binds: `HostBinding.recording?: Recordings`
  (`new Recordings(listening)`), not a listening function (contracts §4 "to settle").
- A call's wait and `HostCall` carry the future's id; `called` tells `fills { in, future }`;
  `awaitedBy`'s search is deleted.
- A wait carries `frame` (`Wait.frame` from the runtime), not a step: QA showed a step goes stale
  as the ring moves. `variables { stream, frame }` reads that running frame as it stands now.
- One shape for what is awaited: `Awaited` (`protocol/awaited.ts`); `WaitShown` extends it, a
  recorded future's `of` is one. No `FutureOf`.
- What a context runs: the function a block of one call calls (short form, or the same in
  braces), read from the build (`record-names.ts` `soleCalls`), with that call's first input; any
  other block is named as itself, no input.
- `SessionSeams.record` / `RecordReader` removed (the session keeps its own record).
- Lead-approved (A): only the start half of the codec-refusal debt is paid; a call into a context
  keeps the runner's schema pre-check.
- contracts.md §2, §3, §4 amended on this branch (lead-approved), in commits of their own.

PLAN IMPACT:
- P2a/P2b/P2c: read `WaitShown.frame` (not `step`); ask a wait's stack with
  `variables { stream, frame }`; render a wait and a future's `of` by one `Awaited` renderer;
  `RecordedValue` is a real union (ints as `{ kind: 'int', text }`, named fields);
  a statement's `site` may be undefined; `steps` is inclusive at both ends.
- Merge: contracts.md will conflict with the task branch (§3, §6 changed there); mine to resolve
  at `herd phase update p4b`.
- `test/exported-names.test.ts` is red on the task branch (fixture panels both export `report`);
  not this phase's, filed.

DEFERRED:
- `restored` through a session: the page protocol has no retry, so it is covered at unit level
  only (`stream-steps.test.ts`, P4a's `recording.test.ts`).
- The debugger end to end in both shells: the lead's, after merge.

DEBT FILED:
- [ ] For the human to place: a call into a context with unfit arguments still needs the
  runner's schema pre-check; the owning fix is a durable-world segment rollback (debts.md, with
  what was measured).
- [ ] `test/exported-names.test.ts` fails on the task branch since P1c (`report` exported by two
  fixture panels).
- [ ] (reviewer's, for P2b or P2c with the event-log cap) the log keeps one `record` event per
  stretch though only the latest of a stream stands.
Paid: streams keyed by the listener; `RecordedValue` as `unknown` and the fixtures; `awaitedBy`'s
guess; the `input-check.ts` casts; `run-path.test.ts`.

QA (rani, r30), first verdict, verbatim:
> VERDICT: fail (herd verdict p4b changes) — tests committed as 1cbd82d2fa
> The four done-when criteria of plan § P4b hold and are covered by statement-record.test.ts. Two things fail once a stream passed its size.
> VIOLATIONS
> 1. contracts.md §3, `start`/`context` event: a wait carries "the `step` of its stream's record it stands at, where that is kept" — vs a wait keeps a step number its stream already dropped, and `variables` at it is refused. […] Reached at the default size too: main awaits a context while its live run goes on serving that context's jobs in main's own stream.
> 2. design.md §2.4: "the current stack and variables, and the saves, are kept whatever is dropped" — vs a waiting context's variables can't be read once the step its frame stands at left the window […]
> UNCOVERED
> - design §2.4 "a stretch that failed and runs again … recorded once" through a session: the page protocol has no retry, so `restored` can't be reached from a session; covered at unit level only.
> - The lead's end-to-end ("the debugger steps through a real record in both shells") — not this phase's fast tier.
> ROOT CAUSES
> - The fold keeps the present […] but the only read is by a step number inside the window […] "where a frame stands" is modelled as a window step, not as the frame.
> - A wait's `step` is computed once, when the wait is told, and stored in the `start`/`context` event: a derived value mirrored, never re-derived as the window moves.

QA, final, verbatim:
> p4b re-examined at b7a444b789: VERDICT pass (herd verdict p4b approve). Both violations closed: a wait now names its frame (no step to go stale), and variables { stream, frame } reads the running frame as it stands past the ring — context job (n=20, total=190) and main both read with stepsKept 3. contracts.md §3/§4 amended to match. Checked: empty window, ended frame refused, playground session+page tests 82/82, typecheck and lint clean. Uncovered as before: restored through a session (no retry in the page protocol), unit-level only.

REVIEW (lida, r28), first verdict: changes required, six must-fix (a wait joined to its step by
name and line; a context's function inferred from event order; two shapes for what is awaited; a
second offset-to-site; a second walk of `Shown`; contracts.md untouched) and four hot-path items.
All fixed. Recheck 1, verbatim:
> REVIEW: phase P4b recheck (845fced42f, b614f45165, 76e32e0c61). VERDICT: approve.
> All six must-fix items are resolved […] The 5 record test files pass (38 tests); I ran nothing wider.
> Withdrawn: constant-evaluator.ts:164 is no Site, so it was never a third copy.
> One thing to keep in mind, not blocking: what a context runs is still read from a shape, now the build's (record-names.ts soleCallOf reads the IR: one statement, one written call). It degrades honestly to the block's own name and is tested for short, braced and longer blocks; if lowering ever marks what a once/call block runs, that mark should replace it.
> Debt filed and committed: the event log keeps a record event per stretch (debts.md).

Recheck 2 (after QA's fix), verbatim:
> REVIEW: phase P4b recheck 2 (b7a444b789, 1cbd82d2fa). VERDICT: approve.
> The change is a simplification in the direction of the first finding: a wait says its frame and `variables { frame }` reads that frame from the present state, so the wait no longer depends on the window, and `standsAt`/`stepOf` and their seam are gone. Contracts and arch doc follow. No leftover reader of `WaitShown.step`; the record tests pass (3 files, 20 tests), nothing wider run.
> Nit, your call: a frame that runs no more is refused with "The record holds no such step."; and `variables { frame }` answers `step: span.last`, which is first-1 on an empty window.

RISK:
- The reviewer's two nits are left as they are (a code change would reopen both approvals): the
  refusal's wording for an ended frame, and `step` being `first - 1` on an empty window.
- `soleCalls` reads the IR's shape; a lowering mark should replace it if one appears.
- A future's cause is lost only for a future told with no `frame` after a durable run was read
  back (contracts §4).
- Floor at b7a444b789: typecheck, lint, layers, knip, cohesion, citations clean; quick tests of
  `src/playground src/runtime test` pass but `test/exported-names.test.ts` (above). No full verify.

---

PHASE p4b, reopened — done

ISSUE: an endless loop could not be stopped in either shell: the runner posted the record a
stretch per 512 events as fast as the loop span, and the session told a page event per stretch.

SHIPPED: The runner tells a stream by itself at most once per 250 ms (its first stretch at once,
and always before anything else it tells), and what gathers meanwhile is bounded: past
`stepsKept` events they are let go and the stream is told whole, as it stands (`recordStands`,
`StreamSteps.state` / `stands`), which the runner keeps beside for that. So what is posted is
bounded in size and rate whatever the run does, a stop is answered, and a page gets a `record`
event a few times a second. Both red tests are green ("stops an endless loop while the page
stays alive": `playground/web/end-to-end.nightly.test.ts`, `playground/local/dev-page.slow.nightly.test.ts`).
No-page tests: `src/playground/runner/thread-runner.slow.test.ts` (a real thread, an endless
loop: tellings bounded, the loop's count read after the stop; red with the bound off, 10,787
tellings against 14) and `told-record.test.ts` under a forced clock.

DEVIATED (contracts.md amended, told to the lead):
- §2: `load` gains `stepsKept`; new told `recordStands { of, state }`.
- §4: the rate and size rule above.
- `StreamSteps` moved to `src/playground/protocol/stream-steps.ts`: kept on both sides.

PLAN IMPACT: a custom runner host (a shell's own) need change nothing; a session's `load` now
carries `stepsKept`. What a killed runner had not told yet is lost: up to 250 ms of a loop's
last steps.

DEFERRED: none.
DEBT FILED: none.

REVIEW (lida, r28), recheck 4, verbatim:
> REVIEW: phase P4b recheck 4 (d6c6fde28b). VERDICT: approve.
> The fix is at the owner (the runner bounds what it posts in rate and size), reuses StreamSteps for the state instead of a second fold, and the rejected alternatives are written beside it. Contracts, arch and reuse docs follow. told-record, stream-steps and the session record tests pass (4 files, 26 tests); nothing wider run.
> Worth a look, not blocking (validate yourself, a second witness only):
> 1. Cohesion: `StreamSteps`, a stateful class of ~430 lines, now lives in `protocol/`, a folder whose other files are types or one-line helpers. The banner says why (both sides keep one), but a neutral home beside the protocol (e.g. a `record/` folder both may import) keeps protocol/ as "what is said", if the layers allow it.
> 2. Cost: every event now goes through a second `StreamSteps.heard` in the runner, always, to serve the overrun case. Bounded and argued, but worth one measurement of a tight loop before and after.
> 3. A stream told by `recordStands` skips `#names` for the events let go; the banner relies on the first stretch (512 events, told at once) holding the calls that name a context. True for the shapes tested; a context whose block does much library work first would stay unnamed.

QA (rani, r30), verbatim:
> p4b re-examined at d6c6fde28b: VERDICT pass (herd verdict p4b approve). The bounded telling keeps P4b: a stream told as it stands leaves the session as one that heard every event (steps, numbers, stacks, variables written by dropped steps), and the read by frame still holds. Added 743e7b8b1a: a property over random runs, rings and cut points that a stream standing as told then goes on exactly as one that heard everything (passes). Checked: src/playground quick 125/125, thread-runner.slow 3/3, typecheck and lint clean. One accepted edge, not a violation: what a context runs is named from events only, so a context whose first authored call came after its first 512 events AND inside an overrun stretch would go unnamed; its block is its stream first call, so not reachable today. Uncovered as before: restored through a session.

RISK:
- The reviewer's three notes are not acted on: the home of `StreamSteps`, the runner's second
  fold per event (not measured), and context naming outside the first stretch (not reachable
  today, per QA).
- Floor at d6c6fde28b: typecheck, lint, layers, knip, cohesion, citations clean; quick tests of
  `src/playground src/runtime src/cli test playground website` pass (741 files). The other
  nightly and slow tests were not run.

---

PHASE p4b, reopened for merge review 1 — done

SHIPPED (this phase's findings of `research/merge-review-1.md`):
- Must-fix 3: one `RunNamed { kind: instance | live, name }` (`src/runtime/instance-state.ts`,
  read off a run by `Instance.named`) replaces `Maker`, `WaitingTimer { instance, live }`,
  `RecordStream { name, durable }` and the reading of `HostCall.effect`'s absence. The runner has
  one converter, `ranBy`.
- Must-fix 6: a command whose handler throws is refused in `Session.send`; the web dispatch's own
  catch and the shell commands' are gone. Test first, red: a malformed `clock` command.
- Must-fix 7: how each event kind is held is one typed table (`session/event-log.ts` `held`); a
  kind not listed does not compile.
- Of 10: `LogLevel` in both protocols; `rootHost` in `src/live/standalone.ts` and the fixture kit;
  `paceLive` and `deployedStart` over one `ownWorlds` (`src/runtime/program.ts`).

REPORTED, NOT FIXED AS PROPOSED:
- Must-fix 5: the runner converting the record is contradicted by the code: a recorded future
  carries its cause inside any value (`recording/shown.ts`), so it is a walk of every value of
  every event in the run's hot path, and a second type of every event. Done instead: one
  function, `timeTold` (`protocol/time-told.ts`), used by the runner for waits and by the
  session where it reads a recorded value; `awaited` takes one shape. The arch doc's sentence on
  the one converting edge needs the record named as its exception (the lead's).
- Of 10, `cli/hosts/program-hosts.ts:57`: that literal is the input of `hostAddress`, the maker
  for a file, whose message path is the resolved file; `rootHost` would say the name as typed.

DEVIATED / PLAN IMPACT:
- Host API: `HostCall.instance` is `HostCall.by` (a `RunNamed`), `NativeContext.instance` is
  `.by`; the hosted-app example follows. A host-API doc outside src, examples, website and
  skills would be stale (reviewer's note).
- Files moved: `src/playground/protocol/record/{record-protocol,stream-steps}.ts`. No message
  shape, `PanelSession` or `Frame` changed.
- `playground/web/session/session-dispatch.ts` (P2c's) lost its catch: 3 lines.

DEBT FILED: none.

REVIEW (lida, r28), recheck 6, verbatim:
> REVIEW: phase P4b recheck 6 (105013639c .. 3195f33e6c, seven commits). VERDICT: approve.
> All seven reduce shapes to one home, in the direction of the earlier findings: `RunNamed` replaces `Maker`, `RecordStream` and the instance+flag pairs (and the "effect key means instance" inference in told.ts); `timeTold` is the one conversion of a wait's time; the event log's three lists are one typed table that fails to compile on a new kind; `protocol/record/` groups the record's files (my cohesion note of recheck 4). Affected quick tests pass (9 files, 71 tests); nothing wider run.
> To fix, small:
> 1. Stale citation: `src/playground/protocol/ran-by.ts:6` still names `runtime/host/binding.ts Maker`, which is gone; it is `RunNamed` (`instance-state.ts`).
> Worth a thought, not blocking:
> 2. `Session.send` now turns anything a handler throws into `refused(why)`. Right for a shell that throws on purpose, but a broken invariant (`unreachable`, a TypeError) in any handler now reaches the person as a refusal and is logged nowhere. Consider refusing only what is thrown as a refusal, or logging the rest.
> 3. `HostCall.instance` became `HostCall.by` and `NativeContext.instance` `by`: a host-API rename. The hosted-app example follows; I found no other reader in src, examples, website or skills, but a doc of the host API outside those would be stale.

Recheck 7, verbatim:
> REVIEW: phase P4b recheck 7 (e629df7d74). VERDICT: approve. The stale citation in ran-by.ts now names `RunNamed` in instance-state.ts; nothing else changed. Notes 2 and 3 of recheck 6 stand as notes.

QA (rani, r30), verbatim:
> p4b re-examined at e629df7d74: VERDICT pass (herd verdict p4b approve). The refactors keep the record: steps, variables by step and by frame, the ring, and a stream told as it stands all hold. Added 5-line gap cover in record-limits.test.ts (my commit on top): a variable holding a timer future says its due time as a number, the same as the wait on it — the one conversion ec5f907514 moved that no session test read. Checked: src/playground quick 129/129, typecheck and lint clean. Not run: slow and nightly tiers. Uncovered as before: restored through a session.

RISK:
- The reviewer's note 2 is not acted on: a handler's broken invariant now reaches the person as
  a refusal and is logged nowhere (the merge review asked for the one catch).
- Floor at 3195f33e6c: typecheck, lint, layers, knip, cohesion, citations clean; the whole quick
  tier passes (747 files). Slow and nightly tiers not run.

---

PHASE p4b, reopened for a library's steps pushing out the person's — done

SHIPPED (563b9cfa3c, 70227664e3, a4c93b23f0):
- A stream keeps two windows of `stepsKept` each: the steps of the author's frames, and those of
  every other's (a library's lines, the std's calls). A library's steps never push out the
  person's; memory stays bounded at twice the size.
- A dropped step leaves what it did with the step kept before it (`Step.lost`, compacted per
  frame: `calls-lost.ts`), or with the state before them all, so a person's line still kept gives
  its stack and values whatever was dropped after it.
- A step number is its place in the order told and names one step for the stream's life: the
  numbers kept have holes (dropped between two kept, or never happened by a `restored`); numbers
  are no longer reused after a `restored`.
- `record` event and `StreamSteps.span` say `authorsFrom`: the number from which every step of
  the person's is kept, 0 with none dropped. The debugger's "Earlier steps are no longer kept"
  reads it (`playground/panels/debugger/status.ts`, one line, by the lead's ruling).
- `stream-steps.ts` split by responsibility: `calls-held.ts` (the calls as they stand, `applied`),
  `calls-lost.ts`, `future-causes.ts`, `step-window.ts`.
- Failing tests first: the stream's unit and property tests, and
  `library-lines.test.ts` through a session (red on the old stream: only line 5 kept of 3, 4, 5).

DEVIATED / PLAN IMPACT (told to the lead, #229214 agreed):
- `steps` answers have holes: a step is found by its `step`, never by index; `record.first` is
  the oldest step kept by either window; `last - first + 1` is not the count kept.
- `changed` of a kept statement tells what dropped steps wrote under it once per variable.
- `record` gained required `authorsFrom`; two page fixtures and `status.ts` follow.
- contracts.md §3, §4, arch playground.md (The record) and docs/reuse/playground.md amended.

DEFERRED: none.
DEBT FILED: none.

REVIEW (lida, r28), recheck 9, verbatim:
> REVIEW: phase P4b recheck 9 (563b9cfa3c). VERDICT: approve.
> Two windows (the author's steps, every other's) with what dropped steps did folded into the step held before them. The fix is in the owner (StreamSteps), both sides of the channel get it by the shared class, `applied` is now the one function applying an event to the calls, and the split into calls-held / calls-lost / future-causes / step-window follows responsibilities, each with its rejected alternative. Contracts, arch and reuse docs say steps have holes. Record tests and the page's readers pass (16 files, 128 tests); nothing wider run.
> Not blocking, validate yourself (a second witness only):
> 1. Contract change with a wide reach: step numbers now have holes between `first` and `last`. The page reads ranges and takes each step's own `step`, so I found no arithmetic on numbers in playground/view/history, frame/timeline or panels/debugger; a plug-in's panel written against the old contract would count wrong. Worth one line in the plug-in doc if steps are part of what a panel may read.
> 2. Complexity: this is the most intricate unit of the task now (two windows, per-step `lost`, `through`, causes with two eviction rules). It is contained and property-tested against a stream that heard everything, which is the right guard; keep any further rule out of it unless that property is extended first.
> 3. `#at` now walks both windows merged for every `variables` read and `stackOf` (up to twice the size), and `#restored`/`stands` call it too. Fine at 10,000; measure before the size is ever raised.
> 4. Nit: `FutureCauses` caps the causes of ended calls at the window size, so a value of an author's line can read "future of nothing known" under a long library loop. Stated in the banner; say it in contracts §4 too if a page should word it.

Recheck 10, verbatim:
> REVIEW: phase P4b recheck 10 (70227664e3, 1ce699d5f6). VERDICT: approve, with one thing left open outside the session.
> The session side is right: `authorsFrom` has one writer (StreamSteps, on a drop from the author's window and on a restore past what is known), crosses in `state`/`stands`, and the contract and arch doc name it. Read only; not run by me.
> Open, and it decides whether the fix reaches the person: nothing on the page reads `authorsFrom`. `playground/panels/debugger/status.ts:70` still words "Earlier steps are no longer kept" by `record.dropped && owned.from < record.first`. With a library's older step still held, `first` stays low while the person's steps are gone, so the line is not shown: the very case the new test names. The consumer should be `owned.from < record.authorsFrom` (then `dropped` in that test is redundant). If the page is another phase's, route it there; as it stands the field is told and unused.
> Nit: `dropped`, `first` and `authorsFrom` now overlap; once the page reads `authorsFrom`, check whether any reader still needs `dropped`.

Recheck 11, verbatim:
> REVIEW: phase P4b recheck 11 (a4c93b23f0). VERDICT: approve. The debugger now words "earlier steps are no longer kept" by `owned.from < record.authorsFrom`, and its test sets `first: 0` with `authorsFrom: 3`, the case that was missed. Not run by me.
> Two nits, your call: (1) no page code reads `record.dropped` any more; if nothing else does, the field is told for no reader. (2) `status.ts` words "step N of last+1" from step numbers, which now have holes, so the count shown is a number, not how many steps there are.

QA (rani, r30), at 563b9cfa3c, verbatim:
> p4b re-examined at 563b9cfa3c: VERDICT fail (herd verdict p4b changes). Reproduction committed on top as a failing test.
> What holds: the two windows keep the person's lines (steps, stacks, variables, the read by frame, a stream told as it stands); src/playground 180/181, typecheck clean. The one failure is mine, below.
> VIOLATION
> 1. plan.md § P4b, "see 'earlier steps are no longer kept' once the size is passed" — vs the notice is no longer shown for a stretch whose steps of the person's were dropped, when an older library step is still held.
>    repro:    npx vitest run src/playground/session/record/record-limits.test.ts -t "says where they were dropped"
>    observed: stepsKept 6; main calls "ab".repeat(2) (steps 2-3, the others' window), waits, then loops. The record says { first: 2, last: 51, dropped: true }; held are 2, 3 and 46-51; the person's statements 4 and 7-45 are gone. The page says the notice only where a stretch began before record.first (playground/panels/debugger/status.ts `replaying`: `owned.from < record.first`); the second stretch begins at 6, so it says "A recording of what already ran" and stepping back stops at 46 with no word.
>    expected: the notice in the stretch that lost the person's steps. Before this commit first was 46 there, and it showed.
>    Not ruled by me: which side changes. Either the record event says where the person's steps begin (the test then reads that), or the page finds it another way. From { first, last, dropped } alone it cannot: the same event stands when only a library's steps were dropped and every line of the person's is kept, where the notice would be wrong.
> UNCOVERED
> - The page itself was not driven: the repro is at the session, against the page's rule as read in status.ts. timeline.test.tsx still passes because it scripts first: 3, the old meaning.
> - `restored` through a session, as before.
> ROOT CAUSE
> - `first` had one meaning (everything before it is dropped, everything from it on is held), which the page was built on. The fix kept the field and changed its meaning to "the oldest step held by either window", amending contracts.md but not the consumer. One number now stands for two windows' edges, so it says nothing of the one the person reads.

At a4c93b23f0, verbatim:
> p4b re-examined at a4c93b23f0: VERDICT pass (herd verdict p4b approve). The violation is closed: a record event now says authorsFrom, the step from which every one of the person's is kept, and the debugger says "Earlier steps are no longer kept" by it. My reproduction passes on that field (first 2, authorsFrom 46; none of the person's dropped from there on, none held below it), and the property over random runs checks authorsFrom too. Checked: src/playground plus the timeline and debugger page tests 256/256, typecheck clean. Not run: slow and nightly tiers; the page was not driven in a browser. Uncovered as before: restored through a session.

RISK:
- For p5b: `status.ts` words "step N of last+1" from step numbers, which now have holes (reviewer,
  recheck 11); and `record.dropped` has no page reader left. Neither changed here.
- A plug-in panel reading `steps` by index would count wrong (reviewer, recheck 9, note 1).
- examples/orm/shop itself was not driven in a browser; the case is covered through a session.
- Narrow checks only, as briefed: typecheck, lint of src/playground, playground and docs, layers,
  knip, cohesion, citations clean; src/playground and playground quick tests (72 files, 567) and
  thread-runner.slow pass. No full verify; slow and nightly tiers not run.

---

PHASE p4b, reopened for the final QA's B7 — done

SHIPPED (c71f26be3f, ee8abab726, 63c895fac3; QA's test 61f9176cc3):
- The place a moment stands on always gives its stack and values: the session keeps the stack as
  it stood at each moment (`StatementRecord.momentAt`, was `stoodAt`), futures' causes baked in
  (`StreamSteps.stackKept`), the last of them, as many as the person's window. `variables
  { at: step }` answers from the stream, else from that.
- A record tells a dropped step from one not recorded, a library's too: `record` and
  `StreamSteps.span` say `othersFrom`, the twin of `authorsFrom`; a step not kept at or below
  `last` was dropped.
- The page (by the lead's ruling, #229824): the debugger says "Earlier steps are no longer kept"
  of a place its record passed and holds no stack of, "Nothing is recorded of it yet" only above
  `last`; the stretch notice counts a library's dropped steps where "Step through libraries" is
  on (one condition, `status.ts`).
- The others' window is 25,000, the person's 10,000 (`StepsKept { authors, others }`, through
  the load turn to the runner); a seam's `stepsKept` still says one size for both.
- Failing tests first: `library-lines.test.ts` through a session (a moment's step refused, no
  `othersFrom`), `timeline.test.tsx` and `steps-gone.test.tsx` on the page, a unit for
  `stackKept`.

MEASURED (the shop under `ista dev`, one run of main):
- `start:main`: 21,998 steps, 18 the person's, 21,980 the library's; at 10,000 the library's were
  kept from 11,990 on, and 50 of main's 90 moments stood on dropped steps.
  `context:purchase`: 3,326 steps, none dropped.
- What a window costs, linear: a stack read 2.6 ms at 10,000, 4.7 at 25,000, 7.7 at 50,000; a
  stream told whole by an outrun runner copied in 31, 88, 183 ms; about half a KB a step.
  Written beside the constant (`session/run/run-kept.ts`).

DEVIATED / PLAN IMPACT:
- `record` gained required `othersFrom`; the load turn's `stepsKept` is `StepsKept`.
- `throughLibrariesKey` moved to `playground/view/history/position.ts` (the debugger reads it);
  `STEPS_GONE`, `NO_RECORD`, `wasTold` in `playground/panels/debugger/record-of.ts`.
- contracts.md §3, arch playground.md (The record) amended.

DEFERRED: none.
DEBT FILED: none.

REVIEW (lida, r28), recheck 12, verbatim:
> REVIEW: phase P4b recheck 12 (c71f26be3f). VERDICT: approve. Read only, not run by me.
> `othersFrom` mirrors `authorsFrom` with the same single writer, and the stack a moment stands on is kept where the moment's line is already read, with the rejected alternative written down. Contracts and arch doc follow.
> Not blocking, validate yourself (a second witness only):
> 1. Growth: `Kept.stood` holds a whole stack (every frame, every variable's shown value) per moment for the run's life. Moments are kept for the run's life by an earlier decision, but a moment is a few fields and a stack is not: a context that loops on a timer for hours grows this without bound, where the record's windows were made to bound exactly that. Either cap it with the windows' size (oldest moments fall back to "no stack"), or keep only the frames' own variables that differ from the previous moment's.
> 2. A reader that writes: `stoodAt` reads as a question and now also keeps the stack (clean-dev: a probe leaves no state). One caller today (`Moments.stood`), so it is safe; a second caller asking "where does it stand" would keep stacks no moment stands on. Name it for what it does, or have `Moments` say "a moment stands here".
> 3. `othersFrom` has no reader on the page (as `authorsFrom` had none a round ago): nothing in playground/ or src/playground/page reads it, so "dropped" and "not recorded yet" are still told apart nowhere. Route it to whoever owns the reader, or it is told for nobody.
> 4. A stack kept for a step that a later `restored` says never happened stays in `stood`; harmless while a moment still names it, stale otherwise.

Recheck 13, verbatim:
> REVIEW: phase P4b recheck 13 (ee8abab726). VERDICT: approve. Read only, not run by me.
> My notes of recheck 12 are taken: the stacks kept for moments are capped (the last, as many as the person's window), `stoodAt` is `momentAt` and says it keeps, and `othersFrom` now has its reader (status.ts, where the walk goes through libraries). The window's cost is measured and written beside the constant, which answers the "measure before raising it" of recheck 9.
> Not blocking, validate yourself (a second witness only):
> 1. The others' size (25,000) is fitted to one example ("holds the ORM example's shop whole"). It is a default with its cost stated, and a larger run degrades to "Earlier steps are no longer kept", so it is safe; but the next library example re-opens the number. If it comes up again, the lever is what a library tells (its lines), not the window.
> 2. `Kept.stood` can hold up to 10,000 whole stacks per stream. Bounded now; if memory shows in a long run, keep fewer than the window (a page looks back at recent moments), since the two sizes have no reason to be one.
> 3. Nit: `throughLibrariesKey` moved to view/history/position.ts, a file about positions; fine while it has two readers, but it is page state, not history.

Recheck 14, verbatim:
> REVIEW: phase P4b recheck 14 (61f9176cc3). VERDICT: approve. One test, no source change: it compares a moment's stack read after its step was dropped (6 kept) against a stream holding everything, which is the right oracle for the kept stacks. Not run by me.
> One gap the test does not reach, for later: a kept stack holds values as told, so a future naming a frame gets its cause at read time from the stream (`causeOf`), which forgets causes of ended calls. The test's future says its cause itself (`of` an instance); one whose cause was told by an `of` event of a library call long ended would read as of nothing at a dropped moment. Bake the causes in as the stack is kept (`withKnown` does it for a dropped step) if that shows.

Recheck 15, verbatim:
> REVIEW: phase P4b recheck 15 (63c895fac3). VERDICT: approve. The gap of recheck 14 is closed the way a dropped step already does it: a stack kept for a moment takes its futures' causes with it (`stackKept` over the one `known`, which `withKnown` now also goes through), with a test beside. Read only, not run by me. Nothing further.

QA (rani, r30), at ee8abab726, verbatim:
> p4b re-examined at ee8abab726: VERDICT pass (herd verdict p4b approve). Both commits keep P4b: a record now says authorsFrom and othersFrom in place of dropped, the debugger reads them, and a moment keeps its stack once its step is dropped. Added 61f9176cc3: a moment whose step its stream dropped reads the same stack as a stream holding every step, a variable holding a context still saying which (passes). Checked: src/playground plus the timeline and debugger page tests 270/270, typecheck clean. Not run: slow and nightly tiers; the page was not driven in a browser. Uncovered as before: restored through a session.

At 63c895fac3, verbatim:
> p4b re-examined at 63c895fac3: VERDICT pass (herd verdict p4b approve). A stack kept for a moment now takes what its futures are of when it is taken, so it no longer depends on the stream still remembering the call; my moment test and the new unit case both pass. Checked: the record tests (protocol, session/record, told-record) 47/47, typecheck of the package clean, lint clean on the record folders. Not run: the page tests, slow and nightly tiers. Uncovered as before: restored through a session.

RISK:
- The shop was measured, not driven in a browser after the fix: B7 on the page is covered by the
  session test (the command the page sends) and the two page tests, not by a walk through it.
- 25,000 is fitted to the one example with a library (reviewer, recheck 13, note 1).
- The debugger says the steps are gone while a stack is still being asked, for a place at or
  below `last`, as it said "nothing recorded" before: the same flash, other words.
- p5b (losa) is changing the libraries toggle beside this: `timeline.tsx`, `status.ts` and
  `position.ts` may conflict at the merge.
- Narrow checks only, as briefed: typecheck, lint of src/playground, playground and docs, knip,
  cohesion, citations clean at ee8abab726; src/playground and playground quick tests and
  thread-runner.slow pass there; at 63c895fac3 the record tests, package typecheck, lint and knip.
  No full verify; slow and nightly tiers not run.

---

PHASE p4b, reopened for wave 3 (plan.md § P4b) — done

SHIPPED:
- **Stacks whole at every step:** a frame whose caller ended hangs under the nearest caller still
  running, one rule in the ring (`record/calls-held.ts`, `calls-lost.ts`) and the recorder. The
  fixture's and the shop's records are tested step by step (`stack-at-lines.test.ts`,
  `examples/orm/page/shop-stacks.slow.test.ts`).
- **The ring's windows own their size and start** (`StepWindow`); a stack is read on from the last
  one asked (`#stood`); one walk of a step (`outlined`/`stepRead`), one up a chain of callers
  (`callersOf`, `CallsTold.callersOf`; `isUnder` and `leadingTo` are gone).
- **`over` is told:** a statement says the step that ended it; the page's `statementsOver` is
  deleted and it infers nothing.
- **A `case` that binds is a statement of its own** (checker, `flow/build/expressions/waits.ts`):
  what it binds shows beside the arm taken, which steps and the drag stand on.
- **A log's `Decimal` and time read in Logs as in Variables.** The line is written from its JSON,
  what was logged; the record (`log.recorded`, protocolVersion 3) only says that a text of it is a
  `Decimal` or a time, where that value's own JSON is the text there.
- A last statement's value: tested (`marks-of-statements.test.ts`); it was green before this wave
  too, the test pins it.
- `panels/logs`: the two session fields read by their one name (komu #235712).

DEVIATED (each ruled by komu, #235804):
- The stack rule is hanging under the nearest running caller, not an order of unwinding: order
  alone could not mend a caller that returned before its async callee, `_serve` stopped before
  `_serveInstance`, nor a call told late under an `open` long returned. design-session.md says so.
- `log.recorded` and protocolVersion 3, with contracts.md.
- One line of the checker for `case`; the whole quick suite, checker and conformance among it, ran
  green with it (812 files, 15,689 tests).

Decided here, beyond the plan's words:
- `StepWindow` is its own array ring, not `LastKept` (Q3-c): it finds by position (the newest step
  at or below a number, the steps on from one), which a map by key cannot. Its banner says so.
- `callsIn` (P5a's file, by the reviewer's finding): where a running frame's caller had its own
  call dropped, the chain goes on at the caller the stack hangs it under. The reviewer's way, the
  stack winning for every frame, was refused: it forgets a caller that returned while its lines
  are still held, which a step back lands on.
- `FutureCauses` no longer forgets a cause once every step held was told after its call's end
  (`heldFrom` deleted): a stack held outside the stream asked a cause already let go (QA's
  violation). Causes of ended calls stay bounded by the last 10,000. `stackKept` is gone:
  `stackAt` says causes for every holder.

PLAN IMPACT:
- `log.recorded` is a `RecordedValue` (a struct or a map), absent where the record holds no call
  of `/std/log` for the line. protocolVersion is 3.
- `RecordedStep.over` is told; a page must not infer when a statement is over.
- `StreamSteps.stackKept` no longer exists: `stackAt`.
- A `FrameShown` chain of a `variables` answer is the hanging chain; a `call` step's `parent` stays
  who made the call.

DEFERRED: none.

DEBT FILED (debts.md § P6, for the lead to place; § P4b's six lines are paid and deleted):
- What a statement gives that is written in blocks (`const x = await select:`, a `match`, an `if`)
  is told beside its arm's last line, not beside itself.
- What is left of Q3-a: a `variables` answer still reads its stream's whole outline to say which
  frames are waited for.

REVIEW (lida, r28), recheck 16 (47cd13e54d..8fa58e4e56), verbatim:
> VERDICT: changes required
> QUALITY: must fix
> 1. Single source of truth: Logs shows what was given to `log.info`, not what was logged (6bc92e7f72, `session/record/log-fields.ts`, `playground/panels/logs/logs.tsx` `fieldsWords`). Any type may declare its own `toJson` [...] The event has `fields` {"card":"****","id":"p1"} and `recorded` card = "4111-1111", and the page prefers `recorded`. [...] Direction: the JSON stays the one answer to what was logged, and the record only says the type of a text in it.
> CORRECTNESS: must fix, small
> 2. The healed stack is overridden by the parent it healed (`history/calls-told.ts`, `callsIn`). [...] `stackAt` gives [2, 0], `callersOf(2)` gives [1], and `framesWaitedFor` is empty; with windows of 100 it is {2}. [...] Direction: lay the stack last, so it wins.
> ROOT CAUSES
> - 1: "the record holds the values themselves" was taken to mean "what was logged". The value and its encoding are two facts, and `toJson` is where they part. The tests only log types whose JSON is derived.
> - 2: a frame's caller now has two meanings, who made the call (`call.parent`) and whom it hangs under (the stack), and `callsIn` merges them with no rule for which wins.

Recheck 17 (0e84aee658, a76df2f6a3), verbatim:
> VERDICT: approve
> Both must-fix findings of recheck 16 are resolved.
> - Logs: the JSON is what is written and searched, and the record only types a text whose own JSON is that text. The masked card is tested, whole and nested.
> - `callsIn`: your rule is better than the one I pointed to. Letting the stack win everywhere would have lost a caller that returned while its lines are still held. The test drops the steps one by one.
> Worth fixing, not blocking
> 1. `callsIn` is now quadratic in the stack's depth [...] Stop the walk at the first caller in `running`.
> 2. Nit, DRY: the named parts of a struct or a map are read in two places, `partsOf` and `namedIn`. If the event carried the recorded value itself instead of `RecordedField[]`, `partsOf` could go.

Recheck 18 (63d02209f7), verbatim:
> VERDICT: approve. Both notes of recheck 17 are taken: the walk stops at the first caller running, and `partsOf` is gone, the event carrying the value whole. [...] One nit, no re-review needed: a program calling `log.write(level, message, json)` itself has the message as its second input, so `recorded` is that text [...]

Recheck 19 (947d6bc0d3), verbatim:
> VERDICT: approve. My nit of recheck 18 was wrong and I withdraw it: your test shows a direct `log.write` leaves `recorded` absent, so the promise of a struct or a map holds as written. One test, no source change; I ran log-fields.test.ts. Nothing further.

Recheck 20 (a48d9261af, 66840392ec), verbatim:
> VERDICT: approve. A second witness only: validate it yourself.
> The bug was a stack held outside the stream (the calls last asked) asking for a cause already forgotten. The fix takes rules away instead of adding one: `heldFrom` and `stackKept` are gone, a cause is bounded by the last kept alone, and `stackAt` says causes for every holder. `restored` clears the stack last asked, so no settled cause outlives an undoing. Rejected ways are in the banner, and both orders (asked before, not asked) are tested. Ran the quick tests of record, session/record and told-record: 10 files, 66 passed. No typecheck, lint or slow tier.
> Note, nothing to do now: `#settle` walks every value of every running frame at each ask, a log line included. It is linear and values are bounded in size; if a stack read shows in a profile, look there first.

QA (rani, r30), 47cd13e54d..947d6bc0d3, verbatim:
> VERDICT: fail (changes)
> VIOLATIONS
> 1. design.md §2.4 (a value that is a context is shown as what it refers to) and P4b's "a variable holding a context shows that context's later result": a moment's stack loses which context a variable holds, once the call that gave it left the stream. A regression of b4623806a5. [...]
> E2E TESTS ADDED (both fail now)
> - session/record/record-limits.test.ts, "a context a variable holds, once the call that gave it left the stream": every moment of a looping main, through a session.
> - record/stacks-and-ends.test.ts, "says what a future is of whether or not it was asked before the call that gave it left": the ring alone, asked before and not.
> MET, of the plan's done-when: `over` told and the page without a rule of its own; a real run standing on the binding `case`; stacks whole at every step of the fixture's and the shop's records; a last statement's value; a log's Decimal.
> DOC, not blocking: contracts.md §4 opens with "two windows of one size", where §3 and arch/playground.md say 10,000 and 25,000 (older than these commits).
> UNCOVERED
> - `restored` through a session: no page command retries a stretch.
> - The page in a real browser and the nightly tier: not run.
> ROOT CAUSES
> - The ring says a future's cause at the last moment it can: when the value's step is dropped [...]. b4623806a5 added a second holder of the same values, the calls last asked (`#stood`), which takes them raw and outlives those steps, and nothing gives it the causes. [...]
> - "The same whichever steps were asked before" is tested with whole streams and no futures: never with drops, which is where the two holders differ.

At a48d9261af + 66840392ec, verbatim:
> P4b QA re-examination of a48d9261af + 66840392ec: VERDICT: pass (approved). My violation is closed at its cause: a stack says what its futures are of at each asking, and a cause no longer goes with its call's steps. Both reproductions pass, through a session and on the ring. VIOLATIONS none. CHECKS: src/playground + playground 843/843, typecheck and lint of the record folders clean; slow and nightly tiers not run this round. NOTE, not a violation: causes of ended calls are still bounded to the last 10,000 (stated in future-causes.ts), so a value whose cause was let go before any stack was asked reads as a plain future. UNCOVERED as before: `restored` through a session, the page in a real browser. LEFT TO YOU: docs/work/playground/contracts.md has an uncommitted change in the worktree that is not mine. ROOT CAUSES none new.

RISK:
- Of QA's first failing test, the first moment failed for a cause older than this wave: `once`
  gives its future before its context is named, so a moment's stack kept between the two held a
  future of nothing known once the cause was forgotten. Dropping `heldFrom` closes both.
- With `heldFrom` gone a stream holds up to 10,000 causes of ended calls, copied into each
  `recordStands`; not measured on the shop.
- `#settle` walks every value of every running frame at each stack asked (reviewer, recheck 20).
- A text inside a variant of a log's field stays a text, a `Decimal` there too
  (`panels/logs/fields-logged.ts`, its banner).
- `history/calls-told.ts` and `stepping.ts` are P5a's, `panels/logs` beside P5b's renames: watch
  the merge.
- Not seen in a browser. Floor at 8fa58e4e56: the whole quick suite, typecheck of all five
  projects, lint of src, playground and docs, knip, cohesion, citations, layers;
  `shop-stacks.slow`, `shop-example.slow` and `thread-runner.slow`. After the fixes: typecheck and
  lint at 63d02209f7, the quick tests of src/playground, playground and the runtime's recording at
  a48d9261af (874). No full verify, no nightly.
