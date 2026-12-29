---
description: debts the playground task made or found, each a line ticked when paid — read before closing a phase or the task
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, debts]
---

# Debts

- [ ] Found by P1d, older than the task: `.vscode/extensions/ista/package.json` ends without a newline, so `biome ci` (`npm run lint`) fails on it, on main too. `biome format --write` on that file fixes it.
- [ ] Found by P1d's review, to pay in P2a/P2b: the page outputs' file names and formats (`importmap.json`, `react-exports.json`, `classes.txt`) have their only home in `playground/page-outputs.ts`, which `ista dev` (`src/cli/commands/dev/`) cannot import, so the reader would state them a second time. Give names and shapes one home in the package (an export the workspace imports), written by P2a and read by P2b.
- [ ] Found by P1d's review, the lead's: `contracts.md` §1 "Build order" says the workspace's output "is copied under `dist/playground/`"; P1d builds straight into it (no copy). Amend the line.
