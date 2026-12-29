---
description: third and last round of engineering feedback on the playground UI design — the short list of texts and states still to correct; where the canvas and this list disagree, implementers follow this list
owner: toolchain
status: active
applies_to: playground UI design, canvas version 1798560299
last_updated: 2026-12-29
tags: [playground, ux, feedback]
---

# Playground UI design: engineering feedback, round 3 (final)

The canvas is ready to build from: 41 artboards, 32 of them for now, the example text exact, the
two run states as agreed, and every artboard we asked for is there. What follows is small and
does not hold the build up. **Until the canvas is corrected, implementers follow this list where
the two disagree.**

## 1. One rule: a run that ended is ended

A crashed call ends the run (round 2, §1.1). From there the page behaves exactly as after Stop:
panels show what they last held, and the next start, by "Run main" or from Start, begins clean.
*Why:* the stand-ins (database, mail, inbox) end with the run. Carrying the saved contexts on
over an empty database would show a state that can never really happen.

So please change, on the crashed artboard:
- "Run main carries them on" → the next start begins clean, as after Stop.
- With that, "Never went off" and "Never answered" are true as drawn.
- "Each context is at its last save" stays, as a fact about what was saved, without a promise.

## 2. Texts that are not true

1. **The endless loop** does not compile as written. Use `while true: ()`.
2. **Clock:** "moves only when you move it" → "moves when you move it, or by itself while
   playing". *Why:* Play moves it.
3. **"main cannot start":** drop the advice "or declare it `extern live async fn`". *Why:* the
   line that calls it would have to change too; the true advice is "nothing answers it".
4. **Calls:** `notify` and `managerOf` are listed under "This program" while the caption says
   "under the library that answers it". They belong under Mail and people.
5. **Paused:** "Nothing has arrived since you paused" still shows right after Forward let an
   answer through.
6. **Stopped and crashed:** the Pause section still says "Answers pass as they come."
7. **One form for a choice value:** Blocks shows `Ok, with "sent"`; Calls and the List block
   print `Ok{"sent"}`. Either, but one.
8. **Mail tab while its stand-in failed** says "Later" instead of the stand-in's error.

## 3. Artboards to bring back, stacked where possible

1. **`main` selected** in the debugger: "awaits, not saved", its variables, its replay.
2. **A library line on the call stack.**
3. **The answer form's other two modes:** fail as expected, and crash.
4. **Empty states** of To answer, Calls and Logs, and Start as it first opens, stacked on their
   panels' artboards. Round 2 asked to stack them, not to drop them.
5. **A timer "due, held"** while paused.

## 4. Ours, with the build

The example with a database, the three other picker programs (Order, Rollout, A timer), the
final keys, and the editor's token names.
