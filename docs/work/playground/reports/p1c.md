---
status: done
---
PHASE p1c — done

SHIPPED:
- `src/playground`: `build/` (a workspace's program built, `programInterface` moved below the cli, the input checks), `protocol/`, `runner/` (the program and host modules behind a channel; in-thread and thread runners), `session/` (builds, the one run, pacing and clock, numbered event log, command answers), `page/` (transport, projection, `viewOf`, a panel's session, page outputs), `testing/` (recording doubles, the fixture plug-in). Entries `/playground`, `/playground/node`, `/playground/testing`.
- Every "Done when" case is a test with no page: `session/run/calls.test.ts`, `session/pacing.test.ts`, `session/run-life.test.ts`, `session/app-requests.test.ts`, `session/event-log.test.ts`, `runner/stand-in.test.ts`, `runner/thread-runner.slow.test.ts` (busy, kill, clean reload), `page/view.test.ts`, `testing/recording.test.ts`, QA's `session/run-rules.test.ts`.
- Below the playground: a built program as a module importing nothing (codegen); `clashWords`; tests' workspaces on `memoryFiles` + `servedProjects`; `thrownMessage`, `neighbourModule`, `textModuleAddress`, `hostProblemWords`/`repeatedExternWords`, `schemaCheck`, each the one home of what was copied.
- Docs: `docs/arch/playground.md`, `docs/reuse/playground.md` (new), architecture, boundary, runtime, spec §17.3 bullet, contracts.md §3 and §5 amended to what is built.
- Floor: build, typecheck, lint (biome + depcruise), cohesion, citations, knip, quick tests of playground/cli/runtime/definition/live/packages/foundation, slow tests of `src/playground`, `playground/page-outputs`, `test/exports`: green. No full verify (yours at merge).

DEVIATED (each approved by you, or yours to rule):
- Start and context are two event kinds; whoever ran something is `RanBy = { start } | { context }` (your #221280). `Commit.parent` is `Maker = { instance } | { live }` (your #221300).
- The built page ships under `dist/playground-page/` (approved earlier).
- The fixture plug-in lives in `src/playground/testing/fixture/`, not exported by the testing barrel.
- `src/foundation/language/{run-failure,failure-messages}.ts` moved into `failures/` (folder cap, with the new `host-problems.ts`); `first-met.ts` into `structures/collections/`; package export `./failure-messages` keeps its name, its dist path changed.

PLAN IMPACT (P2a/P2b/P2c/P4b must assume):
- Page events: `start { name, function } & Standing`, `context { name, parent: RanBy | undefined } & Standing`; `Standing { state, waits, result?, error? }`. No `wait` event: waits ride on their start or context. `call.by: RanBy`; `log.by: RanBy | { standIn }`; `timer`: `TimerNamed { of: RanBy, at }`. `save.context` and the `call` command stay contexts only.
- View and panel session: `starts` and `contexts` maps/lists; `selection: RanBy | undefined`, `select(RanBy)`.
- `EventOf<Kind>` (`protocol/page-events.ts`), `CommandOf<Kind>` (`protocol/page-commands.ts`), `RanBy`/`sameRan`/`TimerNamed` (`protocol/ran-by.ts`); all exported by `/playground`.
- Runner protocol: every time is a number of milliseconds; the runner alone converts (`runner/told.ts`). `called.by`, `committed.parent` are refs; `waiting { start, waits }`; `fire { timer, now }`.
- A start or call with arguments the program cannot take: the start is answered `done` then told failed with why; the call is refused with why; the run lives. A main so started ends the run as panicked.
- A refused `base.app.start` is an `error` log `by: { standIn }`. `base.hold` on a synchronous call throws.
- A thread runner must be loaded from `dist` (sources import `.ista` text only vitest reads). The in-thread runner shares modules with its host; only the thread one reloads clean.
- The run number bumps on every clean state. A `once`/`run` context that is idle shows `waiting` with no waits. Only each run's next timer is told (`PacedRun.timers()`).
- P4b: record steps/variables are types and fixtures only; `RecordedValue` is `unknown` (debt).

DEFERRED: the record's answers (`steps`, `variables`) to P4b, per plan.

DEBT FILED (docs/work/playground/debts.md):
- `RecordedValue` typed `unknown` until P4a's `Shown` (P4b).
- The event log is unbounded within a run (P2b or P2c).
- A wait on an external call names only its extern, so `Calls.awaitedBy` guesses the last open (P4b).
- The argument check stands in front of the cause: a codec's refusal deep in a step still ends the runner (the paced run should fail that one start or call).
- Nit: two casts in `build/input-check.ts`.

QA (legi, r21), first verdict verbatim:

P1c QA verdict: fail (herd verdict p1c changes recorded) — one violation, 7 red tests committed in 250ec47318.

VERDICT: fail

VIOLATIONS
1. design.md §2.2 ("A run ends when it is stopped, when a call is answered with a crash, when main panics, or by itself"; "any other start joins the run") — a start or a call into a context whose arguments the program cannot take must leave the live run alone; instead it ends the whole run as `failed` (the runner's own failure, a toolchain stack as its message), and a bad start is even answered `done`.
   repro:    npx vitest run src/playground/session/run-rules.test.ts --bail=0
   observed: 7 fail. With main waiting on a held call and a context `taker` waiting:
             - page `start other(Int)` with arguments `["many"]`, `[]`, `[` (also `7`): answered `done { name }`, then run `ended { how: 'failed', message: "Refusal: /pkg/main.other(Int) argument 1: expected an integer…\n at …" }` (or a lossless-json SyntaxError stack); the new start stays `running` forever.
             - page `call taker give(Int)` with `[` or `["many"]`: answered refused "The context ended before it answered.", run ended `failed` the same way.
             - a stand-in's `base.app.start` / `base.app.call` with `['many']`: same end.
             An unknown function in `call` is refused properly and the run lives, so only arguments take this path.
   expected: the command refused (or that one start failed) with the reason; run stays live, main's held call still answerable, run finishes with 42.

E2E TESTS ADDED
src/playground/session/run-rules.test.ts (quick tier, through sessionTest, no page) — 10 green, 7 red (the violation):
- clean start: clock back to real time, pace kept, timers and calls gone
- step while playing pauses first and lets exactly one through
- answers given while paused: held in the order given, one per step in that order
- a stand-in's needsPerson alone holds the clock while playing, released it jumps
- a context that panics: failed with its error and the run goes on; panics main where main awaits it
- a call the program let go of (select loser): withdrawn, not answerable, run ends by itself
- crash answer: run ends, contexts keep their last save; a wait on a call names its stand-in's panel
- a command naming another session: wrongSession, nothing done
- base.manifest is the build's interface
- bad arguments to start/call, from a page and from a stand-in (red)

UNCOVERED
- Thread-runner behaviour (endless loop reported busy then killed, modules loaded anew): only in thread-runner.slow.test.ts, which needs the build; not run by me, the lead's full suite.
- "Move the clock past two timers … held when paused": for two timers of ONE run only the earliest is told as due; the later shows once the first fired (PacedRun.timers() gives each run's earliest). Documented in pacing.ts; contracts.md §3 `timer` says "each timer". Ambiguity for the lead to rule, not counted.
- `answer` is accepted for any open asynchronous call, not only one left for the person (contracts.md §3: "a person's answer to a held call"; design.md §9 sets "taking a call over from a stand-in" aside). The module's later answer is dropped. Ambiguity, not counted.
- `stop` before any start ends a run that never began (`life: 'ended', how: 'stopped'`); spec is silent.

ROOT CAUSES
- Arguments cross the session as opaque JSON text and are first decoded and checked inside the runner's turn loop (runner.ts `#apply` → `argumentsOf`, `paced.start`, `#called`'s decode outside its try), where any throw is the runner's own failure. Answers got a check at the session's edge against the build's schemas (answer-check.ts); starts and calls into contexts got none, though the interface holds their parameter schemas too. One rule ("checked before it reaches the program") has a home for one of its three inputs.
- `failed` is one bucket for "the toolchain broke" and "what was asked was refused by the runtime": a `Refusal` thrown by the runtime is told as the runner's death instead of as the turn's answer, so a turn has no way to be refused (only `call` to an unknown function is, through `returned`).

QA recheck, verbatim:

P1c re-examined: pass, herd verdict p1c approve recorded. 2c4b290eea checks start and call arguments against the interface schemas in the runner; all 17 tests of run-rules.test.ts and the whole src/playground quick tier (84) pass, typecheck clean. Still open for your ruling, not blocking: only the earliest due timer of one run is told when paused; answer is accepted for any open async call; a main started with unfit arguments ends the run as panicked. Slow thread-runner tests not run by me.

REVIEW (rose, r20), first verdict verbatim:

REVIEW: phase p1c
VERDICT: changes required

A second witness, not an instruction: validate each point yourself and decide. The phase is well built overall (one fold, one answer path, seams passed in, banners carry the why); the points below are what four parallel phases would otherwise inherit.

QUALITY — must fix

1. One representation per meaning — a start and a context share one identity (their name) in `Contexts.#contexts`, the `context`/`wait` events, the event log's standing key and the projection's maps, while the runtime keeps them apart (`WaitingTimer { instance, live }`, which `TimerNamed` already copies). CONFIRMED by a throwaway probe: `live async fn main` awaiting `runtime.once("main") work()` ends with ONE entry `{ name: 'main', live: false, parent: 'main', result: '6' }`: the start's result on the context, the context its own parent, its own result lost.
   Direction (less code, not more): two event kinds, `start` and `context`, instead of one with `live` + optional `function`. That also deletes the `live` filters in `allAtRest`/`anyContextGoing`/`waiting`.
   cost if unfixed: P2a/P2b/P2c/P4b all build on this event shape; changing a protocol kind after they fork is a four-way merge.

2. Naming (E: one name, one meaning) — "record" is two things in one class: `Session.#record: RunRecord` (calls, contexts, stand-ins) and `SessionSeams.record: RecordReader` / `record-protocol.ts` / the `record` event (the statement record). P4b is told to add `session/record/` beside `session/run/run-record.ts`. Rename the run's one now (it is what a run told: calls, contexts, stand-ins).
   cost if unfixed: P4b lands a second `record` folder next to `RunRecord`; every reader has to ask which.

3. DRY — copies this phase added:
   a. `'<host>' implements <key>, which '<other>' does too.` is now worded a third time (`runner/runner.ts`, beside `live/standalone.ts` and `packages/schema/diagnostics.ts`). Same case as `clashWords`, which this phase did unify: one `problemWords(HostProblem)` beside `hostsTogether`. (`docs/arch/boundary.md` says wording is each runner's own; three identical sentences say otherwise. Question that ruling.)
   b. Reading an interface schema with zod: `session/run/answer-check.ts` and `cli/json-schema-arbitrary.test-kit.ts` `validator` — same `{ ...schema, $defs }` + `z.fromJSONSchema`, two different bigint rules (`asParsed` vs `safe`). One reader; the kit calls it.
   c. `error instanceof Error ? error.message : String(error)`: `messageOf` exists in `runner/told.ts`, and is re-spelled in `watched-externs.ts`, `shell-commands.ts`, `answer-check.ts` (and 4 older sites in runtime/definition). One home low enough for all.
   d. `{ kind: Kind } & Commands[Kind]['command']` is `CommandOf` (session/command-answers.ts), spelled again in `Transport.send` and `session.test-kit.ts`; `Extract<EventBody, { kind }>` is `EventOf` (page/projection.ts), spelled again in calls, contexts, builds, pacing, event-log. Both belong in `protocol/`, beside the tables they index.
   e. Minor: the "neighbour by extension" trick (`thread-runner.ts`, `cli/commands/side-runs/protocol.ts` `workerFile`); the `data:text/javascript` address (runner.ts, fixture.test-kit.ts).
   cost if unfixed: each is a rule to change in N places; (b) already disagrees with itself.

4. No double standards — the kit's own doubles skip the one-way rules `docs/reuse/playground.md` states: `recordingBase.publish` and `.command` hand back raw values where the runner applies `forPage` ("a panel never sees a bigint"), and `recordingSession.call` writes `JSON.stringify` where the real path writes `encodeJson`. A plug-in test green on the double can break on a real page.
   Direction: the doubles call `forPage` / `encodeJson`.

5. Illegal states representable — `Session` holds a run as six loose fields (`#life`, `#end`, `#runner`, `#isServing`, `#crashed`, `#starts`); `#ended` kills the runner but keeps it, so "the runner unless ended" is re-derived in four places (pacing's `link` seam, `standIn`, `stop`, `#tellRun`). One union (`none { runner? } | live { runner, serving, crashed? } | ended { end }`) deletes those guards. `session.ts` is at the 400-line cap, and P4b adds to it.

Question, not a defect (may be load-bearing): a time is a bigint in the runner's protocol and a number in the page's, so the session converts both ways (`pacing.ts` x4, `contexts.ts`, `session.ts`), and a timer goes bigint -> number -> bigint to be fired. Values already convert once at the runtime's edge (`runner/told.ts`); time could too. Same for the run's life: `life` + `paused` in the event, the four states of `design.md` §4.2 rebuilt in `panel-session.ts` (`paceOf`).

QUALITY — filed as debt
1. A wait on an external call names only the extern, so `Calls.awaitedBy` guesses the call by (context, key), last open -> debts.md (P4b; needs P1b's `Wait` to carry the call).

CORRECTNESS
1. Start/context name collision (must-fix 1), confirmed.
2. `base.app.start` refused (unknown key, refused start) is swallowed: `session.ts` `#heard` drops the answer, and `Base.app.start` returns nothing. A plug-in author's typo does nothing, silently. Plausible fix: tell it as a log event of the stand-in.
3. `base.hold(call)` on a synchronous call is not refused (`connected-stand-ins.ts`: `numberOf` is set for sync calls too); the never-settling promise becomes the extern's value. The invariant "a synchronous extern can't be held" is unenforced at its one entry.
4. An event id is parsed two ways (`event-log.ts`: `split(':')` in `#following`, `lastIndexOf(':')` in `numberOf`); a session id holding ':' never resumes. One parser.

ARCHITECTURE DOC
`docs/arch/playground.md` and `docs/reuse/playground.md` are accurate to the code. They need a line if 1 or 2 change (two event kinds; the renamed record). `boundary.md`'s "wording a problem is each runner's own" should go with 3a.

ROOT CAUSES
- Vocabulary before types. The contract's words are overloaded and the code followed them: "context" (start or instance), "record" (run's or statement's), "call" (external call event, call-into-context command, `Calls` vs `ContextCalls`). Findings 1 and 2 are that, not slips. Fix the words in `contracts.md` and the types follow.
- Runtime types passed through raw (`Wait`, `WaitingTimer`), so the session reconstructs what the runner knew: identity (`live`), the call a wait is on, the time's unit. The runner's `told.ts` is the one edge; it converts values but not these.
- DRY was searched inside the phase's own surface (`clashWords`, page outputs, workspaces: well done) but not one layer out (host problem words, the schema validator kit).

REVIEW recheck, verbatim:

REVIEW: phase p1c (recheck) — VERDICT: approve. All five must-fix findings and the four correctness points are resolved in the commits (start/context apart via RanBy with a test; RunKept; one home each for thrown words, host-problem words, schema check, CommandOf/EventOf, neighbour/text module address; doubles go through forPage/encodeJson; Run union; time is a number above the runner; hold refused on a sync call; one id parser; refused app.start told as the stand-in own log). Three nits, none blocking, validate yourself: (1) debts.md now holds the awaitedBy debt twice (my line and yours) — drop one; (2) runner/runner.ts: the TSDoc "Runs a runner on channel" sits above argumentsOf instead of runner(); (3) session.ts is 419 raw lines — confirm the lint count is still under 400.

REVIEW recheck 3 (after QA's fix), verbatim:

REVIEW: phase p1c (recheck 3) — VERDICT: approve. 2c4b290eea/250ec47318 are sound: one reader (schemaCheck), answer-check folded into inputChecksOf, no new copy. Two non-blocking points, validate yourself: (1) Fix-cause question: the check stands in front of the real cause — a codec refusal deep in a step still ends the runner with every run. Any gap between schema and codec reopens it; the owning fix is the paced run failing that one start/call. Worth a debts.md line if you agree (I did not file it: your call whether it is real). (2) Simpler for starts: every start, a page-s and a stand-in-s, already passes Session.#start, which holds the interface — checking there answers `refused` with why and makes no run, instead of a start told failed (and for main, a run ended as panicked). Only calls need the runner-side check. Nit: the `(given as { why?: string }).why` casts in input-check.ts — narrow with an early return instead.

RISK / yours to rule:
- QA's three open points: only the earliest due timer of one run is told when paused (contracts.md §3 says "each timer"); `answer` is accepted for any open asynchronous call, not only a held one; a main started with unfit arguments ends the run as panicked.
- Reviewer's point 2: a start's arguments could be checked in `Session.#start` (refused, no run made) instead of in the runner (told failed). I kept one place, the runner's turn, for starts and calls alike; `session.ts` is also at the 400-line cap.
- `stop` before any start gives `ended: stopped`; the spec is silent.
- Your `commit -a` swept my uncommitted edits once (rebuilt by you as 14fd3b2276 and a9a04d8dc6); my commits since are by path, on top of a9a04d8dc6.
- The foundation moves touch import lines in ~40 files: P4a's branch may conflict there, mechanically.

---

# Reopened: a clock moved by hand jumped past timers

PHASE p1c — done

SHIPPED: a clock moved by hand while playing no longer jumps past the timers a program sets after a module's answer. Cause: `Pacing.#paced` read "no timer is known before the target" as arrived, while a module's answer, and the timer set after it, was still on its way; a later timer already known was let through too early in the same way. Now the clock on its way stays up to a second of real time (`answersWithin`, a session's seam) once for each call a module may be answering, then goes on. Calls left for the person, and those of a stand-in that says it waits for the person, get no stay. Commits bcd80ce413, f66d0bb15f, 976a5380bc, QA's 5fb691b637.

TESTS (`session/pacing.test.ts`): the timers set after each answer fire at their own times, with none known and with a later one known (both red before the fix); a silent call is stayed for once and passed; a stand-in waiting for the person does not keep the clock; QA's deadline over a silent call.

CHECKS: quick tests of `src/playground`, root typecheck, Biome on `src/playground` on the last commit; cohesion and citations on the same source before its last test edit. No build, no slow tests, no full verify.

DEVIATED: none from the plan. The bound is my choice: my first fix waited for the answer without one, and QA showed that a deadline over a call never answered then never fires.

PLAN IMPACT: `PaceWatching.answersWithin` (default 1000 ms, 0 stays for none); `sessionTest` sets 0, so a test of the stay gives its own.

DEBT PAID, none left: the two waits of `Pacing` are one unit, `Stays` (`session/pacing/stays.ts`; the pacing files now have a folder, `session/pacing/`), a wait called off once nothing is left to stay for. By your ruling no event tells where a moving clock is going; the banner says so.

REPLAYED: the site's Leave example on its own hosts, sara answered, +7 days while playing, with real timers: reza's saves at days 0, 2, 2, 4, 4, 6, 6. With the stay set to 0, the reported 0, 2, 7.

RISK: a module slower than a second still answers late, and the timers set after it fire at the clock's present, as in the bug reported. The session cannot tell a slow call from one never answered. I corrected one assertion of QA's test (the clock at +1d, where the run ends by itself, not +3d); 2b39dd732c gives +1d too, QA was told and approved.

QA (legi, r21), verbatim:

#228657:

P1c re-examined: fail (herd verdict p1c changes recorded) — bcd80ce413 breaks a deadline over a call; red test committed as 5fb691b637.

VERDICT: fail

VIOLATIONS
1. design.md §2.3 ("Moving the clock by hand … The timers passed fire in order") and §10 ("only the clock's jump waits for the person") — a clock moved by hand while playing must pass the timers before its target; since bcd80ce413 it does nothing while any module's call is open and unanswered, even when the timer passed is the very thing that ends that wait.
   repro:    cd .work/playground--p1c && node_modules/.bin/vitest run src/playground/session/pacing.test.ts -t "deadline over a call"
   observed: `select` of `post(1)` and `time.delay(1d)`, the module of `post` never answering; `clock { by: 3d }` is answered `done`, the clock stays at the start, the 1d timer stays `due: false`, call 1 stays `open`, main `waiting`, for good. Before the fix the timer fired and the call was withdrawn.
   expected: the deadline fires, call 1 `withdrawn`, main returns 0, the clock arrives at +3d.
   The stuck clock is already written down in debts.md (f66d0bb15f) as a missing event; it is the behaviour itself that is wrong: a timeout over a service call is the ordinary reason to move a clock.

No finding on f66d0bb15f. The fix's own three tests pass; the session's quick tier is 107 green besides the new red one; typecheck clean.

ROOT CAUSES
- "A module is answering" is read as "the program will go on by itself", which a pending promise never says. The session cannot know whether an open call will answer, so waiting on it without bound trades one wrong order (a timer set after an answer fired late) for a clock that never moves.
- The real gap is that only each run's earliest timer is known: the clock is moved to a far target in one go. Moving it timer by timer, re-reading the timers once the runner is quiet after each, gives the right order for timers set on the way without waiting on any call; an answer that arrives late then meets the clock where it is, as in a real run.

#228755:

P1c re-examined: pass, herd verdict p1c approve recorded. 976a5380bc bounds the wait for a module answer (answersWithin, once per call), so the deadline fires; my red test is green, src/playground quick tier 168 green, typecheck and lint clean. Notes, not blocking: sessionTest defaults answersWithin to 0, so the deadline test itself runs without the wait and the bounded wait is covered only by the "stays a moment … once" test with a scripted every; a module answering slower than the second still meets a clock that passed timers it would have set earlier (documented in arch as "answers late"). The removed debt line (no event tells where a moving clock is going) still holds for that second.

REVIEW (rose, r20), verbatim:

#228585:

REVIEW: phase p1c (recheck 4, bcd80ce413) — VERDICT: approve. The fix is at the owner (Pacing decides, RunKept derives anyAnswering, nothing stored), tested both ways, doc updated. Non-blocking, validate yourself: (1) A module whose promise never settles (no hold, no needsPerson) now keeps a hand-moved clock on its way forever, and no event says so: the target is not told, so a page shows a clock that silently did not move. Either tell the target (a field of the clock event) or accept and state it in the banner. (2) Calls.answering returns Set<string | undefined> where undefined = "no host implements it" — unreachable today since such a call is toAnswer at once, but it is a pun (one representation per meaning); filter it out or return the calls and let RunKept ask the implementer. (3) pace() now holds two definitions of "someone may still answer": plain play stops for any open call (anyOpen || needsPerson), a hand move only for anyAnswering. Deliberate per the banner; a named predicate pair beside each other in RunKept would make the difference visible in one place.

#228736:

REVIEW: phase p1c (recheck 6, 976a5380bc + 5fb691b637) — VERDICT: approve. The two cases (a module about to answer vs a call whose deadline is the timer ahead) cannot be told apart from outside, so a bounded real-time stay is an honest answer, it is a seam (0 in tests, so they stay deterministic), both cases are tested, banner and arch doc say what a slow module gets. #after unifying the one-shot wait with #lingered is good. Non-blocking, validate yourself: (1) Pacing now holds two "stay a moment before the clock moves" machines of different shapes: #jump ({due} | {callOff}) for lingers, and #stopWaiting + #waitedFor for answersWithin. Same idea, a stay that is waited once then due; one small unit (stayed(key, ms) -> boolean, called off together) would carry both and shrink pace(). Worth doing when either is next touched. (2) #stopWaiting is called off only by close(): when every awaited call is answered early the timer still fires, marks calls already done and paces once more. Harmless, but a call made inside that leftover window rides the old timer (closure `calls` excludes it), so its stay is the remainder plus a full one. Calling it off when #staysForAnswers finds nothing left keeps one wait per call. (3) The outcome now depends on wall-clock speed of a host module (>1s answers late, its timers fire at the present). Stated in the doc; a page gets no sign it happened. If that matters to a person debugging a slow service, it is the same missing fact as before: the clock event does not say it is on its way.

After the debts were paid, verbatim:

QA (legi) #228826:

P1c re-examined: pass, herd verdict p1c approve recorded. 9e6fcbb1a4 keeps the behaviour my findings asked for (deadline fires, bounded stay per call); src/playground quick tier 169 green, typecheck and lint clean. The docs commits need nothing of me.

REVIEW (rose) #228794, its note answered by a corrected comment, approved again (#228807):

REVIEW: phase p1c (recheck 7, 9e6fcbb1a4 + docs) — VERDICT: approve. Stays is the one unit for both waits, keyed by reason, called off when its reason is gone (tested), and the banner states why no event tells the target. Nothing blocking. One note to validate: Stays.clear() also forgets stays that are over, and pause() clears, so pause then play then a second move stays a whole second again for the same never-answering call ("once" holds only without a pause between). A second at most; fine to leave, but the banner line "each is stayed for once" is true per clear, not per run.

---

# Reopened: the small mechanisms, one each (plan.md § P1c, wave 1)

PHASE p1c — done

SHIPPED:
- `Pending` and `LastKept` (with `withLast` for a list shared as it stood), `src/foundation/structures/collections/`. `Pending`: the runner's link, calls into contexts, stand-ins' calls, the worker transport, and a fifth place the plan did not list, the web editor's language client. `LastKept`: the event log's lines, the stacks kept by step, the ended futures; the page's logs and stand-in states by `withLast`.
- A page holds as many log lines as the session (`passingKept`), so one that stayed and one that came back show the same.
- The killed runner is guarded in its handle alone; the link's and the session's own guards are gone. `Runner {link, loaded}` is gone: a run holds its `RunnerLink`, which settles `loaded` as it is killed.
- One `#letGo` ends a run wherever it ends: runner killed, calls into contexts answered, a step under way ended as left.
- A command to a server never reached is refused; one waiting as a transport closes too.
- `Hello.protocol` (`protocolVersion`, 1). A page reached by a server of another version reads nothing of it, loads itself again once for each version, and refuses commands with why.

WHAT A PERSON SEES CHANGE:
- A start pressed while its runner loads goes on in a build made meanwhile, or is refused with why; never lost.
- `main` pressed twice as it loads runs once more, clean, where both ran in one run.
- A stand-in that starts `main` as it connects no longer restarts the run for ever once a person presses `main`.

DEVIATED, yours to overrule:
- **Only a person begins a live run anew.** A stand-in's start of `main` in a live run is refused and told in its log. QA left the rule open; I chose it (`startKind`, `docs/arch/playground.md`).
- Outside my files. The three you accepted: `session/record/statement-record.ts` and `protocol/record/future-causes.ts`; `playground/main.tsx`; `session/run-state.ts`. **Not asked before:** `playground/web/editor/language/language-client.ts` (the fifth pending map, by "no second copy is found"), `session/builds.ts` (`startKind`), a comment in `session/pacing/index.ts`, and `hello` literals in `playground/kit/scripted.test-kit.ts` and two tests of `src/cli/commands/dev`.

PLAN IMPACT:
- New `protocol/agreed.ts` holds `protocolVersion`, `passingKept`, `standInStatesKept`, since `page-events.ts` was at the export cap. design-session.md has P5f move `standInStatesKept` beside the log; there the page would import the session for a number.
- `protocolVersion` goes up by one at each change of the wire an older page would misread: P5f's types are the first.
- `HttpSeams.reload` is optional. `EventLog`'s listeners get `protocol` in the hello; `Pending` and `protocolVersion` are exported by `/playground`.
- P4b: `window.shift()` in `stream-steps.ts` is still a ring of its own (your Q3-c).

DEFERRED: none.

DEBT FILED:
- P5b: a page of another version that loading again did not cure says only "Lost the connection"; `lost` should carry why, for `lostStrip` to word.
- P2c: `playground/page.nightly.test.ts` "lays its panels out by the width of its own box" fails since P5h (checked on 7363ce5beb, before my commits). Its sibling in `dev.slow.nightly.test.ts` was mended by P2b.

CHECKS, on the merged code (P4a, P2b in): build, every typecheck, lint, cohesion, citations, knip; 1010 quick tests of `src/playground`, `src/foundation`, `playground`, `src/cli/commands/dev` and the website's playground; 38 slow and slow nightly ones of `src/playground`, `playground`, `src/cli/commands/dev`. After it, one import line (typecheck, lint) and QA's test. Since the merge the `*.nightly.test.ts` browser tests that are not slow were not run; before it they passed but for the one filed.

RISK: the page loading itself again (`main.tsx`, `sessionStorage`, `location.reload`) has no test; only the transport's call of it does. The web editor's language client has none of its own either, beyond the browser tests before the merge.

QA (legi, r21), verbatim:

#234574:

P1c re-examined: pass (herd verdict p1c approve recorded). One older defect filed in debts.md for you to place: a stand-in that starts main in its connect restarts the run for ever.

VERDICT: pass

VIOLATIONS
none in the five commits.

CHECKED against plan.md § P1c "Done when"
- One home each: Pending, LastKept/withLast, runnerAt's kill guard. A search of src/playground and playground/ found no second map of waiting answers and no second kill flag; `window.shift()` in protocol/record/stream-steps.ts is still a ring of its own.
- A start asked while the runner loads: goes on in the newest build, is refused where the function is gone, or the run is stopped or closed. I also pressed main three times with a tryAgain between, and main and another start together in both orders: every one was answered, none lost.
- A command to a server never reached is refused; another version's server is not read and says why.
- What is asked of a lost side is settled: runner, context calls, worker transport, HTTP transport.
- 92382376d8: a step under way is left only after the run's end was come to; its test covers it.
Ran: quick tests of src/playground, src/foundation/structures, src/cli/commands/dev and playground/ (128 files, 912 green), lint of src and playground, both typechecks.

FILED (docs/work/playground/debts.md, § P1c), not blocking
- connect: (base) => base.app.start('/pkg/main.main()'), and the person presses main, while it loads or while it lives: clean start -> connect -> starts main -> clean start, over a thousand runs in 3 s, the person answered `done`. Not from these commits: with the new re-decision condition taken out it loops the same way.

E2E TESTS ADDED
none: the phase's own tests cover its behaviour. No test for the loop, since what should happen is yours to rule.

UNCOVERED
- Not run: slow and nightly tests, so dev.slow.nightly.test.ts as edited here is unproven by me, and two nightly tests are recorded in debts.md as failing since P5h.
- The page loading itself again once for another version (playground/main.tsx, sessionStorage and location.reload) has no test; only the transport's call of `reload` does.
- Pressing main while another start is still loading drops that other one, though it was answered `done` (main begins clean). It follows §2.2 as written.

ROOT CAUSES (of the filed one)
- "Starting main while a run lives begins clean" was written for a person's press, and #start applies it to whoever asks. A stand-in is part of what a clean start makes anew, so its asking for one feeds itself.

#234796:

P1c re-examined: pass, herd verdict p1c approve recorded. 66051c14f2 ends the restart loop I filed: a stand-in starting main in a live run is refused and told in its log, and the person keeps one run. Its test covers main pressed while the run lives; I added the other half, pressed while the runner loads (app-requests.test.ts, latest commit, 5 of 5 runs green). The merge kept P1c units (Pending, LastKept) in the three files it resolved. Ran: quick tests of src/playground, src/foundation/structures, src/cli/commands/dev and playground/ (130 files, 919 green before my added test), lint of src and playground, both typechecks. Not judged by me: the P4a and P2b commits that came with the merge, beyond those tests passing over them. Not run: slow and nightly tests.

REVIEW (rose, r20), verbatim:

#234161:

REVIEW: phase p1c (recheck 1b627ddb74, 0deb6bcf23, 3d8254d795)
VERDICT: changes required (three small fixes; the structure is good)

A second witness, not an instruction: validate each point and decide. `Pending` and `LastKept` each replace real copies, the killed-runner rule has one home in runner-handle.ts, and `Runner` folding into `RunnerLink` removed a type. I ran two throwaway probes (deleted), not the suites.

QUALITY — must fix
1. Cohesion / no double standards — how many a page and the log both keep has two homes: `standInStatesKept` in `protocol/page-events.ts`, `passingKept` in `session/event-log.ts`, which `page/held/projection.ts` now imports from the session. Same kind of fact, shared by the same two sides. Put `passingKept` beside `standInStatesKept`.
   cost if unfixed: the page side imports the session's log for one number, against the open debt that wants the page's bundle without the session.

CORRECTNESS — must fix
1. CONFIRMED: `main` started twice while its runner loads runs twice in ONE run. Both presses wait on `loaded`; the second finds the same runner and goes to `#begin`, though the run is live by then. Probe: both answered `{ start: 'main' }`, one `main` entry, two open calls of `ask`. The banner says starting `main` while a run lives begins clean. The code before had it too (I missed it), but it is the path this commit rewrites. Direction: the live-and-main decision is taken before the wait and is stale after it; take it again after, going round through `#start` as the replaced-runner case now does.
2. CONFIRMED: `Session.close()` never calls `#contextCalls.lose()`, so a call into a context still open as the session closes waits for ever (probe: unanswered 500 ms after close; `#clean` and `#ended` both lose them). That is the thing this commit says cannot happen. One line; or have the runner's kill own it, so the three places cannot differ again.

NOT BLOCKING
1. A version mismatch that a reload does not cure (a cached page; `reload` runs once per version) leaves the frame saying "Lost the connection… Trying again" with "Try now", while the transport is closed for good and `retry` does nothing. The true words exist (`otherVersion`) but only as a command's refusal, and the frame is inert while lost, so nobody can see them. `lost` could carry why.
2. `lastSession` uses `Pending` with made-up ids and an empty ask for one value awaited once: `Promise.withResolvers` for the first known, then `known`, is shorter and says it.
3. `page-events.ts` banner ends "Types alone"; it holds two constants now (three with must-fix 1).

ARCHITECTURE DOC
Accurate, but for "settles all that was asked of it" until correctness 2 is fixed.

ROOT CAUSE
What ends a run is done by hand in three places (`close`, `#clean`, `#ended`), each its own subset of kill, lose the calls, stop the pace. One "let go of this run" they all use would make a fourth omission impossible.

#234418:

REVIEW: phase p1c (recheck 56506c47da)
VERDICT: changes required (one regression from the fix; everything else is resolved)

A second witness, not an instruction: validate it yourself and decide.

RESOLVED: main pressed twice (decided again after the wait, tested); a call open at close is answered (tested); the shared numbers in protocol/agreed.ts; the other-version server asked again, its words filed in debts.md; lastSession on a plain promise; ToldToSession dropping the two dead cases. The quick tests of src/playground/session and src/playground/page pass (213).

CORRECTNESS — must fix
1. CONFIRMED regression: `#ended` now runs `#letGo()` first, whose `pacing.close()` ends the step under way as 'left', and only then `pacing.cameTo()`. `cameTo` then finds no step, takes its other branch and stands at the breakpoint, though it is past where the step stands: the case its own comment names ("the breakpoint may be past it"). Before, `cameTo` came first and `close` last.
   Probe: main is `await time.delay(1h)` (3), `const one = 1` (4), `const two = 2` (5), `one + two` (6); breakpoint on 5, paused, step over from 3.
     as committed:            step stands at 4, but `hit` is told at 5
     cameTo before the close: step stands at 4, no `hit`
   So a page is told of a breakpoint the person has not come to, each time a step lets the run finish past one. No test catches it.
   Direction: keep the one `#letGo`, but call it last in `#ended`. It reads the runner from `this.#run`, which is `ended` by then, so hand it the run: `const run = this.#run; this.#run = { life: 'ended', end }; kept.ended(); cameTo(); this.#letGo(run)`. Add the probe above as a test in stepping-on or breakpoints.

ROOT CAUSE
Mine in part: I asked for one "let go of this run" and did not say that `pacing.close()` also answers a step, so where it is called is behaviour, not clean-up. Its doc comment says only "nothing more is paced"; it should say it ends the step under way as left.

#234460:

REVIEW: phase p1c (recheck 92382376d8) — VERDICT: approve. The step now comes to where the run ended before it is let go of, the test covers the probe case, and close() says it ends a step. Session quick tests pass. Nothing further.

#234768:

REVIEW: phase p1c (recheck 66051c14f2 + merge 5d1167227a) — VERDICT: approve. The rule sits in startKind, the one place a start is decided, and is re-decided after the wait, so a person always wins the race with a connect that starts main; tested, doc updated, debt removed. In the merge I read only what git shows as resolved by hand (debts.md, entry.ts, future-causes.ts, statement-record.ts): imports of both sides, nothing lost. The commits merged from p4a and p2b I did not re-review: they carry their own verdicts. src/playground quick tests pass on the merged tree (276). Nit, from the merge: future-causes.ts imports runtime/observer/record.ts twice (Shown, withParts); one import would do.

---

# Reopened: a test spelled the runtime's import by hand

PHASE p1c — done

SHIPPED: `src/playground/session/app-requests.test.ts` takes `runtimeImport` from the main-programs kit where one test wrote the import out, which `test/run-path.test.ts` refuses. Missed since my checks ran the tests of the folders I touched and not `test/`, which holds the rules over every source.
CHECKS: `test/run-path.test.ts` and `app-requests.test.ts`, 34 passed; Biome on the file.
DEVIATED, PLAN IMPACT, DEFERRED, DEBT FILED, RISK: none.
QA (legi) #235318, verbatim: P1c re-examined: pass, herd verdict p1c approve recorded. 64b1d2615d only takes runtimeImport from the kit, the test is otherwise the same; test/run-path.test.ts and all of src/playground/session pass (208), lint of that folder and the root typecheck clean. I missed this one too: my earlier runs left out test/, where the rules over every source are.
REVIEW (rose) #235292, verbatim: rose (r20) recorded approve on p1c.

---

# Reopened: the merge review's fixes, session core

PHASE p1c — done. Commits bb60d47591 (structure), 1a763ebe00 (the two bugs).

VALIDATED: every point given holds; none refused.

SHIPPED:
- **Correctness 5.** A call whose answer was held as its run ended stood `held` for good, and `next` went on offering it. It is `unanswered` now, its `endedWhere` told, and as a run ends `next` offers nothing, a timer neither (`Pacing.over`). What it was answered with stays on the call: it was given and never passed.
- **Correctness 6.** `pacing.begins` runs as the run begins (`#begin`), after every refusal, so a refused start moves no clock.
- **Quality 3.** `ranOfStanding` (`protocol/ran-by.ts`), of a start, a context or a job told of itself. Users: the session, the event log, the projection, run-there, timers-due, and by your word the page's `view/ran.ts`, `line-marks.ts`, `lanes.ts`, `rows-shown.ts` and `rows.ts` (`ranOfJob` is gone). `StartedBy` moved to `page-events.ts`, whose context event carries it, as `ran-by.ts` was at the export cap.
- **Quality 4.** `isPersons(call, standIns)` (`history/person-awaited.ts`), read by `personAwaited` and by the session's `answering`. `personAwaited` takes `standIns` in place of `asking`, so the page's `stepping.ts` no longer derives the asking hosts.
- **Quality 6.** `Session.made` is private; `building` is the one way in. `sessionTest` gives its builds so too, a command waiting for the one being made, and has `builds` for the next.
- **Quality 2.** `Calls.of`, `StepWindow.newest` and `StartRefusal.until` deleted.
- **Debts paid, their lines deleted:** `startKind` in `session/run/start-kind.ts`; one `Steps`, both ends among it.

TESTS: the two bugs red first, green after (`session/starting.test.ts`).
CHECKS: quick tests of `src/playground`, `playground` and `test/run-path.test.ts` (1115), both typechecks, lint, knip, cohesion, citations on the final code; the website's playground and `ista dev`'s quick tests (with these, 1163) before the last move of one function between two files. No slow, nightly or examiner, as you said, so herd still wants a recheck or your `herd skip p1c`.

DEVIATED: page files edited, as you accepted.
PLAN IMPACT: none on the wire. `isPersons` is not exported by `/playground`: nothing outside the package asks it yet.
DEBT FILED: none.
RISK: none left of what follows.

After that report, by the lead's word, all with their tests red first:
- **A closed session takes no command** (`Session.send`): a start could make a runner nothing ended, `ista dev` closing its session before its server.
- **The task branch merged in** (p13, p1b): `timersOf` keeps p13's `TimersPass` and reads who a timer is of by `ranOfStanding`.
- **Found in that merge:** p1b tells an isolated instance's termination as a commit after its panic's, and the session told the context failed twice. It fails once.
- `endedByFailure` (`session/run-state.ts`) holds the whole rule of a live run's failure, the crash let through among it; `startKind` reads the builds itself.

CHECKS on the merged code: build, every typecheck, lint, knip, cohesion, citations; 1177 quick tests of `src/playground`, `playground`, the website's playground, `ista dev` and `test/run-path.test.ts`.
