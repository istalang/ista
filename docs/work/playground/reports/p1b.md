---
status: done
---
PHASE p1b — done

SHIPPED:
- **A paced run** (`PacedRun`, `src/runtime/host/entries/paced-run.ts`; opened by `paceLive`,
  `src/runtime/program.ts`): every start of a run in one world (`start`), a host's answers and
  timers admitted one at a time by the host (`call`, `serve`, `timers()`, `fire(timer)`, `drive`,
  `leaveUnsettled`). A context's due timers are read and fired by instant, a context alone or a
  run's of one instant together. A plain start (`started`) is a paced run of one start.
  `Driving.admit` is the driving loop's one seam (`host/driving/world-driving.ts`).
- **The authored mark**: `authored: true` on a Definition code entry written from a body of the
  root package, in every build; read by `isAuthored` (`runtime/run/compiled/code-owners.ts`).
- **Sites**: `Site { function, module, line, column }` (one-based; `undefined` where the build
  keeps no lines, a release) on `HostCall.site()`, `LogRecord.site`, `Delegation.site`,
  `Wait.site`: the nearest frame of the author's own code, through any library between. Read only
  where the host asks (`HostBinding.sited`); `site()` and `job()` are valid while the extern runs.
- **The job link**: `JobLink { instance, job }` on `HostCall.job()`, `HostReports.delegated`
  (told at the job's commit) and a context's wait of kind `job`.
- **Events** (`HostReports`, `host/binding.ts`): `committed(Commit { instance, parent, own, state,
  waits })` for every commit, `own` false for the job loop's bookkeeping; `waiting` for a live
  run's waits each time they change; `delegated`. A context's panic is a commit whose state is
  `panicked`. `Wait = { site, waypoint } & timer{until} | instance{instance} | call{extern} |
  job{job} | other`, `extern` the extern's key in every build.
- **Constants**: a constant holding `Json` is exportable (a union with a codec of its own is a
  leaf); `ista build --public-consts` (`describe.constants { named, everyPublic }`) writes every
  exportable public constant, one that can't be exported left out with no error and never used.
- Docs: spec §17.3, `docs/arch/{runtime,boundary,definition,architecture}.md`, `docs/reuse/`
  (runtime-and-persistence, testing), `website/.../tools/cli.md`.

DEVIATED: none.

PLAN IMPACT:
- `contracts.md` §5 was amended by the lead to the shapes above. Still open there (QA): it says
  `call { extern }` without saying `extern` is the key, the same string `called.key` and
  `HostExterns` carry.
- `Wait` has no `since`: a consumer stamps it when it hears the wait.
- A waiting commit's `state` is `{ kind: 'waiting' }` alone; timers and watched instances are in
  `waits` only.
- `own` counts library code too, not only authored code: a call into the instance no job loop
  made, or code of the program's packages resumed. A segment in which only std code steps is
  bookkeeping.
- Live `await runtime.once(…)` is told as two waits at one line, `other` (the runtime opening)
  then `instance`: intended; a host that wants one row joins them by site.
- The authored mark changes every program's hash and adds about 1.6 KB to the release runtime
  (`src/live/release-size.slow.test.ts` limit raised, with its reason).
- The snapshot format gains an optional `awaitsJob` on an execution, kept so a job wait outlives
  a segment.
- `--public-consts` also exports libraries' and the manifest's public constants
  (`/pkg/package.package`, `/pkg/package-lock.lock`) and keeps each function one holds as a start:
  P4a filters by type.
- `pacedTest` (`src/runtime/host/entries/paced-run.test-kit.ts`) is the kit for P1c's tests.
- This worktree needed `npm install` after `herd phase update` (the merged phases added `pathe`).

DEFERRED: none.

DEBT FILED: three lines in `debts.md`, all paid in the phase (the `--public-consts` probe, a
commit telling timers twice, `isProgramCode`'s home and the resumed-std set). The `package.json`
formatting debt I found was the one P1a/P1d filed, already ticked.

QA (lobo, r18): first verdict, then the recheck.

> P1b QA: VERDICT fail (one violation, small). `herd verdict p1b changes` recorded. Tests added in 0d265e9b3e.
>
> VIOLATIONS
> 1. contracts.md §5, `Wait` kind `call { extern }` — one field, one meaning; it holds the extern's declared name in a debug build and its key in a release build, so a host cannot tie the wait to the call it heard (`called { key }`, `HostExterns` keys), and in a debug build two overloads of one extern read alike (inferred from the name's form, not run).
>    repro:    git apply /private/tmp/claude-501/s/146793153917/scratchpad/extern-repro.patch && npx vitest run src/runtime/host/boundary/sites-through-libraries.test.ts -t release
>    observed: debug `extern: "/lib/kit/api.send"`, release `extern: "/lib/kit/api.send(String)"`
>    expected: the same value in both builds (the key, if the contract means what `called.key` carries; the contract does not say which: AMBIGUITY, the lead's to rule)
>    where:    host-natives.ts passes `context.name` to `futures.filling`, the name messages print (traces `nameOf(index, fallback)`), not an identity.
>
> Every "done when" of P1b holds: order of two held answers and a timer; two starts, one world; line and function of a host call, a library's log, a delegated call (job link); one event per commit with its wait, per wait of main, a context's panic as a commit; the ORM shop's interface with `schema`, none named.
>
> TESTS ADDED (behaviour tests, quick tier)
> - src/runtime/host/entries/paced-timers.test.ts: a context's timer fired alone while another's of the same instant waits; one run's timers of one instant together, its later one waiting; nothing fired before its instant. (`fire` on a context and "by instant" had no test.)
> - src/runtime/host/boundary/sites-through-libraries.test.ts: the author's line for an extern a library calls and for a wait parked inside a library (live and context); the `call` wait kind; a release build: every site none, same calls, waits and own commits (the authored mark in every build).
> - src/cli/program-interface-public-constants.test.ts: `--public-consts` keeps a function a written constant holds as a start, and none of a constant left out.
> - paced-run.test-kit.ts: `pacedTest(…, release)`.
>
> UNCOVERED
> - "One event per commit" against the store's own count of commits: a paced run's store is private (`paceLive` makes it), so events are checked against expected sequences only.
> - `--public-consts` alone without `--interface`: only `--const` without it is asserted (same branch, same message).
> - A context's parent other than a live run (a spawning instance, a job's first call): not exercised.
>
> ROOT CAUSES
> - `NativeContext.name` is a display name (debug name, key as fallback) used as an identity in a contract value. An identity for a host should come from the key, the display name only from debug info; the same punning would recur wherever `context.name` leaves the runtime.

> P1b recheck: VERDICT pass, `herd verdict p1b approve` recorded. 698748c5ce fixes the finding: a call wait names its extern by key in debug and release, pinned in sites-through-libraries.test.ts; typecheck and src/runtime/host + src/cli/hosts tests pass. One leftover for the lead: contracts.md §5 still says `call { extern }` without saying it is the key.

REVIEW (muve, r15): four verdicts, in order.

> REVIEW: phase p1b
> VERDICT: changes required
> A second witness, not an instruction: validate each point yourself and decide.
>
> QUALITY — must fix
> 1. Contracts carry semantics, not layout / no punning — `Site` is pre-formatted text: `location: 'module:line:column'`, with `function: ''` and "module alone" as sentinels for a release build (runtime/instance-state.ts, traces.ts `siteOf`). The playground must open a file at a line, so P1c will parse the string back.
>    Fix direction: `{ module, line, column } | undefined` parts, `function?: string`; the trace text stays traces' own.
>    cost if unfixed: every consumer (P1c, P2a, P4b) parses a label; fixed later it is a protocol change across four phases.
> 2. One representation per meaning — a context's wait on a delegated call is `kind: 'other'` + `waypoint === 'job'` (reports.test.ts line 78), with no job number. Ista code reaches the host only through `delegate`, so `kind: 'call'` never appears for a context, and design §2.5 ("a wait on a call belongs to the panel of the module implementing it") cannot be derived: nothing joins the wait to `Delegation`/`HostCall.job` but the site text.
>    Fix direction: a `job` wait variant carrying its number (the same `JobLink` key), instead of a string compare on a waypoint.
>    cost if unfixed: P1c invents the join; the commonest wait in a playground shows as "anything else".
> 3. DRY — "is this entry the author's" is written three times at run time (`entry?.kind === 'code' && entry.authored === true`: traces.ts:211, executions.ts:103, waits.ts:59) and decided twice at lowering (entry-marks.ts by package, then code-entry.ts strips it where `built`), though entry-marks' banner says "the one place that is decided". One `isAuthored(tables, index)` beside `frameOf` in run-tables.ts; `built` passed to `entryMarks` or the banner corrected. P4a is about to read this predicate.
> 4. Contain complexity — a start's body yields "what its root call gave" whether or not it is a future, so each driver repeats the same three-way step (`done` / `Future` / give the value back): paced-run.ts `start` and live-start.ts `startedNow`. Let the body yield only a future (`given instanceof Future ? yield given : given`); both drivers shrink, and `startedNow` can be `PacedRun.start` + `drain`.
> 5. Cohesion — tsm.json raises instance-state.ts's export limit to 16 rather than moving: `Site`, `Wait`, `WaitCause`, `Commit`, `JobLink`, `Delegation` are what a host hears, not an instance's state. A sibling module (what `HostReports` tells) keeps both under the limit and the name true.
> 6. Tests are code — paced-run.test.ts, sites.test.ts and reports.test.ts each rebuild the same `paceLive(keyedTablesOf(program), { natives, clock, seed, externs… }, { code: compiledInProcess(…) }, told)`. One `paced-run.test-kit.ts` helper; P1c's tests will want it too.
> 7. Docs in the phase that adds the thing — spec §17.3 documents `--const` at length and says nothing of `--public-consts` (only website cli.md does). contracts.md §5 still names `fireOf()`; the API a consumer calls is `PacedRun.fire`/`timers()`, and `Wait` has no `since` though §2/§3 list it: ask the lead to amend, P1c stubs against that text now.
>
> QUALITY — filed as debt
> 1. `--public-consts` marks a constant used before deciding it can't be exported (probes do not mutate) -> debts.md
> 2. `Commit.state` and `Commit.waits` state timers/watches twice (single source of truth) -> debts.md
> (debts.md is edited in the worktree, uncommitted: commit it with the fixes.)
>
> CORRECTNESS
> 1. Question, not a defect: `ranAuthored` is noted where an execution resumes and where a closure is started (executions.ts:219, run.ts:402), not at a call. A segment whose only author code is a plain function called from a library's or the std's frame would commit as `own: false`. Is that case impossible, or untested?
> 2. Question: live code's one `await runtime.once(…)` is told as two waits, `other` then `instance`, at one line (reports.test.ts line 96): the runtime opening, then the call. Intended for a host to show?
>
> NITS
> - programs.ts's banner repeats three bullets of live-start.ts's word for word; keep them in one.
> - build.ts `describedBy` returns `'no interface'` in the same union as `undefined`; check the error first, then build the request.
> - program.ts `paceLive`: two idioms for a conditional spread in one line.
>
> ARCHITECTURE DOC
> Accurate for what was added (driving/, live-start.ts, paced-run.ts, HostReports, `authored`). Needs the updates of 1, 2 and 5 once made.
>
> ROOT CAUSES
> - Site, waits and the job link were shaped from what the runtime already had (a trace's text, a waypoint's name, an `other` bucket) rather than from what the consumer does with them (open a line, tie a wait to a call). The contract text ("line", "kind") was loose enough to pass either; tighten contracts.md §2/§5 with the shapes.
> - The authored mark was added reader by reader, each re-deriving it from the entry, instead of as one predicate with one home, the same way the report types were added to the nearest existing file.
>
> What is good and should stay: `started` reduced to a paced run of one start, admission as the loop's one seam, `committedState` moved rather than copied, rejected alternatives written beside the choices.

> REVIEW: phase p1b (recheck of a1e6f0b071, ce56e50de1). VERDICT: approve with debt. Second witness only: validate and decide yourself.
> All seven must-fix items are resolved: Site is parts with no sentinels; a job wait is its own variant with the number; isAuthored has one home; the body yields only a future; the report types moved to their owners; pacedTest kit; spec 17.3 has --public-consts. The used-before-probe debt is paid. The 4 phase test files pass (19 tests).
> New debt filed in debts.md (uncommitted, please commit): isProgramCode lives in executions.ts rather than code-owners.ts, and ranOwn keeps a resumed-std set for one rare case with no test naming it.
> For the lead, not this phase: contracts.md still says fireOf() and "since" on waits, and should now state Site parts, the job wait, and that own counts library code too (not only authored).
> Note: Execution.awaitsJob is now in the snapshot format, a persisted field kept for reporting; fine while unreleased, worth knowing.

> REVIEW: phase p1b (recheck through 777445135f). VERDICT: approve. Second witness only: validate and decide yourself.
> All three debts I filed are paid: Commit.state no longer repeats what waits tell (6c6633a423); isProgramCode sits beside isAuthored in code-owners.ts and the resumed-std set is gone, ranOwn is one counter; contracts.md section 5 now states the shapes as built (35696f49f0). The phase tests pass (5 files, 20 tests). Nothing new to flag in P1b code.
> One process note, no action needed: the isProgramCode move and the ranOwn simplification were made inside the merge commit 777445135f, not a commit of their own, so that change is invisible in a normal log and a bisect cannot isolate it. I reviewed only P1b-owned content of the merge; the merged-in P1a/P1d/P1e work is their reviews.

> REVIEW: phase p1b (recheck of 698748c5ce, 0d265e9b3e). VERDICT: approve. Second witness only: validate and decide yourself.
> 698748c5ce is the right fix at the right level: a call wait now names its extern by key, the identity a host binds by, rather than by the trace name a release build drops; one line at the writer, no consumer guard. 0d265e9b3e adds tests on the shared pacedTest kit, no duplicated setup. 11 files, 61 tests pass.
> One nit, no action needed: pacedTest(program, binding, release) takes a behaviour-selecting positional boolean; an options field would read better at the call.

RISK:
- The reviewer's process note stands: moving `isProgramCode` and simplifying `ranOwn` landed inside
  the merge commit `777445135f`, so a bisect cannot isolate them.
- QA's uncovered list: commit events against the store's own commit count, `--public-consts`
  without `--interface`, a context whose parent is another instance.
- Reviewer's last nit, not applied (it would have staled both approvals): `pacedTest(program,
  binding, release)` takes a positional boolean.
- Not rerun after the last two commits (a one-line fix and tests): the whole quick tier, last
  green at the merge (14,723 passed). `src/runtime/host` passes (239).

---

REOPENED — merge review fixes, runtime and runner (`research/merge-review-1.md`) — done

Every point assigned was validated first and held; none was reported back unfixed.

SHIPPED:
- **Correctness 3** (`playground/runner/watched-externs.ts`): `outcomeOf` is the one
  encode-or-crash: a value no JSON holds is its call's crash whether a promise gave it, a resolver
  was given it, or a synchronous call returned it. Red first: the promise path left the run live
  with an unhandled rejection in the runner; the other two already crashed, by other routes.
  Tests: `session/run/calls.test.ts`, "a module's answer no JSON holds".
- **Correctness 4** (`playground/runner/thread-runner.ts`): the thread's `exit` is told as the
  runner's failure beside `error`; a killed runner's exit is dropped where every late word is
  (`runner-handle.ts`). Red first (run live forever). Test: `thread-runner.slow.test.ts`, "is a
  failed run when a host module ends its thread, and starts again clean".
- **Correctness 8** (`runtime/host/boundary/log-lines.ts`): the line names its five fields
  (`instance`, `time`, `level`, `message`, `fields`) instead of spreading the record, so `job`,
  `site` and `recorded` stay an observer's. `site` and `recorded` leaked the same way wherever a
  run was observed or recorded. Test: `log-lines.test.ts` (new).
- **Correctness 9** (`runtime/host/instances/commits.ts`): `commitTerminated` tells the observer
  through the same `tell` a segment's commit does. An isolated instance that panics is now two
  commits, `panicked` then `terminated`. Test: `host/reports.test.ts`, "is an isolated instance
  terminated, as the commit after the one its panic failed".
- **Correctness 15**: snapshot format 14 -> 15, interface format 1 -> 2. No migration.
- **Architecture doc**: `architecture.md` (LSP sync is Incremental, applied by
  `document-changes.ts`), `definition.md` (v35), `runtime.md` (`Recordings` in
  `host/entries/recordings.ts`).
- **Debt paid, ticked**: the plural through `foundation/text/counted.ts` in `cli/report.ts`,
  `packages/vendoring/sync.ts`, `packages/verify.ts` and the checker's diagnostics (`index.ts`,
  `patterns.ts`); `stdExtension` removed, `std-paths.ts` and `editor/lsp/locations.ts` on
  `sourceExtension` / `withoutSourceExtension`.

PLAN IMPACT:
- P1c (session): `terminated` now arrives as a commit after the `panicked` one of the same
  instance; `standing-told.ts` already maps both to failed. No session test asserts an isolated
  child's standing yet.
- An interface file or snapshot written before this commit is refused by its version.

FLOOR: typecheck, biome, knip, cohesion, citations clean. Quick tests of `src/runtime`,
`src/playground`, `src/definition`, `src/cli`, `src/compiler/checker`, `src/editor/lsp`,
`src/foundation`, `src/hosting`, `src/live`, `test/conformance`, `test/golden`: 440 files, 8,545
passed. Slow, two files only: `thread-runner.slow.test.ts` (5 passed), `editor/lsp/locations.test.ts`
(18 passed).

RISK:
- Not run: the rest of the slow tier and nightly. An interface file committed in an example or
  read by a slow test at version 1 would now be refused; none is committed in the repository
  (searched for `ista-interface`).
- The worktree's install needed `npm install` after `own-install` again (main lacks `pathe`).
