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

## Filed by the merge review

- [x] The same popover wiring in `timeline/clock/clock-menu.tsx` and `timeline/filter/paths-filter.tsx`: one `CardDialog` beside `CardMenu`.
- [x] Six hand-styled icon buttons (explorer, row menu, tabs, start dialog, Logs, breakpoints), phone sizes differing: one over `TippedButton`; decide whether `view/page/`'s widgets belong to the kit.
- [x] The explorer's library sections fold by their own code: the kit's `Section` with `startsFolded`.
- Folders depending on each other: `frame/code/tabs.tsx` with `places/main/`; `timeline/seek.ts` (`rankOf`, `columnOf`) with `timeline/model/`.
- `session/builds.ts` holds how a start begins (`startKind`): a module of its own in `session/run/`.
- `Steps` ends inclusive in `history/stretches.ts` and exclusive in `session/run/places-stepped.ts`: one meaning.
- "Is this path inside that folder" is spelled three ways in `src/cli/commands/dev/` (`project-edits.ts`, `watched-folders.ts`, `playground-server.ts`).
- [x] `projectModule` (`playground/editor/breakpoints/project-breakpoints.ts`) restates `projectModuleId`.
- The plural is still spelled by hand in `cli/report.ts`, the packages' commands and the checker's diagnostics, beside `foundation/text/counted.ts`; `stdExtension` doubles `sourceExtension`.
- The Database plug-in reads a column's facts twice (`tables-listed.ts` `kindWords`, `schema-diagram.tsx` `kindOf`).
- ORM example tests take `src/playground` by path and test the timeline's model from the example.
- A panel that fails to bundle is bundled again every 2 s with nothing moved (`dev/panels.ts` `changed`).
- `DiskEdits` bases an edit on the disk's raw text in `#rebase`, against its own banner (byte order mark, line ends).
- The kit imports React, which `package.json` declares nowhere: an optional peer dependency.
- `@istalang/ista/playground/testing/run` publishes the repository's own test kits; `@istalang/ista/language-service` has no importer: decide what of the new exports is public.
