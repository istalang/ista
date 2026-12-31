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

## P5b


## P2c

- [ ] P2c wave 4 review: the shop's two slow tests (`examples/orm/page/shop-example.slow.test.ts`, `shop-stacks.slow.test.ts`) still take about 33 s each under vitest, whose `prepareStackTrace` decodes the program's megabyte `data:` address at every stack read (measured by P2c, `reports/p2c.md` REOPENED 3, with two ways out). The product's half is paid (`textModuleAddress`).

## P6

- [ ] P5b's review, for the tracker (the lead's ruling: left as it is): a run has no bound on the statement record over all its streams. Each start and context keeps up to 10,000 steps of the person's and 100,000 of the libraries' (`stepsKeptUnlessSaid`, `src/playground/session/run/run-kept.ts`), about 48 MB full, on each side of the runner, so many contexts that each run tens of thousands of library lines add up. The ORM shop's one context keeps 11,160. A bound over the run would let the oldest library steps of any stream go first.
- [ ] P9's review, widening the line above: each attempt of a job is a stream of its own now, with its own window on each side of the runner (`src/playground/runner/told-record.ts` `streams`, `Recordings.#streams`), none let go of before the run ends. A job's steps used to share its start's one window, so a run's record now grows with the jobs it delegates, not with its starts and contexts alone. The same bound over the run pays both.
- [ ] Final QA (`research/exploratory-qa-4.md` § Rough), R1: the first breakpoint pressed in a library's file, in the web, shows nothing for about 4 s, then its dot.
- [ ] P5b, seen three times under load: `src/cli/commands/dev/dev-playground.test.ts` ("is built with nothing else touched", another case each time) takes 0.6 s or its whole 20 s, and passes alone: a build is waited for that never comes, as if the watch missed a change. May be what once kept `ista dev`'s page 30 s without Run main. Not looked into.
- [ ] Found by P8a, older than it: `website/src/playground/page.nightly.test.ts`, "leaves Rollout's deploy to the person…" is flaky. It timed out waiting for the count 1 of calls to answer after Run main in P8a's run and in one on the task branch at 7611ad4f39, and passed in QA's run of P8a.

## Waves 5 and 6 read whole (quality reviewer, `353745acae..904efd55d1`)

A second witness: check each against the code before paying it. The first two are to pay before the task closes.

- [ ] After wave 6, same run: `examples/orm/page/page.nightly.test.ts`, "shows the shop on a database…" failed once beside the ten other files ("Waited for the panel Databases to be listed"), and passes alone.
- [ ] The task branch fails `npx biome ci` with 8 errors in six files of the reopenings (`places.test.tsx`, `edge.tsx`, `pace-words.ts` and its test, `side-row.tsx`, `panels/calls/calls.test.tsx`). P6.
