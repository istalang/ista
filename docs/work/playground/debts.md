---
description: debts the playground task made or found that are still open, by the phase that pays each — read before closing a phase or the task
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, debts]
---

# Debts

Open ones alone: a paid line is deleted, not ticked. Grouped by the phase of `plan.md` that pays each.

## P9

- [ ] P9's QA, not small: a panic of a job that no start of the session serves ends the run as a failure of the runner (`how: 'failed'`, "The runner failed: Error: Panic: boom" with a JS stack), not as the program's panic. The serving run named `playground` (`PacedRun.serve`, for a context started by hand, or after the start that served it ended) is no start: its panic leaves `PacedRun.fire` and `drive` unowned (`#startOf` finds none), and `RunEnd`'s `panicked` names a `start`. The job itself is told `failed` with its message. Paying it means a run end that names a job or a context as what panicked, in the runner's protocol, the session and the page's words. Repro: `ista async fn order(): await runtime.delegate bad()` with `bad` panicking after a timer, `order` started by hand (`jobs-ran.test.ts`, "fails alike in a context started by hand", whose `run.end` is `failed`).
