---
description: debts the playground task makes or finds, each paid or decided before the task is done
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, debts]
---

# Debts

- [ ] `package.json` and `.vscode/extensions/ista/package.json` end without a newline as committed on main, so `npm run lint` fails on both (`File content differs from formatting output`); found in P1b, older than the task.
- [x] `--public-consts` probes every public constant by walking it, and `used.use` marks it used before the walk decides it can't be exported (`description.ts` `exportedConstants`): a discarded one stays in the build with all it reaches, and its diagnostics count as the build's. Decide exportability before using it, or un-use what is dropped; found in P1b review.
- [ ] A commit tells one fact twice: `Commit.state` (`until`, `watching`, from the snapshot) and `Commit.waits` (timers and instances, from the run). Pick one source for a host that hears commits; found in P1b review.
