---
status: done
---
PHASE p5f — done

SHIPPED:
- Runtime: a context's commit says what the calls into it did in the segment (`Commit.calls`,
  `CallRan`: each begun, by its function; each returned, with its value as the run's record
  shows one) and how many still run (`Commit.open`, derived from the invocations running). Who
  made an invocation is its own to say (`Invocation.bookkeeping: 'jobLoop' | 'heldCall'`,
  replacing `ofJobLoop`), asked in one place (`isCall`). A start's end carries its shown value.
- Session: moments and standings read that. `session/record/own-calls.ts` is deleted, with
  `ownSince` and `calledInto`. A context with a call open under no wait is `running`; a save is
  told after the end of the stretch it saved.
- One shape for what a stream returned: `returned: RecordedValue`, in a standing and a moment;
  `Standing.result` is gone. `called.function` is the function as the record names it.
- A run's end tells what it left open (`runEnded`): a start not over is `unsettled`; a crash let
  through to a call a context's job made fails that context (`answered` by the crash, `failed`).
- contracts.md §7.1 and §7.2 amended as approved (#226896); docs/arch/runtime.md and
  playground.md updated; both "P5a review" debts ticked.
- Tests: `session/run/calls-ran.test.ts` (the four Done-when cases, plus QA's four),
  `runtime/host/reports.test.ts`, `runtime/run/instances/invocations.test.ts`.

DEVIATED: none beyond the two contract amendments komu approved (#226896).

PLAN IMPACT:
- P5b reads `Standing.returned` / the `returned` moment's `value` (a `RecordedValue`) wherever it
  read `result`; `playground/panels/debugger/returned-words.ts` is deleted, the debugger writes
  `recordedWords(standing.returned)`. Page fallout was compile-only: `debugger.tsx`,
  `debugger.test.tsx`, `leave.test-kit.ts`, `web/testing/stub-frame.test-kit.tsx`,
  `web-shell.nightly.test.ts` (its text was stale: `main finished 2` → `main returned 2`).
- `called.function` is now a name (`/pkg/main.twice`), not a start key.
- A context's stream may tell `returned` then `saved` where it told `saved` then `returned`.

DEFERRED:
- P5c's `it.fails` test (`playground/panels/debugger/real-run.test.ts`, "writes what a start and
  what a context returned the same", #227190): P5c was not on the task branch while this phase
  ran, so it is not turned on here. Turn it on where P5c and P5f meet.
- `web-shell.nightly.test.ts`, `dev.slow.nightly.test.ts` and the shop's
  `dev-playground.slow.nightly.test.ts` were edited and typecheck, but were not run (nightly tier).

DEBT FILED (by QA, all open, for the lead and the human):
- [ ] P5f QA, for the human to rule: a start's result is now cut as the record cuts values
  (64 parts, 400 characters of a text, 8 deep), where its whole JSON was written before.
- [ ] P5f QA: a crash answered into a context's job tells the start's `failed` before the
  context's `answered` and `failed`, and that start has no `answered` before its `failed`.
- [ ] P5f QA, not verified: a held function's call (§18) is the runtime's own, so it is told as
  neither `called` nor `returned`.

QA (fela, r60): approve.
"P5f QA verdict: pass (herd verdict p5f approve recorded). Two commits added on playground--p5f: 09e1c99d9d (tests), 528b708c10 (debts).

VERDICT: pass

VIOLATIONS
none. Each done-when holds: `called` + `returned` with value for a program-made call, a returned value with the record dropped (stepsKept 4), a failed context for a crash in its delegated job, `unsettled` for a stopped start; own-calls.ts and returned-words.ts gone, no reader of `Standing.result` / `ownSince` / `calledInto` left in src, playground, website, docs; both "P5a review" debts ticked; contracts.md §7 amended.

TESTS ADDED (src/playground/session/run/calls-ran.test.ts, behaviour tests, 4 new, ~0.7 s each)
- several calls into one context told by one commit: each call by its function, each of the 3 returns with its value (the ticked debt "carry a list" had no test)
- a second call that panics: called then failed, no save, the standing drops its old `returned`
- a crash in a context's job: the start beside it unsettled with its call unanswered, a start that had returned stays returned
- a stop: a start that returned before it stays returned, no second end moment

AMBIGUITIES (filed in debts.md, not resolved)
1. A start's result is now cut as the record cuts values (64 parts, 400 chars, 8 deep); before, its whole JSON was written. Repro: a start returning a struct with a 100-item array then other fields: `returned` holds 61 items and the later fields as `{kind:'cut'}`. The plan asks for one shape and names neither.
2. On a crash in a context's job, the start's `failed` is numbered before the context's `answered`/`failed`, and that start has no `answered` before its `failed`. §7.1 orders one stream, not two.
3. A call of a function a context holds (§18 held calls) is marked the runtime's own, so it is told as neither `called` nor `returned`.

UNCOVERED
- Held calls (3): not exercised, no fixture program found for them.
- "P5f tells the lead of the contract amendment": not verifiable from the diff.
- Page in a browser: not in this phase's done-when; debugger reads `standing.returned` through `recordedWords`, checked by reading only.

ROOT CAUSES
none for violations. Behind ambiguity 1: the one shape chosen is the record's, a lossy form built for per-statement telling, now also carrying a program's final result. Behind 2: a crash in a job is known to the runtime only as the start's panic, so the context's failure is still inferred by the session at run end, the last inference left after this phase."

REVIEW (hole, r59): changes, then approve, then approve again after QA's commits.
First verdict, "changes required": (1) "a call is open in this context" had three homes
(`Invocations.#running`, the session's `#open` delta count, the moments' guess), already
disagreeing; (2) which invocations a commit tells was decided twice, so a held call's follower
told an unpaired `returned` and a withdrawn call stayed open for good; nit: a `NaN` sentinel key
in `calls.ts` `crashed`. Fixed in 097c0f7c27.
Recheck: "p5f recheck of 097c0f7c27: APPROVE. All three findings closed: Commit.open is derived from Invocations.#running (session #open and the moments guess are gone, Stood.runs carries the one answer); which invocations are told is one rule (isCall over Invocation.bookkeeping), so a held call follower tells no return and a withdrawn call leaves nothing open; NaN key gone. Docs and contracts match. Nothing new to flag; a second witness, validate as you see fit."
Last: "p5f recheck of 09e1c99d9d + 528b708c10: APPROVE (tests and debts only, no source change; shared setup is one helper, nothing to flag). One thing to carry up, not blocking: the first new debt (a start result now cut by shownLimits where its whole JSON was written before) is a user-visible regression made by the one-shape decision. It is filed for the human, so make sure it actually reaches him before P5b builds readers on the cut value. Second witness only; your call."

RISK:
- The cut result (first debt) is user-visible: a large value a start returns is shown cut. It
  needs the human's ruling before P5b builds on it.
- The held-call and withdrawn-call cases are covered by unit tests on `Invocations` alone, not by
  a real program.
- I used a mark on the invocation, not the reviewer's suggested set of calls told begun: a set
  is lost when a run is read back (a crash at every await, a snapshot), the mark is not.

---

REOPENED — the final QA's B6 (exploratory-qa-2.md, root cause 4) — done

SHIPPED: a crash fails a stream where it waited (d0bb51d685). The context whose job's call
crashed fails at its wait on that job; the start that served it fails at its wait on that
context (else at its first wait naming a frame). The `failed` moment's `site` is that wait's
line, and `Standing.error.frame` its frame, as `WaitShown.frame` is a wait's.
TEST FIRST: `playground/panels/debugger/real-run.test.ts`, "a real run a crash ended": two
contexts, Sara's call crashed. Red before the fix as QA saw it (the context shown in
`block in main`, `main` in `block in requestLeave`), green after.
PAGE TOUCHED: `playground/panels/debugger/stack-asked.ts` `standingPlace` prefers
`standing.error.frame` (one rule, three lines); nothing else of the page.
CONTRACT: contracts.md §7.2 and docs/arch/playground.md say it; `Standing.error` gains the
optional `frame`.
CHECKS: typecheck (root, playground), biome, citations, quick tests of `src/playground/session`,
`playground/panels/debugger`, `playground/view`. No full verify.

REVIEW (hole, r59): "p5f recheck of d0bb51d685: APPROVE (read, not run). The crash is the session own doing, so the session naming the wait it came in at is its to know, not a new inference of runtime state; it reuses awaited() and WaitShown.frame, one new optional field (Standing.error.frame), contract and arch doc updated, test present. One question, not blocking: the third fallback of #failedAt ("else the first wait naming a frame") is a guess where the first two are facts. If it is reachable, a start failing of its own panic while a crash is pending and another of its calls waits would be shown at that unrelated wait; if it is not reachable, drop it (undefined already means read the last step). Second witness only; validate and decide yourself."

QA (fela, r60): "p5f recheck: approve (recorded). d0bb51d685 holds: a crash fails the context at its wait on the job and the start at its wait on that context, the failed moment at the wait line and step, error.frame the wait frame; contracts.md and arch amended with it. Ran calls-ran, moments, run-life and debugger real-run tests: 43 pass, my 4 tests among them. Not exercised: a start that panics by itself in the same turn a crash was let through would take the first wait naming a frame as where it failed (#failedAt fallback). My three filed ambiguities stand untouched (start result cut, start failed numbered before the context it follows, held calls untold)."

RISK: the third fallback of `#failedAt` is kept: a start failed by a crash while it waits on
something other than the crashed context (a timer, another context) is shown at that wait,
where it stood. Both examiners note it is untested; no real program exercises it here.
B7 shares root cause 4 and is not touched.

---

REOPENED — wave 2, the session's types (plan.md § P5f, design-session.md) — done

SHIPPED (ba85da3ca8..HEAD, a commit each, no reader's behaviour changed):
- Moves: the ring to `src/playground/record/`; `StepWay`, `refused`, `StretchPlaces` to
  `protocol/page-commands.ts`; the layers refuse `protocol/` importing `history/`, `session/`,
  `page/` (`playground-protocol-reaches-up`).
- `Awaited` a union by kind, a timer with `timer` (its future's id) and `until`; read by
  `callAwaited` beside the type.
- `Failure { message, trace: TraceLine[] }` once; the runner reads the trace; `RunEnd.panicked`
  has no trace.
- `AppRequest` derived from `Turn`.
- A start says `isMain`; `mainStart` and `MAIN` are gone.
- `MomentWhat` as the design has it (`ran` declared); a stream's end is derived from how it
  stands (`Stood.end` gone).
- A page's moments dense (`withMoment`), every hole guard gone.
- A log line held with its event's id, Logs keyed by it; `over?: number` declared on a statement's step.
- Where a timer was made kept by the timer's id; `protocolVersion` 2.
- `contracts.md` §2, §3, §4, §7 rewritten to the wire as it is (§7 renumbered: 7.1 moment, 7.2
  standing, 7.3 sites, 7.4 position, 7.5 run as of a place, 7.6 breakpoints); arch and reuse docs true.
- Type tests: `src/playground/protocol/protocol-types.test.ts`; `page/held/projection.test.ts`.

DEVIATED:
- `standInStatesKept` not moved: P1c already homed it in `protocol/agreed.ts`.
- `siteAt` stays imported by the session (`session/record/named.ts`): moved to `build/` and moved
  back, since cohesion places it with its only users and the record is the arch doc's stated
  exception. The session imports no `traceLines`.
- `contracts.md` §1, §5, §6 (folders, toolchain entries, the frame) are not the wire: left, but
  for the lines my moves made untrue. They still name the phases that built them.
- `tsm.json`: `page-commands.ts` 11 → 14 exports, with its reason.

PLAN IMPACT:
- **For the lead to rule before wave 3 (both examiners):** a `returned` moment of a call into a
  context that still waits says its value nowhere (`stood` is `waiting`). The design's type has
  no value on `returned`; no reader showed it. Two tests changed meaning, not shape
  (`calls-ran.test.ts` int(14) → undefined, `moments.test.ts` 10 → `waiting`). Filed in
  debts.md under P5a by the reviewer.
- P5a: the Clock's rows and the `timer` event are still an instant (`TimerNamed`); the debt line
  under P5a says what is left. `ran` is declared, words "Ran" (`moment-words.ts`).
- P4b: `over` is declared, told by nobody; ring internals (Q3-c, Q3-d) untouched.
- A page of protocol 1 reloads once against a session of 2.

DEFERRED: none beyond the above.

DEBT FILED: the returned value (reviewer, under P5a). My section of debts.md is gone, each line
paid. Refused as not mine: Time-as-JSON (the lead moved it to P5b on the task branch; QA
restored it here, I dropped it again so it is not kept twice: keep the task branch's line on merge).

CHECKS: typecheck (root, examples, playground, website, website/src/playground), `npm run lint`,
cohesion, citations clean. Whole quick tier: one failure, `test/run-path.test.ts` on
`src/playground/session/app-requests.test.ts`, the line P1c fixed on the task branch (not in
this branch). Slow tier of the playground, dev and ORM paths: 39 pass. Nightly browser tests of
both shells, the ORM panel and the site: 112 pass, one fails, `playground/page.nightly.test.ts`
"lays its panels out by the width of its own box", known since P5h (reports/p1c.md). No full verify.

REVIEW (hole, r59), first: "p5f recheck, ba85da3ca8..ceffc9ae78 (12 commits): APPROVE WITH DEBT. A second witness: validate each point and decide yourself. Read in full except parts of contracts.md; ran the tests of session/run, page/held and protocol (83 pass) and depcruise over src/playground (clean). Not run: the full suite, lint, typecheck. My earlier findings stay closed. The done-when's type and layer rules are met. FILED AS DEBT (docs/work/playground/debts.md, under the P5a questions; left UNCOMMITTED in the worktree, please commit it) 1. A returned value is dropped from history. A call returning into a context that still waits now tells `returned` with its value nowhere on the moment. contracts.md §7.1 states this on purpose and no reader shows it, so it does not block. But the plan said no behaviour changed and only fixtures' shapes change, and moments.test.ts swapped the assertion of `10` for `stood.state === 'waiting'`. The two facts were called one; they coincide only when the context rests. FIX NOW, a line each (not blocking) 2. page-events.ts, `MomentWhat` doc: \"what a `returned` gave `stood.returned`\" lacks the exception the contract states. 3. starts-and-contexts.ts:67, `timerSet`: the comment still says \"due at `at`\"; the parameter is now the timer's id. 4. command-answers.ts banner: says answers are worded \"in one place\"; `refused` now lives in protocol/page-commands.ts. 5. debts.md, P5a recheck 10: its last sentence speaks of `Stood.endedAt` beside `end`, and `end` is gone. QUESTION 6. `ran` and `over` are declared and nothing tells them yet. Planned that way for P5a and P4b, so fine; if either phase drops its part, the declaration goes too. ROOT CAUSE \"Say it once\" was applied to pairs that usually match. Before deleting one of two fields, ask whether they are the same fact in every state; an assertion that has to change its meaning, not its shape, is the sign they are not."
Then (2–5 fixed, de84479cac): "p5f recheck of 5229704194 + de84479cac: APPROVE. All four small notes are fixed and the debt is committed; comments and docs only, nothing new to flag. Still open for the lead to rule: the returned value of a call into a context that still waits (debts.md)."
Last, after QA's commits: "p5f recheck of a05648a752, cbfcb5c2f2, cfac180db9: APPROVE. The new test covers the timer identity (two timers of one instant, each with its own line; I ran it, passes). The Time debt is on the playground branch, so dropping it here loses nothing: when merging, keep that line in debts.md. Nothing new to flag."

QA (deri, r94; a fresh one, started by `herd qa` where a recheck of fela was meant): "P5f QA verdict: pass (approved), one deleted debt restored and one ruling needed from you. VERDICT: pass. VIOLATIONS None in the code. One in the paperwork, corrected by me: 1. plan.md, Process (\"a paid line is deleted\"; \"a finding refused is said in the report with its reason\"): 4deee0c280 deleted the P5e debt \"a `Time` that crossed as JSON still reads as its text\" without paying it. […] The fix would change what a person sees, so it is outside P5f. I restored the line; place it in a phase. AMBIGUITY (already in debts.md under P5a, not resolved by me) A call that returns into a context still waiting has its value nowhere on the moment. design-session.md says `what` keeps what `stood` cannot say, but its literal type has no value on `returned`; contracts.md §7.1 now accepts the loss. This is the one place where tests changed more than fixture shapes: calls-ran.test.ts went from expecting int(14) to undefined, and moments.test.ts from value 10 to `waiting`. No reader shows the value today. Rule on it before wave 3 builds on the moments. DONE-WHEN - Types: @ts-expect-error tests hold under typecheck. - Layers: probe files in protocol/ importing history/, session/ and page/ were each refused by depcruise (probes removed). - Tests: 814 in src/playground and playground pass, 387 in src/cli/commands/dev, ORM and the site's examples. Typecheck, lint, citations and cohesion are clean. - Real runs, by throwaway probes: timer ids lead to the right line in loops, two contexts and delegated jobs with timers of their own; a page that joins mid-run holds the same moments as the first, each at its number, across a clean restart too. E2E TESTS ADDED src/playground/session/record/timers-set.test.ts, \"two timers due at one instant\": two waits, each with its own id, line and time made. It fails if timers are keyed by instant again (checked by mutation). UNCOVERED - Nightly browser tests of both shells: not run. - Logs row identity past 10,000 lines: ids are tested in the projection, `key={line.id}` was read only. - `over` and `ran` are declared, not told: deferred by the plan to P4b and P5a. ROOT CAUSES - The ambiguity: `stood` says how a stream stands, while a returned value is a fact of what happened. Folding one into the other works only when the context rests. - The deleted debt: the whole P5f section was removed at once, not line by line."

RISK: the returned value above; `withMoment` appends a moment numbered past the list's length
(the log keeps every moment, so none comes), where its number would then not be its place.
