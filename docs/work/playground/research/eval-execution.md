---
description: evaluation of the playground's execution-control ideas (B1–B8 of ideas.md) against the code — per idea what it takes, what it gives, risks, links to other axes and size; the debug information each stepping granularity needs, the pacing and commit seam, snapshot decoding, forking, the clock, and scenarios as tests — read before choosing how a playground controls a run
status: active
last_updated: 2026-12-29
tags: [playground, evaluation, execution-control, stepping, snapshots, clock, testing]
---

# Evaluation, axis B: execution control

Read against commit `0960a86ece`. Marks: **[code]** read in the code at that commit, **[research]** taken from
`runtime-control.md` (its probes) and not run again, **[inferred]** a conclusion nobody ran. Nothing was probed
anew for this evaluation.

## 0. What decides most

1. **Three granularities, three costs.** Await level (B1, B6) needs no runtime change. Commit level (B2, B3)
   needs one seam in the driving loop and a decoder. Statement level (B4, B5) needs new debug tables and an
   emit option; a real pause there needs a blocked worker.
2. **Live code has no commits.** A newcomer's `main` is live; only ista instances commit. B2 and B3 built on
   snapshots alone show nothing for a pure live program. A playground for N needs either a replay log (§4.3)
   or a pace point for live stretches (§3).
3. **The research undersells what exists for decoding.** The legend (`src/definition/run/legend.ts`) already
   names every type's fields and every park's kept registers by key, per program identity, and the store keeps
   it. `programs/translation/` already reads a snapshot through a legend. The missing piece is only
   key → variable name.
4. **A manual clock beats the person.** `runUntil` races the host's answer against `clock.until`
   (`world-driving.ts`), and `ManualClock.until` settles at once. So a five-day timeout fires before a person
   can fill the approval form **[code, inferred]**. "Auto-jump" must be a policy of the session over a clock
   that holds each wait, not `ManualClock`.
5. **A test serves no jobs.** `runtime.delegate` in a test waits forever unless the ista function delegating
   it is mocked (`test-world.ts`, §18). A recorded session of a program that delegates inline can't become a
   `.test.ista` test today without a rule change (§6).
6. **One record can serve four ideas.** An ordered log of what the person did (answers, clock moves, starts)
   is the scenario (B7), the rewind for live code (B2), "ask, then run again" for sync externs (B8), and a
   fork (replay a prefix, then differ).

## 1. Debug information per granularity

"Definition" is the compiled program; `ProgramDebug` (`src/codegen/program-debug.ts`) is what a debug build
carries beside the code.

| Granularity | Exists | Missing |
| --- | --- | --- |
| Await (B1, B6) | `park.site`, `park.waypoint`, location text; `HostCall` (`instance`, `program`, `effect`, `resolver`) | structured location; frame name; std waits marked; the call site of a delegated job |
| Commit (B2, B3) | snapshot v14; legend with field names and kept keys; spans per instruction | kept key → variable name; a value reader for people; a commit event |
| Statement (B4, B5) | span start and end per instruction in the Definition; one instruction per emitted line; `lines` table | span end in `ProgramDebug`; statement starts; register → variable for every register; an emit hook |

### 1.1 Await level

- `standing.ts` `parkedAt` computes `frame` (the function's name) and `waitingAt` drops it **[code]**.
  `WaitingPoint` is `{ waypoint, location: 'module:line:column' }`.
- **Change:** `WaitingPoint` gains `function` (name), `span` (module, start, end offsets) and `untraced`
  (the std's own waits, such as the job loop at `/std/runtime`). `location` text stays derived from `span`.
  Area: `src/runtime/instance-state.ts`, `host/entries/standing.ts`, `run/compiled/traces.ts`. Spec §17.3
  (inspection). This also serves the operator view and `testing.waitingAt()`.
- **The join problem [code].** Ista code never awaits a host extern: it delegates a job, and the extern runs
  as live code. So one written line shows as three things: a park at waypoint `job`, the job loop, and an
  extern call. `HostCall` carries no job number and no source site.
  - Option a: `HostCall.site`, the span of the `delegate` call that queued the job. The job's `number`
    (`_Job.number`, `runtime.ista`) is the natural key; the runtime knows which job a live call serves.
  - Option b: the page joins by order (the n-th `job` wait with the n-th call). Fragile with parallel jobs.
  - Option a is a boundary change (`host/boundary/host-natives.ts`, `docs/arch/boundary.md`, spec §17.3).

### 1.2 Commit level

- A snapshot's execution is `(function, parkedAt, registers)`, with only the park's `keeps` written, each by
  key: `@49-54` (a node's span in the entry's normalized code), `#role`, `~part` (`keep-keys.ts`) **[code]**.
- A variable's register is keyed by its declaring name node (`declareRegister`, `flow/value-keys.ts`), a
  temporary by its site, a capture or added parameter by `outer.name` **[code]**. So the key already *is*
  the meaning; only its spelling is positional.
- **Two ways to get names:**
  - Derive at the tool: with the source and tree in hand, map each key back to its node and print the name.
    No format change. Needs the compiler beside the snapshot, which a playground has and a deployed host's
    operator view doesn't.
  - Carry in debug information: `ProgramDebug.functions[i].kept: { key, name?, span }[]`, written by
    lowering where it spells the key. Serves an operator view of a built module too. Release builds lack it.
  - The second fits "derive, never mirror" only if written from the same call that spells the key.
- Only registers the code still needs are kept, so a variable past its last use is absent. The page must say
  "no longer held", not show nothing.
- **Values.** Structs hold fields by position, types by number. The legend's `rows` give the names. A reader
  `described(snapshot, legend)` giving a tree of `{ type, fields by name }`, handles followed to cells, inbox
  contents, timers, ready work, futures and who waits on them belongs beside `translation/values.ts`, which
  already walks every value by the snapshot's schema (`renumbered`). One walk, two consumers.
- **Public surface:** not `snapshotFormat` (internal, bumped often). Extend the host API: `inspect(name)`
  stays cheap; a new `describe(name)` returns the readable tree. Area `host/entries/instance-calls.ts`.

### 1.3 Statement level

- `CodeFunction.spans` has start and end; `sourcesOf` keeps `start` only **[code]**. Keeping `end` is one line.
- **Statement starts.** The raw instruction trace is noisy: releases and loop bookkeeping carry the
  declaration's span **[research]**. Two sources for a clean marker:
  - Derive in `ProgramDebug`: an instruction starts a statement when its kind is not bookkeeping (a release,
    a jump) and its span's innermost statement differs from the previous one. Needs the syntax tree at
    emit time; no Definition change. Not verified to remove all noise.
  - Lowering marks it: a per-entry `statements: number[]` carried through `code-edits.ts` like spans.
    Exact, but a Definition format change and one more table every transformation keeps in step.
- **Variables at any statement.** Lowering names every register by key (`code.keys.name`), but only a park's
  `keeps` reach the Definition. Stepping needs every register's key, with live ranges, because the optimizer
  merges registers and codegen shares names between them (`entry.ts`: "registers sharing a name").
- **The optimizer is always on.** "The optimized Definition is the program" (`docs/arch/optimizer.md`); debug
  and release share one hash. So a stepper sees optimized code: temporaries gone, registers merged. An
  unoptimized build for stepping exists only as the sweep's `plainBuild`, and has another identity, so its
  snapshots aren't the real program's. See question Q4.
- **The hook.** `emitEntry`'s `printer.line` already prefixes fuel spending to a line. An emit option adds
  `step(entry, pc, registers)` at statement starts only. It must stay out of the default build (size, speed)
  and out of the program's identity (the Definition is unchanged; only emitted code differs).

## 2. The ideas

### B1 Pending-await list

- **Takes.** Externs bound per start or activation through `externs` **[code]**; keys from
  `heldHostExterns(definition)`; forms from the interface's JSON Schema **[research]**. The page keeps every
  resolver (one dropped unresolved panics the run). Plus §1.1's changes: structured `WaitingPoint`, and the
  job's call site on `HostCall`. Timers as rows need `describe` (all timers) or `inspect` (earliest only).
- **Fail vs panic.** Rejecting panics the caller. A typed failure is a `resolve` with the `Err` the result
  allows. The row must offer both and name them apart.
- **Pass to the real host** needs the host module loaded, so Node (A2) or a browser-safe host module.
- **N:** sees that an `await` is a real wait, and that the outside world is theirs to play.
  **P:** exercises a process without a backend; with E1 the same rows become inboxes.
- **Risks.** Std externs can't be bound (`reservedName`): time and random go through `clock` and `seed` only.
  A declared codec's schema is `{}`, so its form is raw JSON. Many parallel jobs make a long list.
- **Links.** Requires A5 (interface access). Is the base of E1, B7, G3. Enables H1.
- **Size M.** The mechanism is S; the join, the structured waiting point and typed failure are the work.

### B2 Commit timeline

- **Takes.** A commit event (§3), the reader of §1.2, and a store that keeps history. Under `start` a
  wrapped `writeSnapshots` sees each commit; under `activate` the `Batch` writes one snapshot per instance
  at the end **[code]**, so history must come from the event, not the store.
- **Per instance or per world.** A snapshot is one instance's. Messages, awaited ends and watches cross
  instances, so "state at step k" must be a checkpoint of the whole store. Snapshot texts are immutable
  strings, so a checkpoint is a copied `Map` sharing them: cheap.
- **Fork** is §4. **N:** sees durability as a list of saved states. **P:** finds the commit where state
  went wrong, and tries another answer without replaying an hour of clicks.
- **Risks.** Live runs are in no store: no timeline for `main`. Extern effects and database rows don't
  rewind. Kept registers only, so "where did `x` go" needs explaining. Memory on long runs: cap the history.
- **Links.** Needs B3's event. F2 (a browser database) could checkpoint with it; a real database (A2) can't.
- **Size M–L.** Reader M, timeline and checkpoints M, fork S once those exist.

### B3 True pause per segment

- **Takes.** §3. **N:** "Step" moves one await at a time, even through awaits already resolved.
  **P:** pauses between two messages of two instances to see an interleaving.
- **Risks.** It is the core loop, shared by hosts, activations and tests. A pause held inside an activation
  keeps its batch unwritten; a crash of the page then loses nothing committed, by design.
- **Links.** Enables B2 under `activate`; gives a test debugger for free (`test-world.ts` uses `runUntil`).
- **Size S–M.** Small code, wide test surface.

### B4 Recorded statement trace

- **Takes.** §1.3: span ends, statement starts, register keys, an emit option, a recorder passed through the
  binding (as `traced` is today, `binding.ts`). A segment is synchronous and bounded by fuel, so recording it
  whole and replaying looks the same to a reader **[research]**.
- **N:** line-by-line with values, the thing a language playground is expected to have.
  **P:** less; a process's interesting steps are awaits.
- **Risks.** Optimized code (Q4). Slowdown and trace size not measured; cap by fuel. Std frames must be
  hidden (`untraced` exists for traces; stepping needs the same rule). Values captured by reference must be
  rendered at capture time or they show later writes.
- **Links.** Conflicts with nothing. Independent of A1 or A2. Not needed for H2.
- **Size M.** Emit option S; tables and noise filter M.

### B5 Live statement stepping

Three variants, each a different thing:

- **Blocked worker.** B4's hook calls `Atomics.wait`. Needs `SharedArrayBuffer`: COOP and COEP headers, two
  lines in `website/public/_headers` on Cloudflare **[code]**; they also restrict what the page may embed
  (frames, third-party scripts without CORP). In Node (`ista dev`) `worker_threads` needs no headers. While
  blocked, the worker takes no messages, so answers and commands go through the shared buffer. Size L.
- **Interpreter over the Definition.** A second backend to keep equal to the first ("There is no
  interpreter", `docs/arch/runtime.md`). Against "one way per problem". Size XL. Not recommended.
- **Source maps (tracker F34).** Stepping in the browser's DevTools, not in the page. Useful for P beside
  anything else; no use for N. Size M per the tracker.
- **Gain over B4:** only a sync extern answered mid-segment (B8), and inspecting an endless loop before fuel
  stops it. Small for the cost.

### B6 Virtual clock

- **Takes.** A clock that holds each `until` until released, beside `ManualClock` in `src/runtime/clock.ts`
  (exported as `@istalang/ista/clock`). The policy lives in the session, which knows its own pending rows:
  - N: release the next timer when no row is pending and nothing is ready;
  - P: "skip to next timer", "advance by", and never automatically.
- `runUntil` asks only for the world's earliest timer, so the clock sees one wait at a time **[code]**; a
  list of all timers comes from `describe`. Live code reads `now()` from the clock, ista code the segment's
  start.
- **Risks.** Item 4 of §0. A start time must be chosen (Q6). Advancing past several timers must fire them
  earliest first, as `FakeClock.advance` does (§18), so a session and its test agree.
- **Links.** Maps one to one onto `FakeClock` for B7. Required by H1.
- **Size S.**

### B7 Scenarios

- See §6. **Size:** URL sharing S; `.test.ista` generation M; with tests serving jobs L.

### B8 Synchronous externs and constants

- **Preset answers:** a form before the run, typed from the interface (`externs` with `async: false`,
  constants). S. Fits constants well: an extern constant is configuration.
- **Ask, then run again:** the extern throws, nothing is saved, the page asks, and the segment runs again
  with the answer kept by `HostCall.effect` **[research, inferred]**. `effect` is undefined in live code, so
  live code needs the replay log of §4.3 instead. S on top of the log.
- **Blocked worker:** B5's machinery. Only worth it if B5 is chosen for other reasons.
- **N:** rarely meets a sync extern. **P:** meets constants (configuration) and small pure host functions.

## 3. The pacing and commit seam

**Today [code].** `runUntil(world, done, driving)` calls `world.drain(done)`, which is synchronous and runs
segment after segment; `done` is checked between passes over all residents. `#advanced` commits one resident
through `commit(resident, seams)` (`instances/commits.ts`). `Driving` (`progressed`, `deadline`,
`waitsForHost`, `signal`) is private: `start` passes none, `activate` builds its own, a test's world its own.
`HostReports` has `logs` and `panicked` only. `Host` (`hosting/host.ts`) has `ran`, once per activation.

**Proposed: one hook for both the event and the pause.**

```ts
// runtime/host/binding.ts, on HostEntry (per start, activation, retry)
readonly committed?: (commit: Committed) => void | Promise<void>;
// Committed: { instance, program, status, waitingAt, snapshot: () => string }
```

- `DurableWorld.drain` returns after each commit when the entry has the hook; `runUntil` awaits what the
  hook returns, then drains again. Without the hook nothing changes, so hosts pay nothing.
- The event comes from `commit`, not the store, so an activation's `Batch` no longer hides the steps between.
- A hook that returns nothing is the commit event (B2); one that returns a promise is the pause (B3). One
  seam, not an event in `HostReports` plus a pacing option.
- **Live stretches.** A second call of the same hook kind for live runs ("a live run parked", with its
  waits) gives N a step for `main`. Without it B3 is silent for live programs.
- **Stop.** `activate` takes a `signal`; `start` doesn't (`programs.ts` `settled` calls `runUntil` with no
  driving) **[code]**. A Stop button needs `signal` on a start. `terminate` takes only panicked instances.
- **Order is unchanged [inferred]:** the hook runs between commits, where the loop is already between units
  of work; answers arriving during a pause queue as arrivals, as they would during a long segment.
- Area: `world-driving.ts`, `durable-world.ts`, `binding.ts`, `entries/programs.ts`, `entries/activation.ts`,
  `testing/test-world.ts`; `docs/arch/runtime.md`; spec §17.3.

## 4. Snapshots: decoding and forking

### 4.1 Decoding

§1.2. One reader beside the translation's value walk, exposed as `describe(name)`, fed by the legend the
store already keeps. Names from debug information or from the source, per Q3.

### 4.2 Forking from a snapshot

- **Works today [research]:** an old snapshot in a fresh `memoryStore()`, activated, went on. Seed and draws
  are in the snapshot, so randomness repeats.
- **A fork is a store checkpoint,** all instances at one moment, plus the Definition and legend, in a new
  store, with a new session clock set to the checkpoint's time.
- **Pending jobs run again** after a fork, as after a crash (`delegate`'s docstring), so each shows as a new
  pending row. That is exactly "answer this differently".
- **Doesn't rewind:** effects of real host modules, database rows, anything live. The page must say so on
  the fork action when a real host is bound.
- **Across an edit.** `programs/translation/` moves a snapshot to another build of the program, whole or
  refused with one diagnostic **[code]**. So "edit the code, keep the run" is available for ista instances,
  and nothing else in the list offers it (§7, B11).

### 4.3 Forking by replay

- The session logs each input in order: start (function, arguments), answer (which call, value or failure),
  clock release. With a fixed seed and the session clock, running the log again gives the same run
  **[inferred]**: fuel, draws and timer order are deterministic; the open point is whether an answer's
  arrival always lands between the same two units of work.
- Covers live code, costs the whole prefix again, and breaks when the code changes (calls no longer match).
- Real hosts aren't called again on replay: their recorded answers are.
- **Both are worth having:** snapshots show state and fork cheaply for ista instances; the log covers live
  code and is the scenario. If only one: the log, for N; snapshots, for P.

## 5. The clock

Covered in B6. Summary of facts: `Clock` is `now` and `until(at, cancelled)`; every wait is on the host's
clock; `activate(name, { now })` fires what is due without a clock; `ManualClock` jumps on every wait and so
can't be used where a person also answers. A held clock is the one new unit, and `FakeClock.advance` (§18)
is its Ista twin.

## 6. A recorded session as a test

**Mapping.**

| Session | `.test.ista` |
| --- | --- |
| start `purchase(req)` | `const t = spawn purchase(req)` then `await t.idle()` |
| answer extern `charge` with `true` | `mock(charge, …)` held for the test |
| advance 5 days | `clock.advance(5d)` with a `FakeClock` setup |
| observed outcome, waiting points | `assertEq(await t.result(), …)`, `t.waitingAt()`, `t.reaches(label)` |

A sketch of the generated text, not compiled; `charge`, `purchase` and `withClock` stand for the program's own:

```text
@Suite{"purchase: paid after two days"}
ista fn recorded() -> Array<Test>: [
    test("paid after two days", withClock, async fn(clock): {
        const charged = mock(charge, async fn(card, amount): true)
        const t = spawn purchase(PurchaseRequest{id: "p1", item: "laptop", amount: 900})
        await t.idle()
        clock.advance(2d)
        assertEq(await t.result(), Ok("paid"))
    }),
]
```

**What stands in the way [code].**

1. **Jobs.** A test's world serves no job; the stuck-test message says to mock the ista function delegating
   it. A program that writes `await runtime.delegate charge(…)` inline has no such function. Options:
   - generate only when every delegated call sits in a named ista function, else say which line blocks it;
   - change §18: a test's world serves jobs, and a mock of the live extern answers them. Then
     `mock(charge, …)` just works. Area: `testing/test-world.ts`, `stdlib/runtime` (`_serve`), spec §18,
     and the stuck-test message. This also removes a wrapper tests force on production code today.
2. **Live entries.** A test spawns ista functions; a session started on a live `main` has no test form
   without (1)'s change or a wrapper.
3. **Late answers.** A mock answers when called; a session may answer after other things happened. The
   generator needs a replacement that waits on a slot the test fills later (`FakeQueue` shows the pattern).
   A small library addition to `testing.ista`: a held answer, `const pending = held(charge)`,
   `pending.answer(true)`.
4. **Values as Ista text.** Arguments and answers are JSON; the test needs literals of the declared types.
   No value-to-source printer was found (`literal-forms.ts` goes the other way). Alternative: the test
   decodes embedded JSON with `json.decode<T>`, uglier but needs nothing new.
5. **What to assert** is the person's choice: the page must let them mark observations to keep. An
   unmarked recording asserts only the outcome.

**The other direction is cheaper.** A test's world already runs on `runUntil`. With §3's hook, the playground
can run an existing test with the timeline and pause: "open this test in the playground". Then a scenario
need not be a second format: the `.test.ista` file is the saved form, and a URL share is its text.

- A separate scenario JSON replayed by a runner of its own would be a second way to test. Keep JSON only as
  the wire form of the replay log (§4.3), never as something `ista test` runs.

## 7. Ideas missing from the list

- **B9 Mock any function, not only externs.** A test build makes every function's slot rebindable (§18;
  `lower.ts`, `rebound`). A playground compiling as a test build could let the person answer any named
  function by hand, such as the `askManager` wrapper, which also sidesteps the job join. Cost: a test build
  folds less and has another identity. M.
- **B10 Crash at every await.** `crashEveryAwait` exists per activation call and in tests **[code]**. A
  toggle that re-runs each segment before committing shows non-idempotent extern calls as doubled rows:
  the durable-execution lesson, visible. S, needs it reachable on a start.
- **B11 Edit and continue.** §4.2: recompile, translate the parked instances, go on; a refusal lists what
  has no counterpart. Unique to Ista, strong for P and for the landing page. M (the machinery exists; the
  session must redeploy and rebind).
- **B12 Run to a waypoint.** "Run until `approval`" is `reaches(label)` (§18) offered as a breakpoint at
  await level. S on top of B3.
- **B13 Stop and budget.** A Stop button (`signal` on a start), a fuel budget on by default so an endless
  loop panics with a location instead of freezing the worker, and killing the worker as the backstop. S.
- **B14 Open a test in the playground.** §6. S–M on top of B3.

## 8. Combinations

- **Minimal (N, hosted page):** B1 + B6 + B13, no runtime change except `signal` on a start and the
  structured waiting point. Honest about one thing: steps are awaits.
- **Durable story (N and P):** the minimal set + §3's hook + `describe` → B2, B3, B10, B12. This is the
  set that shows what Ista is for, and all of it serves a production host's operator view too.
- **Record once, use four times:** the replay log → B7 share, rewind for live code, B8 "ask then run again",
  fork by replay. Depends on the determinism check in §4.3.
- **Tests as scenarios:** §3's hook + B14 + tests serving jobs + `held` → B7 without a second format.
- **Line stepping (N):** B4 on top of any of the above. B5 only by blocked worker, and only if a real pause
  mid-segment is a stated need.
- **Order that never throws work away:** B1/B6/B13 → hook and `describe` → B2/B3 → log → B7 → B4.

## 9. Links to other axes

- **A1** hosts everything except "pass to the real host" and needs COOP/COEP only for B5/B8's blocked worker.
- **A2** gives real hosts, which don't rewind: B2's fork and the replay log must mark real-host rows.
- **A3**'s session protocol is, for this axis: start, list pending, answer or fail, release time, commit
  stream, pause and resume, describe, checkpoint and fork, stop, export log. Every item above fits it.
- **A5:** B4's emit option and the debug tables need code inside `src/`; the rest works on exports
  (`runtime`, `clock`, `store`, the interface).
- **C7:** forms for answers come from the interface. **E1:** an inbox is B1 filtered, so B1's row must
  carry the audience. **F2:** a browser database could checkpoint with the store; any other doesn't rewind.
- **G3/G4:** timeline, await list and clock are panels over the protocol; an agent or the CLI can drive them.
- **H4:** the landing page's scripted timelines become replay logs run by the same core.

## 10. Questions only the human can answer

- **Q1 What is a "step" for a newcomer?** (a) an await; (b) a commit, with live stretches paced too;
  (c) a statement, recorded (B4); (d) a statement, really paused (B5).
- **Q2 Is rewind by snapshot, by replay, or both?** Snapshot: cheap, ista only, survives edits. Replay:
  covers live code, is the scenario, breaks on edits. Both: two mechanisms to keep honest.
- **Q3 Where do variable names live?** (a) derived by the tool from source; (b) in debug information, so a
  deployed host's operator view reads locals too.
- **Q4 Does stepping run optimized code?** (a) yes, and the page explains missing variables; (b) a stepping
  build skips the optimizer, with another program identity; (c) the optimizer learns a "keep locals" mode.
- **Q5 Should a test's world serve jobs?** (a) yes, change §18, mocks of live externs answer; (b) no,
  scenarios convert only when the delegating function is named; (c) no conversion, sharing by URL only.
- **Q6 What time does a session start at?** (a) a fixed instant, so runs and shared scenarios repeat;
  (b) the real now, frozen; (c) the person's choice, fixed by default.
- **Q7 May the site send COOP and COEP headers?** Yes allows B5 and B8 by blocked worker; no keeps the
  site free to embed anything and rules them out in a browser.
- **Q8 Is the pacing hook public API or internal?** (a) public on `HostEntry`, a promise to keep for hosts;
  (b) reachable only through a playground entry, free to change.
- **Q9 Does the playground compile as a test build (B9)?** Yes: any function answerable by hand, another
  identity than production. No: externs only, the real program.

## 11. Requirements on the page, for a UX designer

Visible at all times while a run exists:

- whether the run is running, paused, waiting (on what), finished (with its result), panicked (message and
  trace, linked to source) or stopped;
- the session's current time, and that it is not real time;
- every pending wait as one item: what is asked, from which line, by which instance, with which arguments,
  since when (session time); timers with their due time;
- the source line each instance waits at, shown in the editor;
- logs, in order, tied to the step that wrote them.

Doable on a pending wait:

- answer with a value through a form built from the declared result type, with raw JSON as a fallback;
- answer with a declared failure, apart from making the call panic;
- leave it pending; for a timer, fire it now; where a real host is bound, pass it on.

Doable on time:

- skip to the next timer; advance by an amount; choose whether time moves by itself when nothing else can.

Doable on the run:

- start a chosen function with arguments from a form; stop; start again;
- step once at the chosen granularity; run until the next wait; run until a named waypoint;
- turn on "crash at every await" and see what ran twice.

Doable on history (if B2):

- see every saved step per instance in order, and which input caused it;
- select a step and see the state then: each waiting call's variables by name, with "no longer held" where
  a variable was dropped; inbox contents; timers; spawned instances;
- compare two steps;
- branch from a step with another answer, keep both runs, switch between them, and see which effects a
  branch does not undo.

Doable on a recording (if B7):

- name it, share it, load it, replay it at a chosen speed;
- mark which observations a generated test should assert; get the test's text; be told which line prevents
  a test from being generated.

Statement stepping (if B4):

- step forward and back within a recorded segment; see each variable's value at that statement; std
  internals hidden by default.

Always:

- an endless loop ends with a message naming the line, never a frozen page;
- after an edit, say whether the run was kept, restarted, or could not be kept and why.
