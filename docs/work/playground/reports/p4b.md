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
