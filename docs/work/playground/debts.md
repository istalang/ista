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

- [x] `.vscode/extensions/ista/package.json` ends with no newline on main, so `biome ci` (`npm run lint`) fails on it before the layer check runs; found by P1a and P1d, neither's change.
- [ ] The shipped declarations don't typecheck for a consumer with `skipLibCheck: false`: TS1170 on the computed key `[-Infinity]` of a zod enum in `dist/definition/tables/types.d.ts`, `dist/definition/tables/index.d.ts` and `dist/definition/run/run-tables.d.ts`, reached from `@istalang/ista/runtime` already, and from `/compiler` through `dist/compiler/lowering/tables/folding/unfolded.d.ts` too; found by P1a's QA, not its change.
- [ ] Found by P1d's review, to pay in P1c (`contracts.md` §1): the page outputs' file names and formats (`importmap.json`, `react-exports.json`, `classes.txt`) have their only home in `playground/page-outputs.ts`, which `ista dev` (`src/cli/commands/dev/`) cannot import, so the reader would state them a second time. Give names and shapes one home in the package (an export the workspace imports).
- [x] Found by P1d's review, the lead's: `contracts.md` §1 "Build order" said the workspace's output "is copied under `dist/playground/`"; P1d builds straight into it (no copy). The line is amended.
