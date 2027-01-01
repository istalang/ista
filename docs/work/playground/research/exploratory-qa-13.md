---
description: recheck by hand of P13 (steps within a line) after the fixes of round 12, and a look over what the merge review's fixes changed on the page — one wrong left, the timeline's bar naming another line than the one marked; read before closing P13
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 13: steps within a line again, and the merge review's fixes

**Verdict: P12 approve, P13 changes.** One wrong is left: round 12's W1 is fixed in the call stack and not in
the timeline's bar. Everything else asked for is fixed.

Tested at 617ae63c02 in Playwright's Chromium: the site's page, a copy of the shop under `ista dev`, and the
examples' page opened. `dist` was built again at 10:30:42, while I tested; W1 was repeated after that on a
fresh page and a restarted server. Screenshots are in
`/private/tmp/claude-501/s/141799798138/scratchpad/qa13-shots/`.

## Wrong (P13)

**W1. Looking back, the timeline's bar names another line than the one marked.**

```ista
fn bar(n: Int) -> Int:
  n + 1

fn add(a: Int, b: Int) -> Int:
  a + b

live async fn main() -> Int:
  const sum = add(
    bar(1)
    bar(2)
  )
  sum
```

- Build, Run main, then the timeline's line to its start (Home).
- Observed: the editor marks `bar(1)` on line 9 and the call stack says `main.ista:9`; the bar says
  "main, line 8, step 2", and the slider says line 8 to a screen reader. `w1`
- The shop: `insert(` is marked on line 31, the bar says `purchase.ista:29`. `shop-w1`
- Expected: line 9, and 31. "A frame in a statement of several lines says the line of the call it stands on, in
  the editor, the timeline's bar and the call stack alike" (`decisions.md`).

## Round 12, rechecked

- **B1 fixed.** Into on `runtime.delegate { … }` lands on the block's first step, also where the block is on
  one line, and back returns the same way. In the shop, into on `db.transaction {` lands on `insert(…)`,
  line 31, and goes on through the block.
- **Ruling 1 holds.** Into on `runtime.once("s") { … }` enters the block's first step and selects its context,
  both in a live run stopped at a breakpoint and looking back.
- **Ruling 2 holds.** A breakpoint pressed beside line 28 or 30 of a call `add(` begun on 27 stays there and
  stops there once. Beside the closing `)` it goes to the next statement. With 27 and 28 both set, the run
  stops once.

## What else changed since 7935bb937d

- **Values** of several statements on one line all show: `a = 1`, `b = 2`, `c = 2`.
- **Clock menu and filter** open in sight at 1440, 390 and 360 px. Escape shuts the clock's and gives the
  focus back to its button; a press outside shuts the filter's.
- **The start dialog** starts on Enter, and says what is wrong beside the field.
- **Files:** new, new folder, rename, and delete with its question. Library files open. Reset asks first.
- **`ista dev`:** a save writes the file and the badge says the build is behind; the disk's text put back is
  taken.
- **Phone width:** stepping and its marks work, and no page scrolls sideways at 390 or 360 px.

## Rough

- The start dialog opens with the focus on the dialog, not its first field, so typing at once goes nowhere. I
  didn't check whether that is new.
- On a phone width the top bar has no Reset and no theme button. They are hidden there on purpose, by a rule
  older than this round.

## Not reached

- The changes with nothing to see on the page: a host module that ends its thread, a panel that throws, a
  connection cut, SQLite's numbers, the format versions. An answer given to a call wasn't tried again.
- Other browsers, touch and a screen reader. No test suite was run and no test written.

## Root cause

**The line is made right where a frame is said, and not where a step is.** `standingAt` is applied to a frame's
site (`frameSite`, `src/playground/session/record/named.ts`), which the call stack and a stop read. Looking
back at a step, the page reads `standStoodOn(ran).site` (`playground/frame/code/code-looked.ts`), a stand's own
site, still on its statement's line; the editor marks by its `words`, the bar prints its `line`. The new
test compares the words with the stack, never with what the bar says.
