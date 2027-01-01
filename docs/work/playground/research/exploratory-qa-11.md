---
description: check by hand of P12 (the timeline's filter by path) against its Done-when list, with its edge cases, and recheck of the three things left on P10 and P11 — two defects of what the timeline draws with steps and causes, two questions for the lead; read before closing P12
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 11: the timeline's filter

**Verdict: changes.** The button, the tree and the choice are as designed, and the three things left on
P10 and P11 are fixed. Two wrong in what the timeline draws (W1, W2): the two risks P12's report names,
both seen.

Tested at e226948c6a in Playwright's Chromium, 1440 px wide unless said: the site's page, the shop on
4100, and projects of my own under `ista dev`. Screenshots are in
`/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-12/`.

## Wrong

**W1. In a long run, awaits of the person's own code vanish from the timeline.**
- A package linked at `/mono/shared-1.x`, and a program that awaits it before and after a loop:

```ista
# x/pause.ista, in the linked package
from '/std/time' import * as time

live async fn pause(n: Int) -> Int:
  const m = n + 1
  await time.delay(1m)
  m
```

```ista
# the program
from '/std/log' import * as log
from '/mono/shared-1.x/x/pause' import pause

live async fn main() -> Int:
  log.info("one")
  const a = await pause(1)
  log.info("two")
  const b = await pause(a)
  log.info("three")
  let sum = 0
  for i in 0..60000:
    sum += i
  const c = await pause(b)
  log.info("four")
  sum + c
```

- Observed: with `0..10` there are three awaits, at 02:28, 02:29 and 02:30, then the return. With
  `0..60000` only the last await is left: the first two, and their two minutes, have no column.
- Expected: all three, as `main` ran a line of its own before each. Ticking `/mono` brings them back.
  `long60000`

**W2. While a program plays, waits in hidden code show and close again.**
- The shop with only `/pkg` ticked, Run main.
- Observed: 23 awaits inside the library (`begin`, `create table …`, `commit`) each stand on `main`'s
  row for 14 to 224 ms and go. The timeline's width jumps with them, from 276 to 444 px and back,
  several times in the first second. Every run of the shop does it.
- Expected: "no step of a hidden path is on the timeline" (`plan.md`, P12). Leave request, whose waits
  are its own, doesn't do it.

## For the lead to rule on

- **The person's own lines in a library's job are not on the timeline.** The shop's transaction block,
  `purchase.ista:28` to 60, runs in the library's `attempt`, whose lane is hidden. With `/pkg` ticked,
  the arrow keys go from line 27 to 62. Step into does enter the block, and then the lane
  `attempt(main, ...)` appears with every wait of the library in it. The plan asks for no lane, and
  also for one answer for the steps and the drawing. Here the two pull apart. `block`
- **Steps inside a hidden path.** Stopped at a breakpoint in the hidden `connections.ista`, or having
  unticked `/lib` while standing in it, Step over, into, out and back walk the hidden lines, and into
  goes on into `/std`'s `json.ista`. `docs/arch/playground.md` allows it where the place stood on is
  hidden. The plan says the steps pass over hidden paths, with no such exception.

## What holds, against the Done-when list

- **The button and its card:** left of the slider, opening upwards, right edges aligned. Escape and a
  press outside close it. Both checkboxes are gone. In sight at 1440, 1024, 800, 700, 390 and 360 px,
  and in a window 420 px high, where the tree scrolls.
- **The tree's top items are the project's own:** `/pkg`, `/lib` and `/std` for the shop; `/pkg` and
  `/std` for Leave; `/pkg`, `/mono`, `/net` and `/std` for a project linking `/mono/shared-1.x` and
  `/net/router`. Four folders deep opens as one does.
- **Ticks:** a path takes everything under it along. A part shown is a dash, up to its top item, and a
  press on it shows all. At first `/pkg` alone is ticked, and all are closed.
- **The label:** `/pkg`, `/pkg, /lib` with only one file of `/lib` ticked, and `Nothing`. With nothing
  ticked, the row selected still stands, as documented.
- **Steps from the person's code** pass over hidden paths: over, into, back and Next context.
- **A breakpoint in a hidden path stops,** and the page shows its line, stack and variables.
- **Hidden lanes are gone, with no gap,** once the run is over: the shop has 49 places, where all paths
  shown give 57608.
- **Kept across a reload:** the paths, and Hide returned, which still works and leaves the label alone.

## The three left on P10 and P11

- **"Nothing was written"** is gone after a save, and after "Load the disk's".
- **The two dots:** changed since the last build is now an amber ring, unsaved a white dot. `dots`
- **Enter** in the start dialog starts the function, or marks the fields that are wrong.

## Rough

- A package linked by a linked package stands under an item called `router:`, beside `router`. Ticking
  `router` leaves it unticked. `odd-tree`
- `/pkg` lists `package` and `package-lock`, which the program runs nothing of.

## Not reached

- Other browsers, touch and a screen reader. No test suite was run and no test written.

## Root cause

**"Did it run a shown line?" is asked of an answer that is not always there** (W1, W2). `isHiddenWork`
(`playground/frame/timeline/model/rows-shown.ts`) hides a stretch when the session's `places` say it
began no shown line. Before that answer comes, the stretch is drawn (W2). Once the record has let the
steps go, the answer is "none" for a stretch that did run some (W1). Whether a stretch began a shown line
is known as it runs: told with its moment, by path, it would need neither a later question nor the
steps.
