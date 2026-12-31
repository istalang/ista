---
status: done
---
PHASE p5a — done

SHIPPED:
- The session tells a run's history as `moment` events (replacing `save`): began, called,
  awaited, answered, saved, returned, failed, unsettled, numbered in one order over every start
  and context, each with its stream's step, the clock's time as it happened and its line
  (`session/run/moments.ts`, `MomentWhat` in `protocol/page-events.ts`). Told as the runner goes
  quiet and as a run ends, once, kept whole for the run's life (`event-log.ts`).
- `Standing.state`: `running | waiting | resting | returned | unsettled | failed`. A context
  whose call returned stands `returned` with `returned: RecordedValue`, read from the record
  (`session/record/own-calls.ts`); a start or an ended context has `result: JsonText`.
- A failed stretch is a `failed` moment, never a `saved` (B14). A call open when its run crashed
  or ended is `unanswered` (B13). Only timers something awaits are told, held or stepped to (B11).
- Start: a function that runs in a context (`mark: 'ista'`) is called into a context of its own,
  `<key>#<n>`, with no parent, its inputs checked first; one that fails before a save is told
  failed (B1). With no run alive a start takes the newest build.
- `ownStarts(interface)` (`src/playground/build/own-starts.ts`, exported by
  `@istalang/ista/playground`): the root package's, private left out; the Start panel lists it
  (B10: the shop offers `main`, `buy`, `demo`).
- The page reads the new events and states with its present look: `savesOf`
  (`playground/view/saves.ts`), `standingState`, `ranTree` keeping a returned node that has
  something shown under it (B8), "Never answered" for `unanswered`.
- Docs: contracts.md §7 amended as approved, `docs/arch/playground.md`, `docs/reuse/playground.md`.

DEVIATED:
- The seven amendments to contracts.md §7 komu approved (#225754), written there.
- Outside my boundary, asked for by the review: `definition/formats/interface.ts` — a start now
  carries `module` and `name` (its declared name), written by lowering's
  `program-interface/description.ts` through `declaredNameOf`. `ownStarts` reads them; nothing
  parses a key or a location. The format of `ista build --interface` grew two fields.
- `WaitShown` moved from `protocol/page-events.ts` to `protocol/awaited.ts` (the events file
  passed ten exports; the entry still exports it).
- `session.ts` split: `session/run-state.ts` (`Run`, `Runner`, `runnerOf`), `startKind` in
  `builds.ts`, the context-making call in `run/context-calls.ts` (`make`), `#takeNewest`.
  `Run.crashed` and pacing's `crashed` seam are gone: `Calls.crashedBy` is the one home.
- `event-log.ts`: the ring of passing events is named `passing` (`passingKept`), no longer `moment`.

PLAN IMPACT (P5b and the merge):
- `Viewed.saves` is gone: `Viewed.moments` (every moment, by number). `savesOf(viewed)` gives the
  saves as the page read them; P5b redraws from the moments.
- `awaited.on` is an array (one moment per stop, several for a `select`); `answered.on` is one.
- A `returned` moment carries `value: RecordedValue | undefined`, not JSON.
- A context a person started stands among `contexts` with `parent: undefined`, at depth 0 of `ranTree`.
- A start of a context function that fails ends the run `finished`; the context says `failed`.
- A context's `function` is the record's name (`/pkg/main.welcome`), not its key.
- `session.ts` is near 400 lint lines here too; P5d's changes to it merge into the split above
  (`Run` lives in `run-state.ts`, the take-build sequence in `#takeNewest`).
- P5e's amendments (timer `set`, build `making`, `CallWords`) touch `page-events.ts` beside
  `MomentWhat`: expect a textual conflict, no semantic one.
- Fixtures writing an interface by hand need `module` and `name` on each start.

DEFERRED:
- "Nothing has run yet" where hiding the returned hides everything: P5b's wording.
- `unsettled` has no producer in the playground (only `PacedRun.leaveUnsettled`, which the
  playground's runner never calls): a start whose run is stopped stays `waiting`. The contract
  should say unreachable, or P5b/P6 adds the producer. Lead's call.
- §7.1 "a failed stretch that runs again": the session has no retry; unreachable, untested.
- A crash answered into a context's delegated job: `start:main failed` is told with no
  `answered` before it, and the context stands `waiting` on the crashed call in the ended run.
  §7.1 does not say whose stretch a crash fails. Lead's call.

DEBT FILED:
- debts.md, "P5a review": what a stream returned has three shapes (`Standing.result`,
  `Standing.returned`, a moment's `value`), rebuilt from the record because the runtime tells a
  context whose call returned as waiting on nothing. For the lead to place before P5b.
- debts.md, "P5a review, recheck": `own-calls.ts` follows several own calls, but `OwnSince` and
  `StartsAndContexts.#called` hold one of each; show a commit always comes between, or carry a list.

QA (muge, r52):
First verdict: "VERDICT: fail … 1. contracts.md §7.1 … a call into a context that is WAITING
(not at rest) runs, returns and commits, yet tells neither `called` nor `returned`: only a bare
`saved` with no stretch before it. … also: the function kept for that call (StartsAndContexts
#called) is never cleared … UNCOVERED - `unsettled` … nothing in the playground can produce it …
- §7.1 "a failed stretch that runs again" … not reachable, not tested. - `returned` with no value
where the record lost it (ring dropped): not exercised. - Ambiguity, reported not resolved: a
crash answered into a context's delegated job … ROOT CAUSES - Moments are derived from diffs of a
stream's standing (waits gone / waits now / end), not from what the runtime did. … A commit
carrying {call, ended, value} would remove the guesswork, this bug and the three shapes of
"returned"."
Recheck: "p5a recheck: APPROVE (recorded). b0524fbec5 fixes violation 1: a call into a waiting
context now tells called, returned(10), saved, and the stale #called entry is gone (called is now
tied to the own call the record saw begin). Session+protocol tests 97/97, lint and typecheck
clean. I extended the test past the call to the timer answer and the final return (commit on
branch, test-only). Still open, not blocking, for you to place: unsettled has no producer in the
playground; "failed stretch that runs again" unreachable; the crash-into-a-delegated-job ambiguity
(start:main failed with no answered before it, context left waiting)."

REVIEW (miza, r51):
First verdict: "VERDICT: changes required. QUALITY — must fix 1. `ownStarts` re-derives a start's
module and privacy by two regexes over text … Direction: `start` carries `module` as `extern`
does (and its declared name …). 2. Single source of truth — the call a crash was let through to
is now held twice: `Calls.#crashedBy` and `Run.crashed` … 3. event-log.ts: the hold kind
`'moment'`, `momentsKept`, `#moments` now mean "a passing thing, ringed" … Rename the ring. 4.
DRY — "take the newest build, start clean, tell it" is written in `takeBuild`, in `#start` and,
reordered, in `made` … QUALITY — filed as debt 1. What a stream returned has three shapes …
QUESTIONS 1. Unfit arguments have three ends by kind of start … 2. moments.ts `#answered`: "with
none known, every wait gone was answered" is a guess … 3. `WaitHeard.wait` is mutable and shared
… 4. `Session.#start` now runs a context start without `started()` … CORRECTNESS None found by
reading. … ROOT CAUSES - The runtime tells no moment and no return of a call into a context: a
context at rest and one whose call returned are both "waiting on nothing" (one representation,
two meanings). … - The same habit at the build's edge: the interface says too little about a
start (no module, no name), so the playground reads it back out of printed text."
Recheck 1: "VERDICT: approve with debt. All four must-fix items are paid: ownStarts reads module
and name from the interface (no regex), the crash has one home (Calls.crashedBy), the event-log
ring is named passing, takeNewest is the one home. Answers to Q1-Q4 accepted. Debt stands in
debts.md (three shapes of a returned value, own-call tracker) for the lead to place before P5b. I
ran no tests."
Recheck 2 (after QA's fix): "VERDICT: approve with debt. The extraction to record/own-calls.ts is
sound (SRP, the mess walled, statement-record.ts smaller). One question, filed in debts.md …
own-calls.ts now follows several own calls at once, yet OwnSince.returned/began and
StartsAndContexts.#called each hold one … If a commit always comes between, say so in the banner;
else carry a list. Note this fix grows the tracker the earlier debt asks to delete: the root (the
runtime telling a returned call as waiting on nothing) is the thing to place before P5b. I ran no
tests."

RISK:
- Both examiners name one root: the runtime's commit does not say which call ran and how it
  ended, so moments, `returned` and `called` are inferred (standing diffs, the record's own
  calls, `#answered`'s guess where no answer is known). A commit carrying that would delete
  `own-calls.ts` and both debts. Worth deciding before P5b builds on the shapes.
- A call into a context made by the program itself (not a page or a stand-in) tells no `called`:
  its key is not known to the session.
- Timers are told only where a wait names them: a timer held by library code with no wait told
  would never be stepped to.
- A return whose step the ring dropped, or a stream told whole, stands `resting`/value-less.
- Checks run: lint, typecheck (root, playground, examples, website), cohesion, citations,
  layers, the quick tests of `src/playground`, `playground`, `src/cli`, the shop's slow test. No
  full verify, no nightly browser test (none touched).

---

PHASE p5a, reopened ("Panels at the place looked at", P5a's half; final QA's B4, B10, W3, W7) — done

SHIPPED:
- Each log, each call asked, answered and ended, and each state a stand-in published says where
  in the run it happened: `Where { before, ran?: { stream, step } }` (`protocol/ran-by.ts`).
  `before` orders among streams (the next moment's number as the session heard of it), `ran.step`
  within one, a line's order. A context's logs reach the host at its commit, so the runtime says
  where its record stood as each was written (`LogRecord.recorded`). A delegated job's call is
  asked where its `delegate` stood.
- One derivation, `runThere(viewed)` (`src/playground/page/held/run-there.ts`, exported by
  `@istalang/ista/playground`): `clock`, `timers`, `starts`, `contexts`, `calls`, `logs`,
  `standIns` as they stood at `viewed.position`; `viewed` itself at the present; memoized.
  Contract: contracts.md §7.4.
- A stand-in's last 32 events are held (session's log, page's projection `standInsBefore`); one
  whose telling of then was let go of is absent, and its panel's session says `isStateLost`.
- A panel's session reads the place: `PageSession.starts`, `contexts`, `PanelSession.state`,
  `calls`. The frame's own panels still read `session.viewed` (now): P5e takes
  `runThere(session.viewed)`.
- Final QA (contracts.md §7.5): `start` is answered `{ ran: RanBy }` and the Start panel selects
  it (B4); a context a person began is named `requestLeave, <input>` with `requestLeave 1`
  beside, its first input now read where a function is called straight into a context (B10); a
  run's clock is set at its first start, unless a person moved it (W3); a start left unsettled on
  no wait reads "running, ended" (W7).

DEVIATED:
- `src/playground/page/projection.ts` moved to `page/held/projection.ts` (the folder was at its
  ten entries); `SourceSpan` moved to `page-commands.ts`, its one user (page-events.ts was at its
  ten exports).
- Runtime touched, small: `LogRecord.recorded`, `Recording.told`, `Recorder.stood`.
- `Commands.start.result` changed shape (`{ name }` to `{ ran }`): every reader moved.

PLAN IMPACT (P5e):
- Read `runThere(session.viewed)` for logs, calls, timers, clock, starts, contexts, stand-ins;
  `viewed.moments`, `records`, `build`, `run`, `next` are of no place.
- A call there is `open` (with `toAnswer` where a person answered it), `held`, or as told; "To
  answer keeps what was answered" reads `answerer.kind === 'person'` with `endedWhere`.
- `contextOwnName(context, { contexts })` takes the contexts now.
- Expect a conflict in `src/playground/page/view.ts` (one import line) with anything open on it.

DEFERRED: none

DEBT FILED (debts.md, by the reviewer):
- P5a review, recheck 4: how a start or a context stands is derived twice (session from the
  runtime, page from a moment, which holds less); `Looking.position` re-spells `Position`; "a
  person began it" is read off `parent === undefined`.

QA (muge), last verdict verbatim:
"p5a recheck: APPROVE (recorded). f298345c3a fixes the violation: a delegated call is asked where its delegate stood, so it is there, open, from the wait on its job, and each question has a place where it is open; still absent before the delegate line. src/playground + playground view/words/panels 420/420, typecheck and lint clean. Uncovered items from my last report stand (job-code and stand-in logs ordered by before only; no browser render; exploratory-qa-2.md absent from the worktree)."
Its one violation before that: a delegated call a context stood awaiting was open at no place; fixed at the cause (f298345c3a), its red test now green.

REVIEW (miza), verdicts verbatim:
Recheck 5 (9d30c3801a): "VERDICT: approve with debt. Paid: a context returned stands returned at a place (standsAs and the start/context branch gone), a stand-in whose telling was let go of is absent and its panel says isStateLost, never an empty state; a held call is held between answeredWhere and endedWhere; the clock mark is raised by its setter; contextOwnName written apart. My finding 2 was wrong: Standing has no result field, so standing() strips all there is; withdrawn. Q4 answer accepted. Debts stand in debts.md (one derivation of a standing, the three shapes of a return, the own-call tracker). I ran no tests."
Recheck 6 (5144ae2dec, f298345c3a): "VERDICT: approve with debt. The fix is small and follows the rule already there (a job call takes its delegate site, now its delegate place too), contract and banner say so. One note, not blocking: such a call now has `asked` (the time it was really made) and `askedWhere` (where the delegate stood) of two different instants; a reader ordering by one and showing the other will disagree with itself, so say in the event doc which one orders. Debts unchanged in debts.md. I ran no tests."
The note is written in contracts.md §7.4 (the `Where`s order, the times are shown), not in the event's comment: a code commit would reopen both approves.

CHECKS: lint, typecheck (root, playground, examples, website), cohesion, citations, depcruise
clean; quick tests of src/playground, playground, src/cli/commands/dev, website/src/playground,
examples/orm green. No full verify, no nightly, no browser.

RISK:
- Across streams a place is a moment: what another stream did inside one stretch is there from
  the stretch's first moment, a job's log and a stand-in's publishing by `before` alone.
- B4, B10, W3, W7 are fixed by tests, not seen in a browser: for the human to confirm.

---

PHASE p5a (reopened for its debts) — done
SHIPPED:      fa194d2831, 4d8a22d137. How a start or a context stands is derived once, by the session: each `moment` carries `stood: Standing`, how it left its stream, and `runThere` reads it (its `stoodBy`, `standing`, `isLatest` are gone; `RunThere`'s shape is unchanged). `Position` has one home, beside `runThere` (`page/held/run-there.ts`), exported as before. A context says who asked the start that made it (`startedBy?: 'person' | { standIn }`, `StartedBy` in `protocol/ran-by.ts`); `contextOwnName` reads it, not a missing `parent`. The `call` event's doc says `asked`/`answered` are clock times to show and the `…Where` fields order. `contracts.md` §7.6, `docs/arch/playground.md`, `docs/reuse/playground.md`.
DEVIATED:     none
PLAN IMPACT:  P5e and P5b: a hand-built `moment` needs `stood` (`stoodAfter` in `playground/panels/testing/leave-history.test-kit.ts` for fixtures). A standing looked back at now holds all an event does (a wait's `frame`, `waypoint`, a trace), a context stands `resting` where it did, and one with a call still open stands `running` after a `returned` moment. `ContextCalls.make` takes who asked and the standing.
DEFERRED:     One shape of a return and the own-call tracker: already paid by P5f (`Standing.returned` alone, `own-calls.ts` gone), nothing done. Not taken, "for the lead to place" and outside the brief: `Viewed.moments` typed dense (P5b review), a start's steps recorded while it stands `awaited` (P5b QA).
DEBT FILED:   - [ ] P5a review, recheck 8, not blocking: a `moment` says three things twice (`what.on`/`stood.waits`, `what.value`/`stood.returned`, `what.message`/`stood.error.message`); one of each can go once the readers of `what` (`playground/view/history/`, other phases') read `stood`. For the lead to rule.
QA:           p5a recheck (fa194d2831, 4d8a22d137; contracts §7.6): APPROVE (recorded). src/playground + playground view/words/panels/frame 514/514, typecheck clean. Probed moment.stood over the fixture and over a context called while it waits, then panicking: each stood agrees with its what and with the standing the session tells at the end (a returned call leaves the context waiting on its timer; failed carries the error; waits carry frame); startedBy is person only on the context a person started. No test added: run-there.test already pins stood per moment. Not run: slow tier, full verify, browser.
REVIEW:       REVIEW: phase p5a recheck 9 (4d8a22d137). VERDICT: approve with debt. The stop is decided once (stops), before the moments are told, and equals what #stopped returned before by reading; no moment is patched, Happened.stood is readonly again, Ended is StoodAs, 19 lines fewer. One debt stays open in debts.md, not blocking: the three facts a moment says twice (what vs stood). I ran no tests. A second witness: validate and decide yourself.
RISK:         A moment's waits are read as it is told and never again: a call a wait is on that becomes known only after that quiet is missing from that moment's `stood` (as it already was from `awaited.on`). Cohesion fails on the task branch for `playground/panels/debugger` (11 entries), not this phase's. Not run: slow tier, nightly, full verify, browser.

---

PHASE p5a (reopened for the third QA) — done
SHIPPED:      7907946fb4, 3efbcf6623. B2: a start its run's end left open (Stop, a crash beside it) is `unsettled` keeping its waits, its moment at that wait (site, and the step of its last moment), never at a job's line. B3: a job's call asked anew takes `askedWhere` where the run stands then; only the job's first call takes its `delegate`'s. W2: moments are told only when the runner stays quiet (not at the quiet that sets it serving), so a hand-started context's wait names its job's call. W3: where a timer was made is on the wait (`WaitShown.set?: TimerSet`, `protocol/awaited.ts`), held by `moment.stood` after the timer went off; the `timer` event's `set` is gone, the Clock reads `timer.wait.set`. R4: To answer says "No call waits for an answer here." with no call open at the place. `contracts.md` §7.7, `docs/arch/playground.md`.
DEVIATED:     none
PLAN IMPACT:  A `timer` event has no `set`: read `wait.set`. An `unsettled` start has waits. `Stood.failedAt` is `endedAt`. A context left open is still not told `unsettled` (it is the store's, a test pins it waiting): the shared rule is that the end takes no wait away.
DEFERRED:     none
DEBT FILED:   P5a review, recheck 10 (debts.md): the wait a stream stands on is chosen in four places by nearly-equal rules (`ended`, `#failedAt`, `Moments.#stopped`, the page's `frame-shown.ts`); `Stood.endedAt` means nothing without `end`.
QA:           p5a recheck (7907946fb4, 3efbcf6623; contracts §7.7): APPROVE (recorded). src/playground + playground view/words/panels/frame 569/569, typecheck clean. Each §7.7 item has a session test asserting what the contract says (calls-ran.test.ts): a stopped or crashed-beside start stands unsettled on its waits, its moment at the wait site and step (B2); a job call asked anew after the first was let go (B3); a hand-started context awaits its job by the call it made (W2); TimerSet on the wait and in the moment stood (W3); R4 in to-answer.test. This also closes my old "unsettled has no producer" note. No test added. Not run: slow tier, full verify, browser.
REVIEW:       Recheck 11 (3efbcf6623): approve with debt. The nit is paid (the minimum is read only where a timer is awaited), the debt is committed, both answers accepted. Open, not blocking: the debt line of recheck 10. Read only, no tests run; validate yourself.
RISK:         All five are test-proven only: the human should confirm B2, B3, W2, W3 in the page (Leave: Stop then select main; answer Sara after reminders and look at 1 Jan; a context started by hand; Clock looked back). The Debugger panel (P5b's) must read an unsettled start's wait for its line and frame: not checked here. Not run: slow tier, nightly, full verify, browser.

---

PHASE p5a (reopened, Wave 3: plan.md § P5a) — done

SHIPPED:
- Structure, no test changed (59133f3f2a): starts and contexts on one map of streams with one
  `#end`, `Stood.end` one fact (`endedAt` gone); one `ownerOf` (`history/stretches.ts`), used by
  places, hits and the page; one `waitStoodOn` and one `timersWaiting` (`history/waits-stood.ts`),
  every former copy gone, the runner's `quiet` telling no timers; a job's calls kept by the job
  (`#madeBy`), open calls counted by state, not scanned; `stretchesOf` memoized on its moments.
- Behaviour: a stream that waits and ran lines since its last moment is told `ran` as the runner
  goes quiet, so the lines `main` runs for its contexts are places at their own time; a crash
  fails its context first, then the start awaiting it, once; a stand-in's quiet call is no stop
  (its answer passes paused too, no step told or spent), but waits behind a breakpoint the run
  stands at; every awaited timer is a row by its own name (`TimerWaiting`), two of one instant
  fire together; a `returned` moment carries its value again (decisions.md).
- Tests, one each as the plan asks: `calls-ran.test.ts` (steps run for a context; crash order
  over two streams; QA's "fails the context once"), `pacing/plumbing.test.ts` (paused past
  `connect`; behind a breakpoint, by step and by play), `timers-set.test.ts` and
  `clock.test.tsx` (two timers of one instant).
- P4b taken in (02d3caa8ad), one conflict in contracts.md §events, resolved.

DEVIATED:
- Three files not mine, each a line or two the timer's new shape forces:
  `playground/view/timers.ts` (matches a wait by the timer's name), and `timer: 1` in
  `panels/testing/leave.test-kit.ts`, `panels/debugger/debugger.test.tsx`.
- Every awaited timer is shown, not each run's earliest: the plan's "two timers of one instant
  each with its own line" needs it.
- `run-there.test.ts`: a call awaited at a place is `open` or `held` (QA agrees, §7.5).
- `pacing.test.ts` split into `plumbing.test.ts` and `clock-moved.test.ts` for the line limit;
  `standing-told.ts` and `pacing/next-step.ts` extracted for the same.

PLAN IMPACT:
- P5b: `ran` moments are in the timeline (a stop opening a stretch of its own);
  `EventOf<'timer'>` rows are `TimerWaiting & { due }`; `MomentWhat.returned.value`;
  `ownerOf`, `waitStoodOn`, `timersWaiting` are exported from the package's entry.
- P3: nothing reshaped in `runner/thread-runner.ts`, `runner-entry.ts`, `watched-externs.ts`;
  `runner.ts` lost only the timers of its `quiet`.
- For the lead to rule (the reviewer's question): a `stepTo` landing exactly on a line with a
  breakpoint sets no hit, so plumbing after it passes there, where play stopping at that line
  holds it.
- Accepted by me, for the lead to overrule: a job with two open calls shows its last, a wait
  on a job being one wait (arch doc says so).

DEFERRED: none

DEBT FILED (debts.md § P5a, both the reviewer's):
- The `timer` event is all derivable by the page from waits and clock, yet told, stored and
  joined back; paying it reaches P5b's files.
- Narrow, not reproduced: plumbing held as a step ends at a breakpoint may pass before
  `stepTo` stands at it.
All seven earlier lines of § P5a are paid and deleted.

QA (muge, r52), verbatim:
- "p5a recheck (59133f3f2a, 3c663299bb, 2b3b1ab038, 3c0650774a): VERDICT fail, recorded
  `changes`. One violation, a regression, with a red test on the branch. […] where two starts
  await the context the crash came into, the context is told failed, then waiting again, then
  failed a second time. […] VERIFIED - Done-when: `ownerOf`, `waitStoodOn` and `timersWaiting`
  each have one definition, and their callers use it. A test exists for each of the four
  behaviours […] UNCOVERED - The narrow gap filed as "recheck 13" in debts.md […] not
  reproduced by me either. - Slow tier, nightly, full verify, browser: not run."
- "p5a recheck (70b84bc7a0): APPROVE (recorded). The context a crash failed is told failed
  once, nothing after; my red test is green. The flag cannot outlive its run: StartsAndContexts
  is made anew with each RunKept. src/playground + playground 823/823, typecheck and lint
  clean. The contract line added in §7.2 matches the behaviour. Not run: slow and nightly
  tiers, full verify, browser."
- "p5a recheck (53ee12f5ad, a60cec9b3b): APPROVE (recorded). Same behaviour, with the failed
  context read off its kept standing and the crash instead of a flag; the "fails the context
  once" test stays green. src/playground + playground 823/823, typecheck and lint clean. Not
  run: slow and nightly tiers, full verify, browser."

REVIEW (miza, r51), verbatim:
- Recheck 12: "VERDICT: changes required (one bug; the structure is good) […] 1. A stand-in's
  plumbing passes through a breakpoint and erases it. […] 2. Derive, never mirror:
  `Calls.#jobs` […] and the new `#madeBy` […] keep one relation twice. […] 3. Banner of
  `playground/view/timers.ts` […] not rewrapped. […] ROOT CAUSE: "paused" covers two states,
  held by the person's pace and standing at a breakpoint."
- Recheck 13: "VERDICT: approve with debt. […] PAID: plumbing waits while the run stands at a
  breakpoint, and step, play and stepUntil let it pass […] QUESTION for the lead: a stepTo
  landing exactly on a line that has a breakpoint sets no hit, so the plumbing after that line
  passes there, where play stopping at the same line holds it. […] is it meant?"
- Recheck 14: "VERDICT: approve with debt. […] No must-fix. […] NIT, not blocking (derive,
  never mirror): #failedByCrash can be read off what is kept already". (Applied.)
- Recheck 15: "VERDICT: approve with debt. […] NIT […] sameRan for comparing two RanBy."
  (Applied.)
- Recheck 16 (a60cec9b3b): "VERDICT: approve with debt. The nit is paid: sameRan, same
  behaviour. Nothing new. Open as before: the two P5a debts, and the question to the lead on a
  stepTo landing exactly on a breakpoint line. Read only, no tests run; a second witness,
  validate it yourself."

RISK:
- `ran` relies on a stream's record steps being heard before the runner's quiet: a late flush
  would tell a spurious `ran`.
- A quiet answer passes ahead of an earlier held answer.
- After the merge of P4b no examiner owed a recheck; I ran src/playground, playground,
  examples/orm, src/cli/commands/dev (1188 passed), typecheck (root, playground), lint,
  cohesion, citations, depcruise. Not run: slow and nightly tiers, full verify, browser.

ADDENDUM (the lead's rulings, #236758):
- SHIPPED (9e8518a751): a `stepTo` that lands on a breakpoint's line stands at it, as play
  stopping there does (`hits.after` counts the place landed on). A step's end and its standing
  are one act (`Step.ends`, called as the step ends; `stepUntil` returns nothing), so nothing
  passes in between: the reviewer's narrow debt (recheck 13) is paid by it and its line deleted.
  Test: `pacing/plumbing.test.ts`, "stays behind a breakpoint a step lands on".
- P4b and P3 taken in (02d3caa8ad, 75bff12dd0); conflicts in contracts.md and the imports of
  `runner/runner.ts`. One P5a debt stays: the derivable timer event (P5b's, by the ruling).
- REVIEW (miza), verbatim: "recheck 17 (9e8518a751; the merges 02d3caa8ad and 75bff12dd0 by
  their conflict resolutions only […]). VERDICT: approve with debt. […] PAID: my recheck 13
  debt and my question. […] The merges kept the right side of each conflict. Nothing new. One
  P5a debt stays open: the timer event, derivable by the page. Read only, no tests run."
- QA (muge), verbatim: "p5a recheck at 75bff12dd0: APPROVE (recorded). 9e8518a751 does what
  the decision says: a stepTo landing on a breakpoint line is a hit, and plumbing stays held
  there (its test). I also probed a loop: a step lands on the breakpoint, then each play stops
  at the next pass once, and the last one runs clear. On the merged tree src/playground +
  playground are 858/858, typecheck and lint of those folders clean. The p3 and p4b commits I
  judged only by that run, not by review: they have their own examiners. Not run: slow tier
  (the ORM and shop tests among it), nightly, full verify, browser."
- Mine on the merged tree: 1199 tests (src/playground, playground, examples/orm,
  src/cli/commands/dev), typecheck (root, playground, examples), lint, cohesion, citations,
  depcruise.

---

PHASE p5a (reopened for the final QA's B1) — done

SHIPPED: a call the program let go of keeps `toAnswer` as it was left (eb4d641d24): the session
no longer erases it at withdrawal (`Calls.withdrawn`), so at every earlier place, where it was
open, To answer lists it; from where it was let go its state, `withdrawn`, says it is nobody's.
`runThere` needed no rule. Red first: `session/run-rules.test.ts`; `page/held/run-there.test.ts`
holds the place's side. contracts.md §7.5 and the event's comment say it.
DEVIATED: none
PLAN IMPACT: a `withdrawn` call may carry `toAnswer: true`; every reader asks its state too.
DEFERRED: none
DEBT FILED: none
QA: skipped (the final QA rechecks B1 by hand, the lead's brief).
REVIEW (miza), verbatim:
- "recheck 18 (eb4d641d24). VERDICT: approve with debt. […] Right fix at the right level: the
  session no longer erases a fact at withdrawal, a special case goes, and runThere needs no new
  rule. I read the readers of toAnswer (openCalls, waitsNow, anyForPerson, personAwaited, the
  fixture panel): each asks the state too, so a withdrawn call is offered to nobody.
  contexts.tsx callRow does not ask it, but only sees calls still awaited. NIT, not blocking:
  the edited comment […] was not rewrapped […] Read only, no tests run."
- "recheck 19 (73f70e5bfc). VERDICT: approve. Comment only, the nit is paid, nothing new. No
  open P5a debt of mine that I know of. No tests run."
RISK: not seen in a browser. Floor: quick tier of session, page, protocol, panels, view and
test/ (817 files passed), typecheck (root, playground), lint.
