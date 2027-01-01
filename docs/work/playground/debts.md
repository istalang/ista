---
description: debts the playground task made or found that are still open, by the phase that pays each — read before closing a phase or the task
owner: toolchain
status: active
applies_to: playground base
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, debts]
---

# Debts

Open ones alone: a paid line is deleted, not ticked. Grouped by the phase of `plan.md` that pays each.

## Found, no phase's yet

- [ ] Under a broad run `playground/web/examples/example-picker.test.tsx` once left an unhandled rejection (`Canceled`, monaco's clipboard service on a dispatched event), failing the run with every test green; alone it passes. Found by P14, in a file it did not touch.
- [ ] `playground/frame/code/code-looked.test.tsx`, "stands a wait inside a library, looked back at, on its own line, the library shown": failed once in a broad run of 116 files (the marks were not the same object after a clock's tick), passes alone and in three runs of `playground/frame`. Timing under load, untouched by P19 (found by P19).
