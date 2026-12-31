---
description: why a delegated job's work is drawn on main's track in the playground's timeline, and two ways to record it truthfully — read before changing who a step, a wait or a log belongs to
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, research, timeline, runtime]
---

# Why delegated work lands on `main`'s track

Raw report of a research sub-agent, 2026-12-31.

**Basis.**
- Code read at `6ec24b5b10`. Other agents were editing the worktree meanwhile, `timeline-model.ts` and `stretches.ts` included, so functions are cited, not lines.
- The real shop was run through the session (`exampleStarted`), and a small two-context probe.
- Nothing in the repo was edited. The scripts and dumps were in the session's scratchpad and are not kept.

## Short answer

- `demo` does run in its own context, `purchase`, and has its own track. `main` awaits it from moment 53 to the end.
- Each `delegate` inside `demo` runs its block as live code in **`main`'s live run**, because the job loop serving the context runs there. That is the real runtime behaviour, not a drawing error.
- The record keeps one stream per run, so those steps go to stream `start:main`, and the timeline puts a stream on its own track.
- A second cause is in the timeline. `livePieces` joins `main`'s stretches wherever the clock did not move, so even an await on a context is drawn solid.
- **Recommendation:** give each job a stream of its own in the record (Option A), and break a live line at an await on a context.

## 1. What happens under the hood

**Live and durable**
- Ista code runs in instances and commits at every `await`. Live code "waits in memory, never committing or reaching the store" (spec `14-persistence`).
- Neither may call the other (spec `09-marks/01`, "ista code calls nothing live, live code nothing ista"). `Executions.start` enforces it with `mayCall(instance.kind, entry.mode)`.
- A context is an instance named by its key in the host's store (spec `17/01`, "Contexts").

**`runtime.once(key) f()`** (`src/stdlib/runtime/runtime.ista`)
- `once` is `await run(key) _begun(f)`. `run` opens a `Runtime`, then calls `rt.call(key, f)`.
- The native reaches `DurableWorld.call`, then `this.into.invoke(...)`, which makes or finds the instance. So the callee gets **an instance of its own**, with its own run, and the caller awaits a live future tagged `outside = { kind: 'instance', instance: key }` (`run/capabilities.ts`, `contextsOf`).
- `_begun` starts `f` only the first time and keeps its result as JSON.

**`runtime.delegate job()`**
- It creates no instance. It puts `_Job{number, run}` in the context's inbox (`_jobs->queue`), and the context waits on a slot at the waypoint `job` (`_decoded`).
- `Runtime.open` starts the program's job server `_serve` as **live code of whoever opened the runtime**. Lowering adds it to programs that delegate (`_jobServer`; `lower.ts`, `jobServer`).
- `_serve` → `_serveInstance(host, key)` → `_runJob(host, key, job)`, which does `_jobBegan(key, job.number)`, `await job.run()`, then replies into the context.
- Only the earliest open runtime serves (`OpenRuntimes`).

## 2. How the playground assigns work to tracks

| Layer | What identifies "who" | Where |
|---|---|---|
| Runtime record | `RunNamed { kind: 'instance' \| 'live', name }`, one stream each | `Recordings.of`, `RunObserver.recording` |
| Runner | `ranBy(run)`: live is `{ start }`, instance is `{ context }` | `runner/told.ts`, `told-record.ts` |
| Session record and moments | `streamOf(of)`: `start:main`, `context:purchase` | `protocol/ran-by.ts`, `StatementRecord`, `Moments` |
| Stretches | the moment's `stream`; a stop owns every step since the stop before | `history/stretches.ts` |
| Timeline | `ranOf(stretch.stream)`, matched to a row by `sameRan` | `timeline-model.ts`, `past`, `timelineOf` |

**How awaiting is drawn**
- An awaiting stretch has no drawing of its own. The row has a thin base line over its whole life, thick pieces (`Ran`) where it ran, and a square mark where it stopped. Awaiting is only the gap between thick pieces.
- A context gets one piece per stretch.
- A start goes through `livePieces`, which joins two stretches when `stopped.at === began.at` and no person's answer came between. It never looks at what was awaited, or at columns of other streams in between.
- That rule is the human's ruling (`design-next.md`: "it breaks only where the function really waited, the run's clock moved or a person answered").

**The `ran` moment**
- `Moments.#ranIn` tells it when a waiting stream ran lines since its last moment: "a start serving its context's job". The session already knows these steps are another's, but not whose.
- `stopMarks` has no entry for `ran`, so `markKind` falls back to `'save'`. The shop's column 40 is a round **save** mark on `main`, a track labelled "not saved". This looks like a separate small bug.

## 3. Why the shop shows it

The program is `examples/orm/shop/playground.ista`. What the run told:

```
53 start:main       awaited  main:20          waits=[instance purchase]
54 context:purchase began
55 context:purchase awaited  database:63      waits=[job]
57 start:main       awaited  main:20          waits=[instance purchase, call 32]   <- job 0's connect
58 start:main       answered connections:22
...
105 start:main      answered main:20
106 start:main      returned
```

- `main`'s own wait on `purchase` stands in every `awaited` and `ran` moment from 53 to 101. After moment 53, `main` runs nothing of its own until 105.
- **8,487 of the 21,998 steps in `start:main` are under a `_runJob` frame.** `main`'s own await is at step 13,502.
- The drawn pieces are `main` 0–40 and 42–52, against `demo` at 27, 35, 39, 41 and 51. The one break is the 2-second `time.delay`. So `main` is solid even across columns where only `demo` ran.

**The block at `purchase.ista:29`**
- `buy` is durable and calls `db.transaction { … }`. That library function runs `runtime.delegate attempt(self, key, work)` (`library/running/database.ista`), with the block as `work`.
- A closure runs in the run that calls it, not where it was written: `Executions.start` makes the execution in its own `instance`. Its captures were copied across, which is why it must be `sendable`.
- The recorded stack at that line (step 17,286) is:

```
buy.lambda < once._worked < once.attempt < delegate.lambda < _runJob
  < _serveInstance < _serve < runtime.run < runtime.once < main
```

So "main, line 29" is literally true of the run, and misleading to a reader. The same applies to every `db.run`, `db.all` and `db.first`.

## 4. Can the record draw it truthfully?

**That `main` is blocked: yes.** Its wait on the instance is in the moments, with a stable `since` and `frame`.

**Whose the other work is: only partly.**
- A job's external calls carry it (`called.job`, `by: { context: 'purchase' }`). In the shop, each job stretch except the `ran` one (moment 81) can be traced to `purchase` through the call it awaits or was answered by.
- The record itself does not say. `_runJob` is told late, **without inputs** (`"whose":"std"`, no `inputs`), so neither key nor job number is there. Finding it by function name would break the record's own rule ("never in a name of the library's").
- One stretch can hold several owners. In the probe, `main` awaited contexts `a` and `b`, and a single stretch (steps 6–31) held both jobs.
- A job that calls nothing external cannot be attributed at all.

**The runtime does know:** `Executions.jobRunning()` gives `{ instance, job }` at any point. It is just not told to the record, the waits or the logs.

### Option A: a job is a run of its own in what the observer hears (recommended)

- **Runtime:** widen the observer's "who" with `{ kind: 'job', instance, job }`. From `jobBegan`, the recorder writes that call's frames to the job's stream. A live run's waits are told per job, and a log written in a job says the job.
- **Session:** `RanBy` gains `{ context, job }`, with a standing and moments of its own.
- **Timeline:** draw a job's stretches on its context's row, in a live style, between the saves. A column belongs to one stretch, so parallel jobs never overlap and need no extra rows.
- **For:** "a stretch owns the steps its stream ran" becomes true again. Parallel jobs separate by construction. `ran`, `callerOf`'s special case and `Calls.#byJobs` (already a listed debt) should become unnecessary; not proved for `ran`.
- **Against:** it is the widest change; every reader of `RanBy` needs a third case. Three things need deciding:
  - A job's end is not told today.
  - A job can run twice under one number, so its identity needs an attempt. Seen in the probe: calls 2 and 3 were withdrawn and asked again as 4 and 5.
  - `shop-stacks.slow.test.ts` expects the author's code at the root of every stack. A job's stack would end at the `delegate`, whose site is already told (`Delegation.site`).

### Option B: keep the streams, tag the work with its job

- **Runtime:** the record says which frame began which job (a field on `call`, or a small event), and waits and logs carry the job.
- **Session:** `Moments` closes a stretch when the owner changes. A moment then has both a `stream` (where its steps are) and an owner (whose track).
- **Timeline:** groups by owner instead of by stream.
- **For:** streams, step numbers and stack reading stay as they are, and `RanBy` is unchanged.
- **Against:** two identities per moment for good. `ownedIn` assumes a stop owns everything since the last stop, so it must be reworked for interleaved owners. `main`'s record window is still filled by its contexts' jobs.

### Needed with either: `livePieces`

A context that takes no clock time would still be drawn solid through `main`. The rule needs one more break: an await on an instance.

### Stopgap, page only

In `timeline-model.ts`, treat a start's stretch as another's when its call's `by` is a context, and break `main` there. It fixes the shop, except that the `ran` stretch needs its own rule. It stays wrong for stretches shared by several jobs and for jobs with no external call.

## 5. Double standards in who ran what

1. **Calls against everything else.** For one job, the call says `by: { context: 'a' }`, while its log says `by: { start: 'main' }` and its steps and moments are `start:main`. `callerOf` applies the job to calls only.
2. **The same job lands in three places, by who serves it:**
   - `main` awaits the context: on `main`'s track.
   - Another start owns the context: still on `main`'s track, as the earliest runtime. In the probe, `other()`'s context `c` had its job in `start:main`.
   - The ista function is started by hand: in stream `start:playground` (`servingName`), which has no start, no moments and **no track**, so those lines are no place on the timeline.
3. **Parent against stream.** `DurableWorld.call` uses `jobRunning()` so a context made inside a job gets the delegating context as its parent. The steps that made it are still the start's.
4. **`main`'s waits mix owners.** Its standing lists `purchase` and the job's call side by side, so marks read "Awaiting purchase, connect".
5. **Special cases that exist only because of the shared stream:** the `ran` moment, a start's end placed at its wait instead of its last step, and `Calls.#byJobs`.
6. **Two spellings of one identity:** the `RanBy` object and its `streamOf` string, converted back by `ranOf`. Centralised in `ran-by.ts`, so minor.

## Not established

- The page was not viewed in a browser. The drawing is read from `timelineOf`'s output and `tracks.tsx`.
- Neither option was prototyped, so their relative size is a judgement from the code.
- Whether anything besides job serving produces a `ran` moment was not checked. The code comments name only that.
