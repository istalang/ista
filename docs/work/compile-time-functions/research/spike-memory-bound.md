---
description: spike of bounding a side run by the heap its process really uses, checked every N fuel units — what it stops, what it costs, what it misses; read before deciding how P7 bounds a run's memory
owner: p7 dev
status: active
applies_to: ista
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [research, runtime, fuel, memory]
---

# Spike: a run bounded by the heap it really uses

Scratch only, on P7 at `ab66f59ddd`. `Fuel` hands its budget out N units at a time; each time one runs out it reads
`process.memoryUsage().heapUsed`, and ends the run when the heap grew more than 512 MB since the step started. The check
rides the compare compiled code already makes (`--fuel.left < 0`), so it adds nothing per unit. A switch turned the
by-size fuel charges P7 built off. Each case is a manifest run on the default 50M fuel, in a process with a 2 GB heap.
Load was high throughout: trust outcomes and memory over times.

## What it stops

| case | check only, N = 10,000 | check only, N = 1,000 | by-size charges + check, N = 10,000 |
|---|---|---|---|
| string joined then read (QA's) | stopped, heap grew 1,104 MB | stopped, 518 MB | stopped, 1,070 MB |
| 125 KB Ints kept (`big + n`) | stopped, 598 MB | stopped, 537 MB | stopped, 598 MB |
| list pushed | stopped, 567 MB | stopped, 576 MB | stopped, 545 MB |
| map grown | stopped, 552 MB | stopped, 559 MB | stopped, 573 MB |
| array doubled by a spread | **not checked once**: V8's own array limit after 12.8 s (5970) | the same, 12.0 s | out of fuel in 0.95 s |
| one Int squared without end | not checked: V8's BigInt limit after 4.6 s (5970) | the same | the same |

- It stops what fuel can't price: the joined string and the big Ints. No process died.
- **It only looks when fuel is spent.** Work that allocates much for few units passes between two looks: the doubling
  spread spends a unit a turn without its by-size charge, so it was never looked at; the joined string overshot the
  512 MB limit to 1.1 GB at N = 10,000. How far one stretch of N units can overshoot is what the by-size charges bound.

## What it costs

- A look: 0.8 to 1.3 µs on a small heap, 3 to 25 µs on one of 0.5 GB and more.
- Budgeted loops, three rounds each, whole manifest read (about 0.2 s of it compiling):

  | | no check | N = 10,000 | N = 1,000 |
  |---|---|---|---|
  | Int loop, 20M turns | 391, 415, 405 ms | 413, 403, 413 ms | 430, 428, 432 ms |
  | 3M arrays built and dropped | 729, 802, 749 ms | 754, 745, 739 ms | 805, 777, 813 ms |

  N = 10,000 is within noise; N = 1,000 is about 5%. An unbudgeted run (a hosted program with no budget, the benchmarks)
  never looks, so it costs nothing there.

## False positives

- Garbage the run made and V8 hasn't collected counts as growth. The two garbage loops (3M arrays, 2M strings, all
  dropped) peaked at 14 to 27 MB against the 512 MB limit: young garbage is collected fast. Garbage that reaches the old
  generation would count longer; not met here, and not ruled out.
- The verdict depends on the collector's timing, so the point a run stops at is not the same on every run. Fuel's is.

## In the language server

- A side run is one synchronous call, so nothing else allocates while it runs: growth since its start is its own.
- The limit must be the smaller of a fixed one and what the process has left (`v8.getHeapStatistics().heap_size_limit`
  less what is used): a server already at 3.5 GB of 4 dies on 512 MB more.
- The runtime has no Node built-in: the reading is a seam the composition root gives the runner, as it gives natives.

## Which by-size charges it would make unneeded

- **None can go on its strength alone.** Without them the spread case is never looked at, and overshoot between looks is
  unbounded.
- With the charges kept, the check adds exactly the two cases fuel doesn't price: strings joined then read, and big
  Ints. Both then end as an error instead of a crash, and the Int debt closes.
- The charges that exist only to make a unit stand for bytes (a value's record at six, a map entry at thirteen, a
  native's result) could go back to one unit each if the check is trusted for the bound and something else bounds
  overshoot: a look also where one operation makes something large (a spread, a join, an Int result over a size), which
  costs a length compare there. Not built in the spike.

## Options seen

1. Charges as built, plus the check every 10,000 units in side runs: sound against everything tried, about 1% cost,
   5970 by a limit of the host. Two mechanisms, and a stopping point that isn't deterministic.
2. The check alone with a look at large allocations, the by-size weights dropped back to a unit: one mechanism for
   memory, fuel back to counting work. Needs the large-allocation looks designed and probed; not spiked.
3. No check: the string and Int cases stay exceptions.

Patch and probe: `/private/tmp/claude-501/s/585419229655/scratchpad/spike-memory-bound.patch`,
`/private/tmp/claude-501/s/585419229655/scratchpad/p7-spike.slow.test.ts` (throwaway).
