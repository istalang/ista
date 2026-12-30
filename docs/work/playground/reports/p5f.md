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
