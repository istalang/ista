---
description: spike of running side programs in a worker thread with a memory limit, behind the same synchronous runner seam — what it stops, what crosses, what it costs, what a browser gets; read before deciding how P7 bounds a side run's memory
owner: p7 dev
status: active
applies_to: ista
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [research, runtime, side-programs, memory, worker]
---

# Spike: side programs in a worker with a memory limit

Scratch only, on P7 at `714ba24070` (fuel charges and the heap look as built). The CLI run from source
(`node --import scripts/ista-text-hook.ts src/cli/main.ts`), its side runner swapped by a switch for a worker-backed one
of the same `SideProgramRunner` seam. Load was high: trust outcomes over times.

## Shape

- **Three threads.** The main thread; a supervisor worker; the runner worker, started with
  `resourceLimits: { maxOldGenerationSizeMb: 512 }`, holding the runtime and the std's natives.
- **The caller stays synchronous**: it posts the side program, blocks in `Atomics.wait` on a shared flag, then takes the
  answer with `receiveMessageOnPort`. No change to the checker or to the seam.
- **Why a supervisor**: a blocked main thread hears no `error` or `exit` event, so it can't see the runner die. The
  supervisor, whose loop is free, hears `ERR_WORKER_OUT_OF_MEMORY`, answers for the dead run and wakes the main thread.
- **One persistent runner, respawned after a death.** In each runaway case the constant after the failed one computed
  on a fresh runner in the same command.
- 110 lines in all (`runner-worker.ts` 12, `supervisor.ts` 45, `worker-runner.ts` 42).

## What crosses

- In: the side program, its Definition and start keys, by structured clone, as lowering makes it. No change needed.
- Out: each start's `LiveEnd`, its value included. Values are plain objects and `Int`s; they crossed as they are, and
  every constant read back as before (the 60 tables' 180 runs gave no diagnostic).
- **No call back into the compiler**: a side run takes its program and gives its ends; it refuses the clock, the log and
  a host's externs already.
- What a runner keeps between runs lives in the worker: P2's written functions would be kept there, and "a snapshot let
  go of lets go of what it kept" becomes a message to it. Not built here.

## What it stops

`ista check`, the main process at a 2 GB heap, the runner at 512 MB, default fuel:

| case | ends as | whole command |
|---|---|---|
| long joined string read and kept | 5970, worker out of memory | 0.7 s in the runner's round trips |
| 125 KB Ints kept | 5970 | 1.2 s |
| **16 MB Ints kept** (bursting inside one stretch) | 5970 | 1.8 s |
| array doubled by a spread | 5972, by its fuel | 0.6 s |
| list of empty arrays | 5972, by its fuel | 1.8 s |

- The 16 MB case through the heap look as built: the toolchain dies (`FATAL ERROR … heap out of memory`).
- The limit is the same on every run and is the engine's own, so nothing a run does between two looks escapes it. The
  exact operation it dies at still varies with the collector; its outcome doesn't.
- The by-size fuel charges still do their part: what they price ends in milliseconds by fuel, with a trace, rather than
  after filling 512 MB.

## What it costs

- **Starting the two workers: 160 to 205 ms**, from source, where the runner loads the runtime and the std file by file.
  From the build it would be less (the runner's load in process measured 36 ms earlier); not measured. Paid once by
  every command that runs any side program, a manifest's call included (today such a command pays 31 to 60 ms).
- **Crossing: about 15 ms a run**, unoptimized. The 60 tables' check, 180 runs, two rounds:

  | | time in runs | round trips |
  |---|---|---|
  | in process | 6.3 s, 5.3 s | the same |
  | worker | 6.9 s, 6.0 s | 9.8 s, 8.4 s |

  So about 2.4 to 2.9 s more on that check. It is two hops and a clone of each Definition each way; a direct port from
  the main thread to the runner halves the hops. Not optimized here.
- A language server keeps the runner for its life: its memory, and one more thread.
- The build needs the worker's file as an entry of its own.

## A browser

- No worker memory limit exists there, and a page's main thread may not block in `Atomics.wait`.
- So a browser host composes the in-process runner, as today: fuel and its by-size charges bound what they price, and
  nothing bounds a joined string or a large `Int` but the tab.
- The heap look is no better there: no portable reading of the heap exists (`performance.memory` is Chrome's alone).
- Either design leaves a browser with fuel only; the seam is where the two hosts differ, nothing above it.

## Against the heap look

| | heap look (built) | adaptive heap look (proposed) | worker with a limit |
|---|---|---|---|
| steady growth of unpriced values | stops only if a stretch fits in what is left | stops | stops |
| a burst inside one stretch | toolchain dies | can die | stops |
| the limit | 512 MB or half of what is left, by the collector's timing | the same | the engine's, fixed |
| cost a command | none measurable | ~8 looks | 160 to 205 ms from source |
| cost a run | none | none | ~15 ms unoptimized |
| code | `heap-growth.ts`, the `ProcessHeap` seam, three composition roots | the same and a control loop | a runner, a supervisor, a build entry; the heap look and its seam deleted |

Patch: `/private/tmp/claude-501/s/585419229655/scratchpad/spike-worker-runner.patch` (throwaway).
