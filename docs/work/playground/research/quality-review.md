---
description: a code-quality review of the whole playground branch against main — encapsulation and cohesion first, then production-build cost (measured), the file seam, how past states are kept, the page↔runner interface and DRY; read before paying a debt of the branch or changing the runtime's host reports, the recorder or the protocol
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, review, encapsulation, cohesion, dry, performance]
---

# Quality review of the playground branch

```
REVIEW: merge (quality only; no bugs, no spec)
VERDICT: changes required — two small must-fix (E1, E2), the rest debt
```

A second witness, not an instruction: check each finding against the code and decide yourself.

- **Reviewed:** `git diff 0960a86ece...52a700a18b`, 835 files, +74,070 −2,133. The branch has since moved (P5b merged, tip `e93359226d`); the findings marked † were re-checked there and still stand, the rest were not.
- **Not reviewed:** P5b's and P5h's own work, tests (read as evidence only), `docs/work`.
- **How:** I read the compiler, definition, codegen and runtime diffs, `src/project`, the protocol and the record's ring myself. Three sub-agents swept for duplication and one measured builds; I spot-checked their strongest claims. Each claim below says **measured**, **read** (by me) or **scout** (a sub-agent's reading, not re-read).
- **Known** means the finding is already in `debts.md`. Everything else is new and is **not filed**: the brief was to commit this file alone, so the lead files what he accepts.
- Line counts are rough estimates.

## Encapsulation and cohesion (the human's first concern)

**Short answer: the playground itself is cohesive and well walled. The scatter is where it meets the runtime: the runtime has no encapsulated "what an observer hears" surface, so the playground reads its internals, and the runtime pays observer bookkeeping when nobody observes.**

### What is well encapsulated (measured by import edges, non-test files)

| Fact | Evidence |
|---|---|
| `src/playground` is a star around `protocol/` | session→protocol 59 imports, runner→protocol 18, page→protocol 15; session↔runner 0; page→session 2 |
| The toolchain does not know the playground | only `src/cli` imports it (5 files) |
| The React workspace uses package exports alone | no non-test import by path into `src/` (scout); `tsm cohesion` reports no violation over 139 files (scout) |
| `Session` is a router | 428 lines over parts that each own their state and tell their own events (builds, calls, starts and contexts, pacing, record, event log) |
| Recording in compiler → definition → codegen has one home per layer | `lowering/functions/recorded.ts` decides once (`context.recorded`); `definition/instructions/recording.ts`; `codegen/instructions/recording.ts` (210 lines), gated by `records === undefined` |
| A plain build's code is not touched | measured, Q1 |

### Where complexity is scattered

**E1. The runtime's observer contract has no home; the wire format is runtime internals. — must fix**
- **Where:** `src/playground/protocol/runner-told.ts`, `page-events.ts`, `time-told.ts`, `protocol/record/stream-steps.ts`; `dependency-layers.mjs` (`playground: [… 'runtime' …]`).
- **What (measured):** 55 imports from `src/playground` into the runtime: 17 into `runtime/run/compiled`, 7 into `run/executions`, 3 into `natives`, 1 into `run/instances`. The types a host hears (`Wait`, `WaitCause`, `CallRan`, `Delegation`, `JobLink`, `RecordEvent`, `Shown`, `TraceLine`, `Site`) are declared beside the machinery that produces them. `HostBinding`/`HostReports` (`runtime/host/binding.ts`) is the real, opt-in seam, but it only points at those files.
- **Why it matters:** the page↔session protocol is typed by `runtime/run/compiled/traces/trace-lines.ts` and `runtime/instance-state.ts`, so a refactor of the run's internals changes what a page reads. The layer rule lists the whole `runtime`, so nothing stops the next deep import. `AGENTS.md`: "use a feature folder only through its entry module".
- **Smallest change:** move those type declarations into one folder of types alone that `binding.ts` reads (for example `runtime/host/reports/`), and narrow the playground's layer to it plus the runtime's entries. No barrel: the types move, importers follow. About 0 net lines, ~40 import lines changed.
- **Principle:** `clean-dev:stable-dependencies`, `clean-dev:deep-modules`.

**E2. The runtime does observer bookkeeping when nobody observes. — must fix (the two measured lines), should fix (the rest)**
- **Where and what:**

| Line | Runs | Status |
|---|---|---|
| `run/executions/executions.ts:247` `#ownSteps += isProgramCode(…)`: two table lookups and a path-prefix test | every async resumption | **measured**: 104 M of the 175 M instructions added per 50k awaits |
| `host/entries/paced-run.ts:133` `() => settled().length > 0`, was a boolean read; now spreads a Set and filters it | every `done()` check | **measured**: 33 M |
| `run/externs.ts:155` `run.recorder.leave(…)` through `hook` (rest args, `try`) | every native call | **measured**: 47 M per 1M calls |
| `run/instances/invocations.ts:128,166` `#ran.push({…})` | every invocation begin and return | scout |
| `stdlib/runtime/runtime.ista` `_delegated`, `_jobBegan` | two extern calls per delegated job, in every build | **measured** in emitted code |
| `host/instances/snapshot` `awaitsJob` persisted | every snapshot with a pending job | scout |
| `checker/surface/flow/flow-ir.ts` `FlowBlock.starts`, `written` | built for every checked body, read only when recording | read |
| `run/run.ts:154` `new Recorder(…)` with a `WeakMap` and closures | every `Run` | read |

- **Why it matters:** each is small (totals in Q1), but they are the shape of the problem: a production path now carries the observer's work instead of an observer hooking in. `binding.ts` already states the right rule for `sited`: "no other host pays for it".
- **Smallest change:** count own steps only where `reports.committed` listens, or keep a per-function boolean table instead of `isProgramCode`; put `settled` back to the boolean; collect `#ran` behind the same listener. About −10 lines. `_delegated`/`_jobBegan` may be load-bearing (`_jobBegan` also sets a new context's `parent`): a question for the lead, not a defect.
- **Principle:** `clean-dev:contain-complexity`, `clean-dev:separation-of-concerns`.

**E3. "No record" has three idioms. — should fix**
- **Where (read):** `Run.recorder` always exists and no-ops with no stream; `run.ts:165` and `externs.ts:123` also turn it into `undefined` for `recorder?.`; inside `Recorder`, `#to === undefined` is checked per method. `externs.ts` uses two of the three in one function (lines 148 and 155).
- **Why:** a reader of any call site must find out which idiom guards it; the null object is what costs per call in E2.
- **Smallest change:** one idiom. Optional (`run.recorder?: Recorder`) removes the per-run object and the inner checks. About −25 lines.
- **Principle:** `clean-dev:no-double-standards`.

**E4. The recorder is called from nine runtime files outside its folder. — note**
- `executions.ts`, `externs.ts`, `capabilities.ts`, `run-primitives.ts`, `waits.ts`, `run.ts`, `commits.ts`, `durable-world.ts`, `paced-run.ts` (read). Most are inherent: an async call's resumption and an extern's call happen outside compiled code. Good enough once E3 leaves one idiom; no restructure asked.

**E5. The session converts runtime values, which the arch doc gives to the runner. — should fix**
- **Where (measured):** session→runtime 13 imports, two of them values: `traceLines` (`session/run/starts-and-contexts.ts`) and `siteAt` (`session/record/named.ts`).
- **Why:** `docs/arch/playground.md`: "the runner is the edge that converts from and to the runtime's values, times and names". The record is the stated exception; a failure's trace is not.
- **Smallest change:** the runner tells a failure's trace as `TraceLine[]`; with it `RunEnd.panicked.trace` (raw text, no reader found, scout) goes. About −15 lines.

**E6. `protocol/` says "types alone" and holds about 880 lines of logic. — should fix; known in part**
- The step ring is five files (`stream-steps.ts` 459, `future-causes.ts` 147, `step-window.ts` 99, `calls-held.ts` 93, `calls-lost.ts` 88). Known: "a stateful ring importing a runtime value". New: `page-events.ts` exports a runtime constant (`standInStatesKept`); `page-commands.ts` imports `StepWay` from `history/` while `history/` imports `protocol/` (a type cycle); `page/http-transport.ts` imports `refused` from `session/commands/`.
- **Smallest change:** the ring to its own folder (`src/playground/record/`), `StepWay` and the `Answered` constructors beside their types. Moves only.

**E7. One concept, two shapes, at the runtime's edge. — should fix (scout, spot-checked)**
- **Whose code:** `CodeOwner` has three values by a written rule, yet `Site.library?: true` stores a yes/no derivable from `Site.module` (`instance-state.ts:50`, `traces/sites.ts:17`, `build/program-builds.ts:120`).
- **Which run:** `RunNamed` is "the one shape wherever a host is told which run", yet `HostReports.waiting(instance: string, …)` and `LogRecord.instance: string` name it bare, so `runner/runner.ts` infers the kind from which callback fired.
- **Smallest change:** `whose` on `Site`; `by: RunNamed` on both. About −25 lines.
- **Principle:** `clean-dev:single-source-of-truth`, `clean-dev:no-double-standards`.

## 1. Cohesive or isolated? How much do production builds pay?

**Answer: the playground is isolated; a plain build's emitted code is unchanged; the Definition and the runtime are touched lightly and measurably (0 to +2% instructions, below wall-clock noise).** Cohesion is the section above.

**Measured** (two throwaway worktrees, base `0960a86ece` and tip `52a700a18b`, Node 26.9, load average 9–15):

| What | Result |
|---|---|
| Emitted code text, 12 programs × default and release | identical in 10; `hosted-app` `leave` and `showcase` differ in 4 std functions (`_runJob`, three `_decoded`), from the two new job externs |
| Built file size | +0.3% raw, +0.03–0.16% gzip: `written: true` per authored function (500 marks in `kitchen`: +7,560 B raw, +113 B gzip) |
| Tables version and program hash | 11 → 12; every program's hash changes |
| Runtime bundle `standalone.mjs` | 804,876 → 824,706 B (+2.5%), gzip +6,354 B |
| Wall time, 7 workloads × 2 modes | ratios 0.91–1.07, inside the noise (base against base varied up to 25%) |
| Instructions retired per start | plain loops and calls ±0.1%; native calls +0.3–0.5%; awaits +1.3%; durable commits +2.1% |
| Recording build with no listener, against tip default | 1.01–1.20 |

**Not measured:** job-delegating programs at run time, memory and GC, a browser, where the commits' +2.1% comes from.

**Findings**
- **Q1-a. `written` is in every build on purpose** ("so a host is told the same of a release"). Good enough. **note**
- **Q1-b.** `arch/playground.md` says "a build that does not record emits the code it did before": true of the code text, not of programs using jobs, and not of the tables. One sentence to amend. **note**
- **Q1-c.** A recording build is known by `variables` being present. Known ("one field for two meanings"). **note**
- The runtime cost is E2.

## 2. Enough abstractions? (`src/project`)

**Answer: yes for file access. The seam you expect exists, and the branch tightened it.**

- `ProjectFiles` (`src/project/project-files.ts`): `isFile`, `read`, `sourcesIn`, `stdModuleAt`. Implementations: `diskFiles`, `keptDiskFiles` (`files/disk-files.ts`), `memoryFiles` (`files/memory-files.ts`), `overlaidFiles` for an editor's open documents. One rule of what a source is, shared by disk and memory (`files/source-rule.ts`).
- Before the branch the seam imported `node:fs` and defaulted to the disk. Now it imports no Node built-in, has no default, and the app names its files at its composition root (`cli/main.ts`, a page's worker). The loader, manifests, package layout, vendored modules and the language server all take it (read).
- Other seams added, each good enough: `Transport` (page↔session, three implementations), `RunnerHandle` (thread, worker, test pair), `ModuleImport` (how a host module is imported), `minified` handed to the release build so a browser loads no native addon, `SessionSeams` (time, runners, shell).

**Findings**
- **Q2-a.** `project/vendor/package-files.ts:37` names the `diskFiles` singleton, and `vendoredStateOf` takes no files, though its caller `cli/commands/packages/verify.ts` holds the seam (scout, import confirmed). Hashing bytes is Node's; naming the singleton is not needed. Pass `files` through. ~12 lines. **should fix**
- **Q2-b.** `src/documentation/index.ts` (a package entry) hard-codes `diskFiles` in three calls; a browser cannot check a document's examples. Take `files` as an option. ~6 lines. **note**
- **Q2-c.** The seam is read-only and has no "changed" signal, so every watcher keeps its own staleness rule: `DiskReadings`, `Panels` stamps, `Workspace.filesChanged`. Known (two P2b debts). **note**
- **Q2-d.** `stdModuleAt` is a disk-only question on the general seam. The banner states the rejected alternative; good enough. **note**
- The abstraction that is missing is not in `src/project`: it is the runtime's observer surface (E1).

## 3. How are forward, backward and old states kept?

**Answer: as a bounded log of what happened, never as snapshots of the program and never by running again. Going back reads the log; going forward past its end lets the real program run.**

- **The record** (`protocol/record/stream-steps.ts`): per start and per context, a ring of steps (call began, statement, frame ended), each with the values written after it. Two windows: 10,000 steps of the person's code, 25,000 of libraries'.
- **A past state** is the base state plus every kept step applied up to the one asked (`#at`). A state per step was rejected in the banner (a window of copies). A dropped step folds what it did into the step before it, so the stack at any kept step stays right.
- **Values** are captured cut (64 parts, 400 characters, 8 deep), as numbers and ids; names are attached only when a page reads (`build/record-names.ts`).
- **Moments** (`session/run/moments.ts`): the run's one history across all streams (began, called, awaited, answered, saved, returned, failed), kept whole for the run's life. Each says how it left its stream (`stood`).
- **The position** is the page's alone (`Viewed.position`): the session holds no "where I look". `runThere` (`page/held/run-there.ts`) derives how logs, calls, timers and stand-ins stood at a place.
- **Forward and back** are one command, `stepTo`, with one landing rule (`history/stepping.ts`). Inside what ran it answers at once; past the end the pace plays until the rule finds its place, then pauses.
- **Durable snapshots** (the runtime's commits) are not used for going back. A new clean start is a new runner: nothing is rewound.

**Findings**
- **Q3-a.** Every read of a past stack replays the window from its start (up to 35,000 steps), and the page asks several times per press. Known ("reads the stream's whole record … two or three times"); `04eb4d0db6` since reads once per place. Remembering the last `(step, frames)` and applying forward would make a step by one O(1). ~15 lines added. **note**
- **Q3-b.** The ring is kept twice by design (runner and session). Good enough; its home is E6.
- **Q3-c.** `StreamSteps` holds its two windows as paired fields (`#authors`/`#others`, `#authorsFrom`/`#othersFrom`, `window === this.#authors ? … : …` in four places). Let `StepWindow` own its size and `from`. About −40 lines. **should fix**
- **Q3-d.** † `StepWindow.newestWhere` writes a bisection where `lastIndexAtMost` exists and `docs/reuse/structures-and-invariants.md` says "never a `while (low < high)` loop of your own" (confirmed; P5b paid the same in `history/places.ts`). −13 lines. **should fix**

## 4. How does the frontend talk to the runner? Is there a defined interface?

**Answer: yes, a defined one of its own, not DAP or CDP. The page never reaches the runner; it speaks one typed protocol to the session through one seam.**

```
page ──commands──▶ session ──turns──▶ runner
     ◀─numbered events──        ◀─told──
```

- **Commands** (`protocol/page-commands.ts`): one table, `Commands`, each entry a command's fields beside its result; every command answered `done`, `refused` with words, or `wrongSession`. 22 kinds: `start`, `call`, `answer`, `play`, `pause`, `step`, `stepTo`, `clock`, `breakpoint`, `stop`, `steps`, `variables`, …
- **Events** (`protocol/page-events.ts`): numbered `<session>:<n>`; a stream starts with a hello and resumes from the last id heard. Each event carries the whole of what it tells, so a page is a fold (`page/held/projection.ts`) and holds no state of the run.
- **`Transport`** (`page/transport.ts`): `send`, `events`, `retry`, `close`; in-process, HTTP to `ista dev`, a worker's messages.
- **Session↔runner** (`runner-turns.ts`, `runner-told.ts`): numbered asks, `quiet` naming the last applied.
- **Against DAP/CDP:** `stepTo` (`over`, `into`, `out`, `back`), `variables` and `breakpoint` map onto DAP requests. Pacing, the clock, answering a held call and stand-ins have no DAP counterpart, so a protocol of its own is defensible. What is missing against them: no version in the hello, and no long-term document of the wire (it is in `contracts.md`, a task document).

**Findings**
- The interface is real, but typed by runtime internals: **E1**, **E5**.
- **Q4-a.** No protocol version. Page and session ship in one package today; a plug-in panel or an agent driving `ista dev` over HTTP will not. One field in `Hello`. ~5 lines. **note**
- **Q4-b.** Reading an answer is spelled at every caller: 8 `answer.kind === 'done' ? answer.result… : fallback` and 5 refusal reads (scout; known in part, "five places"). `resultOf`/`refusalOf` beside `Answered`. About −15 lines. **should fix**
- **Q4-c.** `Awaited` is one kind with four optionals; the failure pair is declared four times. Both known. **note**

## 5. How DRY is it?

**Answer: good at the level of rules with a name (one fold of events, one value writer, one ref speller, one way to drive a run, one landing rule for steps); weaker in small mechanisms rewritten per part. About 20 real repeats, none large.** All scout findings unless marked; the first three I confirmed.

**Different solutions to one problem (should fix)**

| # | What | Where | Smallest change | Lines |
|---|---|---|---|---|
| D1 † | A killed runner says nothing: guarded twice, against the reuse index ("never the killed flag again") | `session/runner-link.ts` `#hold`; `runner/runner-handle.ts` `isKilled` | drop `#hold` | −8 |
| D2 | "Timers waiting" by two rules: the session keeps the runtime's earliest timer if awaited, the page takes the earliest awaited | `session/pacing/index.ts`; `page/held/run-there.ts` `timersOf` | one rule over waits, read by both | −20 |
| D3 † | "The moment that owns a step", three times, differing on no owner | `session/run/places-stepped.ts`, `session/breakpoints/hits.ts`, `history/stretches.ts` | `ownerOf(moments, stream, step)` in `history/` | −30 |
| D4 | Starts and contexts in two maps, where `Moments` and `StatementRecord` key one map by `streamOf` | `session/run/starts-and-contexts.ts` | one map | −20 |
| D5 | A key's spelling read by two algorithms (bracket depth against first `<`; first dot after last slash against last dot), each calling itself the one reader | `definition/keys/function-names.ts`, `type-names.ts`; also `start-name-text.ts`, `key-reading.ts` | one `{ module, name, typeArguments }` reader | −40 |
| D6 | The interface's schema dialect written and read by hand-kept twins (optional, big int, float, `propertyOrder`, `typeArguments`) | `…/program-interface/json-schemas.ts`; `definition/formats/interface-shape.ts` | one dialect module with constructors and readers; known for `$ref` alone | ~60 moved |
| D7 | Playing/paused spelled `run?.life === 'live' && !run.paused` in 7 places though `PageSession.run.life` names them | `playground/view`, `frame/timeline`, `panels` | `isPlaying` in `view/run.ts` | −8 |
| D8 | When a site is computed: gated by `sited`, lazy function, or always | `run/capabilities.ts`, `host-natives.ts`, `executions/waits.ts` | all lazy; `sited` goes from three seams | −15 |

**Functions that generalize into one (should fix)**

| # | What | Where | Lines |
|---|---|---|---|
| D9 | Pending replies by id (count, map, resolve, drain on loss) four times | `session/runner-link.ts`, `session/run/context-calls.ts`, `runner/connected-stand-ins.ts`, `playground/web/session/worker-transport.ts` → `Pending<Id, Answer>` | −45 |
| D10 | How a stream ends, two copies in one class and one union switched twice | `starts-and-contexts.ts` `ended`, `runEnded`, `startEndStood`, `startEnded` | −45 |
| D11 | The scoped list: filter, tab report, body and head repeated per panel | `panels/calls`, `answer`, `clock`, `logs`, ORM `database-panel` → `scoped(viewed, items, by)`, `reportOf`, a kit `ScopedList` | −40 |
| D12 | A call as a row, three times; the plug-in cannot reach `CallRow` | `panels/shared/call-row.tsx`, `panels/answer/to-answer.tsx`, ORM `statements-view.tsx` → a kit `CallItem` | −25 |
| D13 | `useAsked` callers guard their input twice (key, then asker); "latest ask wins" hand-written four times beside it | `view/history/stack-asked.ts`, `panels/shared/use-source.ts`, `seek.ts`, `stepping.ts`, … | −30 |
| D14 | The recorder's own alias walk beside `definition/analysis/borrows.ts` ("the one walk of borrow chains"), one level deep where that one is transitive; a hand worklist where `eachReachedFrom` exists | `codegen/instructions/recording.ts` `referredVariables`, `capturedVariables` | −30 |
| D15 | A record step converted by two walkers | `session/record/statement-record.ts` `outline`, `stepRead` | −30 |
| D16 | Bounded "keep the last N" five ways, one `Array.shift()` on 10,000 items that `StepWindow`'s banner rejects | `event-log.ts`, `projection.ts`, `statement-record.ts`, `future-causes.ts` | −30 |

**Notes** (small, or deliberate): "start is refused" derived three times; three walkers up a chain of callers; `thrownMessage` not exported, so `String(error)` prints `Error: …` in some places; two `inDeclaredOrder` meaning opposite orders (source order against table order: rename one); `draftOf` (~75 lines of the kit) has no production caller; `shown.ts` ends in a non-exhaustive `default` where its siblings use `satisfies never`; which entries show a frame is decided in `program-debug.ts` and `recording.ts`.

**Looked for and not found:** a second fold of events, a second value writer, a second highlighter, a second styling approach, a second state library, converters between two shapes the playground owns, a second way to start or drive a run, a test double used by non-test code.

**Two `debts.md` lines are out of date** (scout): "the page has no `Select` block" (one `<select>` is left, in `source.tsx`) and `linkedOf` (not found any more).

## Correctness, seen in passing (not hunted)

- D14 (read, not reproduced): a write through a reference taken through another reference may not be told to the record.
- D2 (inferred, not run): with an unawaited earlier timer still held, the present shows no timer while a place looked back at shows one.

## Architecture docs

`docs/arch/playground.md` is accurate to what I read, with two amendments: "the runner is the edge that converts" (E5: the session converts traces and sites too) and "a build that does not record emits the code it did before" (Q1-b). `protocol/` "types alone" is not true (E6).

## Root causes

1. **The runtime was extended for its first observer instead of being given an observer interface.** Each phase that needed a fact added a field, a callback or a counter where the fact lives. Result: E1 (no home for the contract), E2 (cost paid unobserved), E3 and D8 (several idioms for "nobody listens"), E7 (shapes that disagree with the rule written beside them). One decision settles most of them: what a host may hear is one folder of types and one registration; everything behind it runs only when registered.
2. **The record crosses as the runtime made it** (a stated exception, for speed). It is why `protocol/` holds a ring, why the session imports runtime types, and why three walkers list value kinds. The exception is sound; it needs a wall: a named folder for the record with its own wire shape (E6).
3. **Parts were built in parallel phases that could not see each other.** Each wrote its own small mechanism: pending replies, bounded stores, "latest ask wins", the scoped list, the killed flag, the owner of a step. The named rules are single because the contracts named them; the unnamed mechanisms are not.
4. **A plug-in has no light entry to take values from** (known, merge review). It explains `CallRow`, `thrownMessage`, the `done` unwraps and the Result's JSON being rewritten outside the kit.
5. **Strings carry structure** (function and type keys, a start's name). Every reader parses them again, each a little differently (D5; known for `main` and `#n`).
