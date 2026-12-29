---
description: what the compiler, runtime and host API already allow for a playground (in-browser compile and run, pausing, resolving externs by hand, inspection, time), what is missing and where each seam is — read before choosing a playground design
status: active
last_updated: 2026-12-29
tags: [playground, research, runtime, browser, stepping, externs]
---

# Runtime control for a playground: what exists, what is missing

Paths are from the repo root, at commit `0960a86ece`. Each claim is marked where it matters:
**[ran]** a throwaway probe did it, **[read]** from code or docs, **[inferred]** a conclusion nobody ran.

The probes lived outside the repo (session scratchpad): a bundle of `src/` made with the repo's rolldown for
`platform: 'browser'`, run in Node, and the main one also in Chrome 159, on a page and in a module worker.

## 0. Summary table

| Wanted | Today | Missing |
| --- | --- | --- |
| Compile in a browser | works, no source change **[ran]** | a public entry; `buffer`/`util` shims |
| Diagnostics, hover, completion in a worker | works at language-service level **[ran]** | a public entry; a protocol or editor adapter |
| Run in a browser | works **[ran]**; `live`, `host`, `runtime` are public | nothing essential |
| Pause at timers | works by passing a `Clock` **[ran]** | nothing |
| Resolve async externs by hand | works by passing `externs` **[ran]** | nothing |
| Resolve sync externs by hand | not possible in place | worker blocking, or abort and replay |
| Observe every commit | works by wrapping the store **[ran]** | a commit event; batching hides it under `activate` |
| Pause at every commit | not possible: draining is synchronous | a pacing seam in the world loop |
| Go back to an earlier commit | works by loading an old snapshot **[ran]** | nothing essential |
| Statement trace | works with one instrumented line in codegen **[ran, patched bundle]** | an emit option, a statement table |
| Read locals while suspended | raw data is in the snapshot **[ran]** | a decoder, and register-to-name data |
| Form for an extern's result | JSON Schema from the interface **[ran]** | nothing; it is compile-time data, not runtime |
| Local dev server | not found | a new CLI command |

## 1. Compiling in a browser

**The compiler core has no Node built-in.** A search of non-test files for `node:` imports finds none in
`src/compiler`, `src/stdlib`, `src/runtime`, `src/codegen`, `src/formatter`, `src/editor/language-service`,
`src/live` (but a bench) or `src/hosting`.

**Loading is a seam.** `buildProgram(options, previous)` in `src/compiler/program/program.ts` takes `roots`
and `loaders`; "the core does no I/O and imposes no path syntax". A root is
`{ id, label, read: () => text }`.

**The std needs no file system.** `src/stdlib/std-sources.ts` imports each `.ista` file as text, "so loading a
std module never touches a file system". `stdEnvironment()` (`src/stdlib/stdlib-loader.ts`) gives loaders,
roles and literals.

**Compile-time evaluation is needed too.** `ProgramOptions.sideRunner` is required.
`sideProgramRunner(stdNatives)` (`src/runtime/host/side-program.ts`) runs in process and works in a browser.
It uses `new Function`.

### What blocks a browser

- `src/project/`: `project.ts`, `sources.ts`, `project-files.ts`, `file-loader.ts`, `toolchain-files.ts` and
  others import `node:fs`, `node:path`, `node:url`. `ProjectFiles` is a seam for texts, but `loadProject`
  still reaches Node: `toolchain-files.ts` runs `fileURLToPath(new URL('../../', import.meta.url))` at load,
  and `toolchainVersion()` reads `package.json`. A one-package playground can skip `src/project` whole. One
  with packages, a manifest or vendored code can't without work.
- `src/codegen/build/built-module.ts` imports `@swc/core` (native), for `releaseModule`. It isn't needed:
  use `emitProgram` or `compiledInProcess`.
- `avsc` needs `buffer` and `util`. `src/live/browser-bundle.test.ts` pins these as the only two built-ins to
  shim for both `live` and the host runtime. `examples/vite.config.ts` (`browserConfig`) shows the aliases and
  the `process.env.NODE_DEBUG` define.
- In-process code uses `new Function` (`src/runtime/run/compiled/in-process.ts`), so a page's CSP must allow
  `unsafe-eval`. `website/public/_headers` sets no CSP today.

### Measured **[ran]**

A bundle of checker, lowering, optimizer, codegen, std, runtime, hover and completion:

- 2.51 MB minified, 766 KB gzip, 637 KB brotli; no `node:` import left.
- Chrome page, 14-line program: first check 504 ms, recheck after an edit 23 ms, compile 546 ms.
  Module worker: 486, 20 and 485 ms. One run each, on the dev Mac.

### Existing in-browser compile

Not found. What runs in browsers today is prebuilt: the FormBuilder and hosted-app examples, and the tea timer
(`website/src/content/docs/how-to/browser.md`), all after `ista build`. The website compiles and highlights at
build time through `@istalang/ista/documentation`, whose entry imports `src/project`, so it is Node only.

### Language service

- `Workspace` (`src/editor/language-service/workspace.ts`) takes a `ProgramLoader`; "this layer does no I/O and
  knows no protocol". `diagnosticsOf`, `hoverAt(program, module, offset)` and
  `completionsAt(program, module, offset)` ran in Chrome through a loader of about five lines **[ran]**.
- Signature help, inlay hints, semantic tokens, rename and quick fixes are in the same layer **[read]**.
- `src/editor/lsp/` is Node bound: `server.ts` imports `vscode-languageserver/node`, and `project-loader.ts`,
  `locations.ts` and `served-projects.ts` import Node built-ins. For a local playground, `ista lsp` over a
  socket would serve; it speaks stdio only today.
- None of this is exported. `package.json` `exports` has no compiler or language-service subpath.

## 2. Running in a browser

| Entry | Offers |
| --- | --- |
| `@istalang/ista/live` (`src/live/program.ts`) | `program(tables, code)` gives `{ starts, start(), compiled }`. `start({ function, arguments, name, externs, clock, seed, budget })` runs one live run and settles as `finished`, `failed` or `unsettled`, with `logs` and `panics` |
| `@istalang/ista/runtime` (`src/runtime/host/index.ts`) | `createRuntime({ natives, clock, seed, store, reports, budget })` gives `deploy`, `inspect`, `retry`, `terminate`, `programOf`, `committedBy`. A deployed program has `start` and `activate` |
| `@istalang/ista/host` (`src/hosting/host.ts`) | `Host`: turns per instance (`turns.ts`), wakes for timers and awaited ends (`wakes.ts`), `begin`, `call`, `activate`, `where`, `frozen`, `retry`, `end`, and a `ran(instance, activation, program)` callback |

- **Emitted code** is the body of `function(rt)`. A built module embeds it; in process it goes through
  `new Function('rt', body)`. Every run instantiates it over itself.
- **`deploy` takes either** an `EncodedDefinition` or a `WorldProgram` (`{ tables, hash, keys?, code }`). So a
  playground can supply its own, instrumented code through the public API **[ran]**.
- **`live`'s store is fixed:** `deployedStart` in `src/runtime/program.ts` makes a `memoryStore()` nobody can
  reach. A playground that shows commits must use `createRuntime`, not `live`.
- **A store** (`InstanceStore`, `src/runtime/store.ts`) has seven synchronous functions over bytes and text:
  Definitions and legends by program hash, snapshots by instance name. `memoryStore()` is the in-memory one.

## 3. Execution model and control points

| Term | Meaning | Where |
| --- | --- | --- |
| Run | one instance's or live run's objects, ready queue, timers and instantiated code | `src/runtime/run/run.ts` |
| World | where runs meet, one per host call that runs code | `src/runtime/host/durable-world.ts` |
| Turn (arrival) | one thing reaching a run from outside: an answer, an end, a host's filling | `run/instances/arrivals.ts` |
| Segment | an ista instance's code from what wakes it to its commit; every ista `await` commits, resolved or not | spec §14 |
| Wake | what starts a segment: a call, a spawn, a due timer, another instance's end | `Resident.feed`, `Resident.wake` |
| Activation | a host runs one instance until all of it waits, then writes one batch | `host/entries/activation.ts` |

`src/hosting/turns.ts` uses "turn" for something else: a host serializing activations.

**Live code has no segments.** It waits in memory and never commits. Its step is "its stretch between two waits".
A newcomer's program has both kinds: `main` is live, durable work is ista.

### Pausing from await to await

The loop is `runUntil(world, done, driving)` in `src/runtime/host/world-driving.ts`: `world.drain(done)`, then wait
on the clock or the host, then `world.fireDue`.

- **Awaits on time or the host pause by themselves**, if the playground holds the clock and the resolvers **[ran]**.
- **Other awaits don't.** `drain` is synchronous and runs segment after segment while anything is ready: an await
  already resolved, `runtime.commit()`, messages between instances. The probe saw two commits of `order` before
  its first timer.
- **The smallest runtime change [inferred]:** let the driver stop after each commit. `DurableWorld.#advanced`
  commits one resident at a time, and `drain(done)` already takes a predicate, but checks it only between passes
  over all residents. A `Driving` hook awaited between commits would do. Small, but in the core loop, and
  `Driving` isn't reachable from the host API.
- **With no runtime change:** record each commit by wrapping `store.writeSnapshots`, then let the reader scrub.
  This works for `start`, where every commit is written at once. Under `activate` a `Batch` store holds commits
  back and writes the last snapshot per instance, so the steps between are lost.
- **Going back [ran]:** an old snapshot put into a fresh `memoryStore()` and activated went on from there, to
  the program's next delay. Snapshots keep the seed and draws, so randomness repeats. Extern effects don't rewind.

### Line by line

**Data that exists**

- The Definition keeps `spans` per instruction, start and end (`src/definition/tables/functions.ts`), and
  optimization keeps them in step (`docs/arch/optimizer.md`).
- `ProgramDebug` (`src/codegen/program-debug.ts`) maps each emitted line to `[entry, instruction, calling]`, and
  each instruction to a source offset. It drops the span's end. Release builds have none.
- "One instruction per line" holds in emitted code.

**Not found**

- Source maps for Ista. Tracker F34 asks for them, "derived from the module's line → span table". tsdown's
  `sourcemap: true` covers the toolchain's own TypeScript only.
- A step hook, breakpoint support or an interpreter ("There is no interpreter", `docs/arch/runtime.md`).

**Options**

| Option | Cost | Limits |
| --- | --- | --- |
| Source maps (F34) | medium per tracker | stepping happens in the browser's DevTools, not in our page |
| Instrumented code: a call before each instruction | small in codegen | record and replay, unless a worker blocks |
| The same, pausing for real | adds a worker blocked with `Atomics.wait` | needs `SharedArrayBuffer`, so COOP and COEP headers |
| An interpreter over the Definition | large | a second backend to keep equal |

**Instrumentation was proven [ran].** `emitEntry` in `src/codegen/entry.ts` already prefixes statements to
instruction lines for fuel (`${spending(units)} ${text}`). Patching that one line in the bundle to also call a
hook with the instruction and its registers gave a trace of `/pkg/main`, with values:

```text
/pkg/main.buy:8  total += i * rate()    regs=["4242",0,…]
/pkg/main.buy:9  await time.delay(1h)   regs=["4242",5,…]
```

The program finished as it does without it. The raw trace is noisy: releases and loop bookkeeping jump back to
declaration lines (`let total = 0` shows again each pass), and `rate()` shows its wrapper. A usable stepper needs a
marker of statement starts, which only lowering or the syntax tree knows.

A segment is synchronous, and a fuel budget bounds it, so recording one whole and playing it back slowly looks the
same to a reader. The exception is a sync extern the reader wants to answer mid-segment.

## 4. Externs, natives and host calls

**Declared** as `extern fn`, `extern live async fn` or `extern name: Type`. **Bound** by key, such as
`/pkg/main.charge(String, Int)`, in a `HostExterns` object. Each start and activation gives its own. `ista run`
loads them from the manifest's `Program.hosts` or `--host` (`src/cli/hosts/program-hosts.ts`), and checks them with
`importedHostModule` (`src/runtime/host/boundary/host-modules.ts`), which has no Node built-in.

**Every host extern can be intercepted [ran].** List the keys with `heldHostExterns(definition)`
(`src/definition/analysis/host-externs.ts`) and bind a function to each. A missing one is refused before anything
runs. A generic `Proxy` won't do: `hostNatives` reads `Object.entries(host)`.

What a person can do depends on the kind:

| Kind | By hand |
| --- | --- |
| `extern live async fn` | yes: `call.resolver()` gives `resolve`, `tryResolve`, `onCancel`. Delay is waiting to call it |
| An error from one | reject the promise, which **panics** the caller. A typed failure is a `resolve` with the `Err` the declared result allows |
| Sync `extern fn`, constants | must answer within the call |

- The page must keep each resolver: one collected unresolved panics the run (`FinalizationRegistry`).
- For a sync extern: answers set beforehand, blocking a worker, or abort and replay. The last is **[inferred]**: an
  extern that throws makes `activate` reject with nothing saved, so a page could ask, then activate again with the
  answer kept by `HostCall.effect`. That key is `undefined` in live code.
- **Ista code never awaits a host extern directly.** It delegates a job: `await runtime.delegate charge(…)`, and
  `charge` runs as live code. So one line of a newcomer's code shows as a parked wait at waypoint `job`, a job
  served by a loop, and an extern call. The page must join these. `HostCall` says `instance`, `program`, `effect`
  and `resolver`, but no source location and no job number.
- Std externs (`/std/time.now()`, `/std/random…`) can't be replaced through `externs`: `withHost` refuses them as
  `reservedName`. Time and seed come through `clock` and `seed`.

### Types for a form

- **At runtime:** little. Run tables keep only an extern's `key`. A Definition's extern adds
  `host.declaredType`, a type as text.
- **At compile time: all of it [ran].** `compileProgram(program, entry, { describe: { constants: [] } })` gives
  `described.interfaceOf(undefined)`, whose `externs` list `key`, `mark`, `async`, `location`, named `parameters`
  and `result`, each with a structured type and a **JSON Schema**. Named types are in `types.read` and
  `types.write`. For `charge` the result's schema was `{"type":"boolean"}`. `starts` has the same, so a form can
  pick a function and its arguments too. `ista build --interface` writes the same data.
- A declared (hand-written) codec has the schema `{}`, so its form falls back to raw JSON.

## 5. Inspection and time

### The host API

- `inspect(name)` gives `{ state, waitingAt }` from the last commit, and runs nothing. It worked while the program
  was running **[ran]**. `state` is `ready`, `waiting` (`until`, `watching`), `finished`, `panicked` or `terminated`.
- `waitingAt` has a waypoint and a location text. It also lists the std's own waits: the probe got
  `/std/runtime:323:26` (the job loop) beside `/pkg/main:9:5`, so a page must filter.
- `retry` and `terminate` take only panicked instances. Nothing stops a healthy one through the API.
- **Live runs can't be inspected:** they are in no store. A page sees their extern calls, logs and end.

### What a snapshot holds

`src/runtime/host/instances/snapshot/format.ts`, version 14, JSON text:

- each execution's function, `parkedAt` and kept registers; cells, futures and what waits on them;
- timers with due times, watched instances, ready work, running calls, context constants, seed and draws;
- status, with a panic's message and trace. Inbox contents are there as ordinary objects of the std's `Inbox`.

**Locals are readable, with work.** In the probe `card` and `total` were plain values in the frame. But:

- only registers the code still needs are kept, so a variable no longer used is gone;
- names aren't stored. A `park`'s `keeps` names each by its place in normalized code (`@49-54`, `@18-30#given`),
  which the compiler could turn into a name (`src/compiler/lowering/functions/code/keep-keys.ts`). No such table
  is made today;
- structs hold fields by position and values name types by number, so a decoder needs the Definition's tables. None
  exists for people to read; `snapshotFormat` isn't exported and its shape is internal.

### Time

- The clock is injectable everywhere (`Clock`: `now`, `until`). `ManualClock` jumps to any time waited for, so
  timers fire at once.
- The probe's own `Clock`, which held each `until` until released, gave a "skip to the next timer" button's
  behaviour: two one-hour delays fired one at a time **[ran]**.
- `activate(name, { now })` fires what is due by a given time without a clock.
- In ista code `now()` is the segment's start; in live code it is the clock.

## 6. The CLI today

`src/cli/cli.ts` lists `add`, `build`, `check`, `fmt`, `init`, `lsp`, `remove`, `run`, `test`, `update`, `vendor`,
`verify`.

- **`ista run [entry] [-- args]`**: compiles in process, runs `main` as a live run on real time over a memory
  store or `--store <dir>`, and prints the outcome as JSON. Logs go to the error stream. It isn't interactive.
- **`ista build [entry] --out <file>`**: writes one ES module. `--start`, `--release`, `--standalone`,
  `--interface`, `--const`.
- **Watch, dev, serve or HTTP: not found.** The nearest are `npm run examples` (Vite, for this repo) and the
  website's `astro dev`.
- A new command is one module in `src/cli/commands/` and a line in `commands`; heavy imports go inside the action.
  A local playground can reuse `compiledEntry` and `hostExternsOf`, so a dev's real host modules could answer some
  externs and the person the rest **[inferred]**. Those hosts run in Node, so then the program does too, and the
  page talks to it over a socket.

## 7. Quality issues and missing seams

1. **No in-memory front door.** `src/documentation/checking.ts` (`diagnosed`), the test kits and
   `src/cli/compile-entry.ts` each assemble `buildProgram`, `stdEnvironment`, a side runner and `stdBase`. A
   playground would be one more. One "program from texts" entry, exported, should serve them.
2. **`documentation` ties pure work to disk.** `highlight` and `checkExamples` need no file, but their entry
   imports `src/project`, so a browser can't use them.
3. **No commit event.** `HostReports` tells of logs and unheard panics only. Wrapping the store works, but
   `activate` hides the commits between.
4. **Pacing is private.** `Driving` has the right shape for a pause, but no host call takes one.
5. **`waitingAt` loses data.** `parkedAt` in `host/entries/standing.ts` computes the frame, with its function's
   name, and `waitingAt` drops it. Location is text a page must parse, and std waits aren't marked.
6. **Debug information lacks** span ends, variable names and statement starts.
7. **Browser shims are repeated** in `examples/vite.config.ts` and the browser how-to, and a website playground
   would add a third. The cause is `avsc`, which only Definition bytes need.
8. **`deploy` of a Definition always writes its bytes and compiles it itself.** Passing a `WorldProgram` avoids both.

## 8. Cost by design

| Design | Runtime or compiler change | Main work |
| --- | --- | --- |
| Hosted page: edit, run, answer async externs, skip time | none; exports only | UI, worker, editor adapter |
| The same, with a scrubbable list of commits | none (store wrapper, `start`) | snapshot decoder |
| True pause at each commit | small, core loop | public option and tests |
| Statement trace, recorded then replayed | small emit option, plus a statement and name table | trace UI, noise filter |
| True statement pause, or sync externs by hand | as above | blocked worker, COOP and COEP on the site |
| Local, from a project folder, with real hosts | new CLI command and server | transport, file watching |

The hosted page and the local command can share the UI and the worker protocol, if the local one only serves files
and texts and the program still runs in the page. Using real host modules breaks that.

## Not verified

- Firefox and Safari; phones; memory use; larger programs.
- `Atomics.wait` pausing, and abort-and-replay for sync externs.
- Packages with dependencies in a browser.
- Instrumented code's slowdown, and the instrumented build in a browser (it ran in Node only).
