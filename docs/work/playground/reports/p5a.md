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
