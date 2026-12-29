---
description: what the runner boundary and pacing spike ran and found — one runner in a worker thread and a web worker, held calls, stepping, commits, kills, missing externs — read before building the session, the runner or the runtime's paced run
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, spike]
---

# Spike 1: the runner boundary and pacing

Scratch: `/private/tmp/claude-501/s/135030569812/scratchpad/spike-1/`, `$S` below.

## 1. Verdict per question

| # | Verdict |
| --- | --- |
| 1 One runner, both environments | **Held.** One bundled file ran in both; the scenario logs are identical but for timings and the text of a failed import. The port and the address schemes differ (§3.5) |
| 2 `connect`, `publish`, `commands`, `hold` | **Held.** `connect` ran before any start, and a throw in it was reported at load. `importedHostModule` drops the `playground` export today |
| 3 Three ways to answer | **Held** for value, `Err` and crash. **Must change:** a value that doesn't fit the type also panics, so the session must check it first; a delegated call names `main` as its instance, not the context |
| 4 Pacing | **Must change.** A `Driving` with one new hook does it; an injected `Clock` alone doesn't. All starts of a run must share **one world**, which the host API can't do today. "Exactly one timer" must read "one instance's timers of one instant" |
| 5 Commit event | **Must change:** `HostReports` has none. Added in the patch. Bookkeeping commits do show, and can be told apart (§3.4) |
| 6 Kill | **Held.** No message came after a kill and nothing was found left over. Chrome keeps the looping thread for about 2 s after `terminate()`. "No message for N seconds" is **not** a busy signal; a ping is |
| 7 Missing sync extern | **Held:** known at load, from the build interface. `ista run` finds it only at the start. `cli/hosts/program-hosts.ts` can't run without a disk as it is |

## 2. What was run

| Command | Shows |
| --- | --- |
| `bash $S/build.sh; node $S/bundle.mjs` | programs built by the released CLI; runner and session bundled from the patched copy |
| `node $S/node.mjs` → `$S/out/node.txt` | all scenarios (`$S/scenarios.mjs`) on a worker thread |
| `node $S/browser.mjs` → `$S/out/browser.txt` | the same scenarios, session in the page, headless Chrome 148 |
| `node $S/browser-kill.mjs` | how long Chrome keeps a killed looping worker |
| `node --expose-gc $S/leaks.mjs` | 60 looping runners killed in a row (Node) |
| `node $S/probe/public.mjs` | what the unpatched public API gives |
| `node $S/probe/address-node.mjs`, `node $S/browser-address.mjs` | which addresses load |
| `bash $S/probe/run-missing.sh`, `node $S/probe/cli-in-browser.mjs` | `ista run` with nothing implemented; what the CLI's host loading imports |

**Paused.** Two answers given in the order 2, 1, then steps:

```text
held 2,1; next answer #2; events since: 0
stepped; next answer #1
```

The clock moved to 50 h, past two timers due at 48 h:

```text
now 50h; next timer leave-sara@48h
stepped; next answer #4        (sara's reminder ran, and mail answered it: held)
stepped; next timer leave-reza@48h
```

**Playing.** With no open call the clock jumped by itself to 1 h, then 2 h. With a held call open it
stood still. Moved by hand, the timers of 3 h and 4 h fired in order.

**A held call answered:**

| Answer | `main` | Contexts |
| --- | --- | --- |
| `Ok` / `Err` | `"ok ada"` / `"err no name"`: it goes on | go on |
| a value of the wrong shape | panics: `The host gave what doesn't fit: … _type: missing` | as for a crash |
| crash | panics: `The host's … rejected: the network is down` | stop at their last save: no timer pending, other open calls withdrawn |

The crash of a *delegated* call (`askManager`) panicked `main` too, since `main` serves the jobs.

**The public API runs a joined context twice.** Each `start` makes a world of its own over the store.
With `waits` and `joins` both on the context `sleeper`, unpatched:

```text
log sleeper 3600000n woke
log sleeper 3600000n woke
```

In the patch's single world it woke once and both starts finished. `activate` has a world of its own as
well (`host/entries/activation.ts`), so `app.call` would diverge the same way **[inferred]**.

**Existing tests on the patched copy** (quick tier of `src/runtime`, `src/live`, `src/hosting`): 570
passed, 3 failed. One timed out at Vitest's default 5 s and passed with 60 s. Two
(`release-forms.sweep`) can't import `@istalang/ista` from the copy, which has no install of its own; they
were not run otherwise. The copy typechecks but for that same import.

## 3. What the contract must say

Full types as run: `$S/repo/src/playground/protocol.ts`.

### 3.1 Session → runner

```ts
type Json = string; // canonical text (definition/formats/codec.ts): exact integers, one text per value
type Outcome = { kind: 'value'; json: Json } | { kind: 'crash'; message: string };

type Ask =
  // Turns of the program: numbered, applied one at a time, each only once nothing is ready.
  | { n: number; kind: 'load'; program: string; hosts: { host: string; url: string }[]; now: bigint }
  | { n: number; kind: 'start'; name: string; function: string; arguments: Json }
  | { n: number; kind: 'call'; id: string; context: string; function: string; arguments: Json }
  | { n: number; kind: 'settle'; call: number; outcome: Outcome }
  | { n: number; kind: 'fire'; instance: string; at: bigint; now: bigint }
  | { n: number; kind: 'time'; now: bigint }
  | { n: number; kind: 'serve' }                                 // see 3.6
  // Answered at once, no turn of the program.
  | { kind: 'command'; standIn: string; command: unknown }
  | { kind: 'ping' };
```

An `Err` is a value: `{"_type":"Err","error":{"code":…,"message":…}}`.

### 3.2 Runner → session

```ts
type Told =
  | { kind: 'loaded'; standIns: StandIn[]; unanswered: string[]; refusals: string[] }
  | { kind: 'published'; standIn: string; state: unknown }
  | { kind: 'needsPerson'; standIn: string; open: boolean }
  | { kind: 'called'; call: number; key: string; arguments: Json; instance: string;
      delegatedBy?: string; trace: string; by?: string; waits: boolean }
  | { kind: 'held' | 'withdrawn'; call: number }
  | { kind: 'described'; call: number; words: { title?; result?; answeredBy? } }
  | { kind: 'answered'; call: number; outcome: Outcome }         // by its module; not yet let through
  | { kind: 'committed'; … }                                     // 3.4
  | { kind: 'logged'; records } | { kind: 'panicked'; instance; message; trace }
  | { kind: 'ended'; start: string; end }                        // one start, not the run
  | { kind: 'failed'; message: string }                          // the runner's own failure
  | { kind: 'quiet'; after: number; timers: { instance; live: boolean; at: bigint }[]; running: string[] }
  | { kind: 'pong' };
```

- **`withdrawn` is needed:** the program lets go of a call (a lost `select`, a panic), and its row must go.
- **`unanswered` or `refusals` non-empty** refuses every start.

### 3.3 Pacing

- **Every answer takes one path.** A module's result is told as `answered` and waits in the session's
  queue, as a person's does. Only `settle` lets it through. So the held queue has one owner.
- **"Nothing else can happen"** is `quiet` with `after` equal to the last numbered ask, and no open call and
  no `needsPerson`. Without `after`, a `quiet` already on its way was taken for the answer to a later ask:
  the first run of the scenarios failed on exactly that.
- **Any open call stops the clock's jump,** held or in progress in its module, which may still answer.
- **The next step** is the first held answer, else `timers[0]`. The runtime gives the order: earliest
  first, and at one instant contexts before live code (§15.1).
- **One timer step is one instance's timers of one instant.** They settle as one event (spec §15.2);
  splitting them could decide a `select` as no real run would.
- **`fire` carries `at` and `now`.** A late timer fires with the clock at the present, so time never goes
  back for the program. When playing past several, the session sets `now` to each in turn.
- **A synchronous call can't be held:** it passes while paused and is only recorded.

### 3.4 Commits

```ts
interface Commit extends Inspection {   // state, waitingAt
  instance: string; lineage: readonly string[]; time: bigint;
  ran: readonly string[];               // modules whose async calls ran in the segment
  callers: readonly ('program' | 'jobs' | 'host')[];
}
```

- One answer to `reza` gave four commits, one of them the person's.
- **The rule used:** a commit is the person's when it ended the instance, or something other than the job
  loop called in, or code outside `/std/` ran. `ran` alone misses a plain `ista fn` called into a context
  (`poke`), which has no async call.
- `waitingAt` still lists the std's own waits beside the person's.
- **Missing:** a context's parent. `lineage` is only for spawned instances and is empty for one `main` began.

### 3.5 Where the two environments differ

| | Worker thread | Web worker |
| --- | --- | --- |
| Port | `parentPort`, got by `process.getBuiltinModule` | the global scope |
| Program by address | `file:`, `data:`; **not** `blob:` | `http:`, `blob:`, `data:` |
| Host module | a file; a `.ts` one loaded as it is | must be bundled JavaScript **[inferred]** |
| Store | `memoryStore()` | the same |

- `ista build`'s module imports `@istalang/ista/live` by name. The runner was given a module importing nothing,
  `export default [tables, code]`, with the externs' keys and `async` beside it.
- A new worker loads each host module anew in both, so stand-ins start clean.

### 3.6 Rules the design must settle

- **Contexts with no start running.** When `main` returned while a context waited, the context stopped: no
  timer was left. With `serve` (the runner holds a runtime open) it went on. The same goes for a context
  begun by a host's call. But with `serve` from the start, the runner's loop makes the delegated calls, and a
  crash then failed the runner's own drive instead of `main`. Suggested: serve only when a run has a host's
  call and no live start; that mix was not run.
- **"Unless live code awaited it" is wider than it reads.** A context whose `once` call `main` still held, not
  awaiting it, panicked `main` as well. Only a call let go of left the run going.
- **Busy** is a ping unanswered for N seconds. An idle runner is silent too: 0.9 s of idling read as not
  busy, a loop as busy. A long synchronous stand-in would read as busy as well **[inferred]**.

## 4. Changes the toolchain needs

Patch: `$S/toolchain.diff` (runtime part about 220 added lines; the rest is the throwaway session and runner).

| File | What | Lines |
| --- | --- | --- |
| `runtime/host/world-driving.ts` | `Driving.admit`: called when nothing is ready, in place of waiting on host and clock | 10 |
| `runtime/host/entries/paced-run.ts` (new) | one world for all starts and context calls; ends each start by itself | 95 |
| `runtime/host/durable-world.ts` | `timers()` in firing order; `fireOf(instance, at)` | 32 |
| `runtime/host/binding.ts`, `instances/commits.ts`, `run/executions/executions.ts`, `instances/resident.ts` | `HostReports.committed` with `ran` and `callers` | 54 |
| `runtime/host/entries/programs.ts` | a live run's logs told as they happen; today they come only with its end | 9 |
| `runtime/host/boundary/host-natives.ts`, `run/run.ts`, `run/capabilities.ts`, `natives/run-capabilities.ts` | `HostCall.trace()` and `delegatedBy` | 17 |
| `runtime/host/live-runs/index.ts` | which live run a panic is of | 3 |

- **`delegatedBy` is a hack in the patch:** it finds the frame named `/std/runtime._runJob` and reads its
  second register, so it needs debug names. The real one should have the job loop say whose job it runs.
- **`trace()` holds the person's line:** for `askManager`, `/pkg/leave.requestLeave.lambda (/pkg/leave:23:34)`
  is the second frame. "Nearest line of the person's code" is the first frame that isn't the extern
  itself, `/std/` or a library.
- **`HostResolver` has no way to crash** a call; the runner rejects a promise instead, and must wait a
  microtask before driving on. A `fail(message)` would be cleaner.
- **Host loading must move below the CLI (question 7).** `importedHostModule`, `externsTogether` and
  `mountedExterns` import no Node built-in already. `program-hosts.ts` reaches `fs`, `path` and `url`, and
  writes its errors to the CLI's environment. Move the composition out: input is a list of
  `{ host, url, copy }` and the held packages, output is externs, playgrounds and problems as data. Finding
  the files (`hostFileOf`) stays with the project and the disk.
- **`ista run` finds a missing extern** in `requireNatives` (`runtime/run/externs.ts`), as the run is made:
  `No native implements …`, exit 1. It names async ones too, which a playground holds instead.

## 5. Costs measured

| What | Value |
| --- | --- |
| Runner bundle, minified | 868 KB, 266 KB gzip; `avsc` is in it, with `buffer` and `util` shims |
| `leave` as a debug module | 540 KB |
| New runner until `loaded` | 37–59 ms (Node), 35–45 ms (Chrome, local server) |
| Kill of a looping runner, Node | median 1.7 ms, longest 21.7 ms of 60 |
| Kill, Chrome | `terminate()` returns at once; the worker was gone between 1.6 and 2.0 s later |
| Memory over 60 kills, Node | 88, 89, 90 MB after 20, 40, 60; no handles left; 1 ms of CPU in the next second |
| Page beside a looping runner | 47 timer ticks of 16 ms in 1 s: not blocked |

Memory in the browser was not measured; after the 2 s no worker target was left.

## 6. Failed attempts

- **Clock and wrapped externs only, no patch** (`probe/public.mjs`): the timers can be held, but every timer due at the
  released time fires at once, across instances, and a second start runs contexts twice.
- **`ran` alone to spot bookkeeping:** misses plain functions (§3.4).
- **`blob:` in a worker thread:** `Only URLs with a scheme in: file, data, and node are supported`.

**Not covered:** a clock that follows real time (it began at 0 and moved only by jumps, steps or by hand);
the waits of `main` (spike 5); hidden-tab throttling; Firefox and Safari; `ista test`.

## 7. Reuse and quality notes

- `Host` (`src/hosting/host.ts`) is the other host loop, one activation at a time. A paced run is a third
  way to drive a program, beside it and `deployed`. Building it should ask whether `deployed.start` becomes a
  paced run with a default `admit`, so one way is left.
- `runtime/program.ts` shows how to stay off `createRuntime`: `EntryWorlds` with `onlyProgram`. The runner
  did the same, so no emitter is in its bundle (one codegen module, the calling convention).
- `live/standalone.ts` (`externsOf`) and `cli/hosts/program-hosts.ts` both load a list of host modules and
  join them. The runner was a third copy; the move in §4 should leave one.
- `StartRun.logs` and `HostReports.logs` are two channels for logs, by kind of code.
- `importedHostModule` should return `playground` with the externs; the spike imported the module twice.
