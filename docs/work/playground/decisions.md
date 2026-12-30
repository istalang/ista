---
description: decisions the lead made for the human on autopilot in the playground task — read to review or overrule them
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, decisions]
---

# Decisions made for the human

Autopilot from 2026-12-31. One section per decision; the first five were proposed in `plan.md`
("Decided for the lines that needed the human") before autopilot and stand unless overruled.

## A stand-in's own plumbing call is no stop

- **Question:** does a stand-in's own call (`connect`) stop a paused run stepping by calls?
- **Decided:** no.
- **Why:** it is no line of the program; you asked that library points be jumped over by default.
- **Alternatives:** a stop like any call; a setting.
- **Shows in:** P5a.

## What a start returned is shown larger than a variable

- **Question:** how much of a start's result is recorded?
- **Decided:** up to ten times a variable's limits.
- **Why:** it is the run's answer, read once, and one value per run.
- **Alternatives:** a variable's limits (results cut short); no limit (a record of any size).
- **Shows in:** P4a.

## `a future` and `Runtime` stay as the page words them

- **Question:** should these values be shown with more than their kind?
- **Decided:** no; the debt line is closed.
- **Why:** the record knows no more, and telling more costs every run.
- **Alternatives:** record a future's state and a runtime's program.

## The library's own tables stay listed only without a schema

- **Question:** should the database panel list the ORM's own tables beside a declared schema?
- **Decided:** no; the line is closed.
- **Why:** a program's schema is what its author looks for; the others are noise there.
- **Alternatives:** always list them; a toggle.

## A call of a function a context holds stays untold

- **Question:** should such a call appear in the record?
- **Decided:** no; the line is closed.
- **Why:** it is the runtime's own call, not one the program wrote.
- **Alternatives:** tell it as a library call.

## P1c reaches three files outside its list

- **Question:** P1c's dev asked to (1) convert the two other users of `LastKept`
  (`statement-record.ts`, `future-causes.ts`), (2) put the one reload of a page of another version in
  `playground/main.tsx`, (3) drop `Runner {link, loaded}` so a run holds its link.
- **Decided:** yes to all three.
- **Why:** each is the phase's own debt paid whole (one `LastKept`, no second copy), a few lines, in
  files no other phase of wave 1 owns.
- **Alternatives:** leave (1) to P4b in wave 3, with two copies standing until then.
- **Shows in:** P1c's report.

## A formatter bug found by chance goes to the tracker

- **Question:** P4a's run hit a rare failure of the formatter's random property, on code the task
  doesn't touch; where does it go?
- **Decided:** `docs/work/tracker.md` B977, with its seed; not fixed here.
- **Why:** as with B975 and B976, which you moved there: a bug the task neither made nor needs.
- **Alternatives:** fix it in this task; a `todo.md` proposal.
