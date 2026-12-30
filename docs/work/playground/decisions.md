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
