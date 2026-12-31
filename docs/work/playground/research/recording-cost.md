---
description: what a recording build costs a CPU-bound program, measured on the merged branch — read before changing the recorder, the runner's fold or the record's bounds
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [playground, recording, performance]
---

# Recording cost in a tight loop

Medians of 7 runs after 1 warmup, N = 3,000,000 iterations, Node 26.9.0, load average about 5.
Plain `node` against a fresh `dist`, one process per case. In-process cases: `compileProgram` with
`recording` off or on, then `paceLive` with `sited: true`. Session cases: `builtFromWorkspace` and
`Session`, timed from `start` to the run's `ended`.

| Case | sync ms | ratio | iter/s | delay ms | ratio | iter/s |
|---|---|---|---|---|---|---|
| Plain build | 736 | 1.00 | 4.08M | 1018 | 1.00 | 2.95M |
| Recording build, no listener | 886 | 1.20 | 3.39M | 1247 | 1.23 | 2.41M |
| Recording build, no-op listener | 1032 | 1.40 | 2.91M | 1449 | 1.42 | 2.07M |
| Recording build + `toldRecord` (runner fold), no session | 2115 | 2.87 | 1.42M | 2993 | 2.94 | 1.00M |
| Session + runner in the same thread (`structuredClone`) | 2346 | 3.19 | 1.28M | 3132 | 3.08 | 0.96M |
| Session + `threadRunner` (worker) | 1850 | 2.51 | 1.62M | 2492 | 2.45 | 1.20M |

Events per run: 12.0M (sync), 15.0M (delay); steps: 6.0M, 9.0M. In the same-thread session 10
messages reach the session for sync (9 `recordStands`, 512 events), 14 for delay.

Programs: `sync` is `let sum = 0; for i in 0..3000000: sum = (sum + i * 7) % 1000003`; `delay` adds
`if i % 1000000 == 999999: await time.delay(1ms)` in the loop. Every run returned 315.

CPU profile, sync, share of samples (fold in-process / worker runner thread): other runtime 35.0 /
23.4; GC 15.9 / 14.2; `protocol/stream-steps.ts` (`heard`, `applyFollowing`, `#drop`) 15.6 / 11.8;
compiled program 10.5 / 13.1; `recording/recorder.ts` and `recording.ts` 9.9 / 4.4;
`recording/shown.ts` 2.6 / 6.0; `runner/told-record.ts` 5.2 / 2.9; `postMessage` – / 2.5; idle
0.1 / 16.3.

Not measured: a browser web worker; a plain build inside a worker thread (the worker ratio is
against a main-thread baseline); why the worker beats the in-process fold.

## At the close (2026-12-31), every phase merged, against main 0960a86ece

A plain build with no observer, instructions per unit, medians of 7 (P4a's scripts and method, the trees copied by `git archive`, run from `src/`; a control is main against its own copy).

| unit | main | branch | difference | control | limit |
|---|---|---|---|---|---|
| native call, session 1 | 4955 | 4932 | −0.46% | −1.84% | +0.3% |
| native call, session 2 | 4973 | 4948 | −0.50% | −0.21% | +0.3% |
| native call, session 3 | 4985 | 4961 | −0.49% | −0.70% | +0.3% |
| await on a timer, session 1 | 646,753 | 650,657 | +0.60% | −0.10% | +0.7% |
| await on a timer, session 2 | 648,288 | 650,232 | +0.30% | −0.18% | +0.7% |
| plain async await | 183,840 | 184,276 | +0.24% | +0.08% | +0.7% |

All inside their limits. The native call's control is noisier than its limit; the branch read below main in all three sessions. A commit's cost was not measured (its control differs by more than any limit, `decisions.md`).
