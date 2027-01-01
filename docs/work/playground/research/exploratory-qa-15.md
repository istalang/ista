---
description: round 15 by hand of P17 (Step back into), P18 (toolbar words, clock, bottom panel's key), P19 (no place that changes nothing) and the three findings of round 14, with three things wrong — read before closing them
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, qa]
---

# Exploratory QA, round 15

| Phase | Verdict |
|---|---|
| P14 · round 14's W2, hidden context drawn | **approve**, fixed |
| P16 · round 14's W1, lane tied to the wrong parent | **approve**, fixed |
| P17 · Step back into, and round 14's W3 | **changes** (W1, W2); W3 is fixed |
| P18 · Toolbar words, clock, bottom panel's key | **approve** |
| P19 · No place that changes nothing | **changes** (W3) |

Begun on d2c0953d7. `dist` was rebuilt at 18:07 for b808a3f28, during the round. W1 and W3 were repeated on fresh pages after that; W2 was not. A "place n" below is the n-th stop of the timeline's arrows, from Home.

## Wrong

### W1 · P17: Step back into a context that ended can jump forward to the end of the run, with no line marked

Required: it goes to the last place inside what returned; for another context, it "lands on the last line it ran" (`decisions.md`).

On the site, run:

```ista
from '/std/runtime' import * as runtime
from '/std/time' import * as time

ista async fn leaf(n: Int) -> Int:
  await time.delay(1s)
  n

live async fn main() -> Int:
  const a = await runtime.once("a") leaf(1)
  const b = a * 2
  b
```

Focus the timeline's slider, press Home, then the right arrow six times, to stand on line 10 (place 7 of 8). Press Step back into.

- Observed: the page goes to the newest place, 8 of 8. `leaf(1)` is selected, no line is marked, the bar says "The program is over", and over, into, out and To the end are off.
- Expected: line 6, `n`, in `leaf(1)` (place 5).
- The same from place 6, and where a breakpoint had stopped the run. With `leaf` having no `delay`, it is right.
- Also in the examples: Order and Rollout, from `main`'s end, mark no line. Leave request is right, its contexts ending in a callee.

### W2 · P17: Step back into a job, then Step over, does not come back

Required: after Step back into from P onto Q, Step out (or Step over at Q's end) comes back to P. `decisions.md` keeps this for a job. It also goes to the *last* place inside.

Order, answered to its end:

1. Stand at place 7, line 14, "answered: charge".
2. Step back into: place 5, "awaiting charge". The job's last place is 6, "returned".
3. Step out is off. Step over goes to line 17 (place 8).

- Expected: 2 stands at place 6, and the step after it comes back to line 14.
- The same at each delegated call of Order, Rollout and Leave request.
- `reports/p17.md` says the lead accepted "the line stood on or the one before it". This is the line after it, so neither reading covers it.
- A job with lines of its own: Step out goes to the job's end, not back to the awaiting line. A plain call comes back right.

### W3 · P19: two places in a row in the ORM shop show the same

Required: no two consecutive places equal in line and words, lane, variables, call stack and what is awaited, "the ORM shop included".

Run the shop to its end, `/pkg` alone shown, Debugger open. Places 21 and 22 of 58, `purchase.ista:72`.

- Observed: both mark `it.name in names`, in `demo()`, with the same variables (`names`, `it: Row`), the same call stack of 12 frames and the same waits. Only the bar differs: "step 5940", "step 8106". The right arrow and Step into each go from one to the other.
- Expected: one place, or something shown that tells them apart.

## For the lead to rule

1. **Step back enters a returned job.** From the line after a delegated call (Order, line 17), Step back stands inside the job, as Step back into does. Step over passes the job whole. `docs/arch/playground.md` says back enters it; P17 calls Step back the opposite of Step over. With Step back into there, should Step back pass it?
2. **A wait inside a job.** In a job that awaits a `delay` while its context waits elsewhere, "awaiting timer" and "answered: timer" are two places with the same code and Debugger: a job has no row in Contexts. They differ in what is awaited, but only the bar and the playhead say so.

## Rough

- With `/pkg/lib` hidden, Step back at the first line of a context that hidden code began is enabled, stays, and says "This is the first line it ran." The line that began it is hidden, so there is nowhere to go.
- There too, Step back from the first line of a shown job selects its hidden context, whose waits are then drawn and stood on by the arrows.
- Step back remembers the last step taken even after the person moved away by the arrows and came back to the same place: it then undoes that step, where a fresh page goes elsewhere (Leave request, place 31).
- At a context's end Step over and Step out are enabled and stay. Ruled left as built.

## What holds

- **Round 14:** `deep(1)` is tied to and listed under `child(1)`, both ways; with the folder hidden, the marks and the slider's count stay the same at all 22 places; at a run's first place Step back and Step back into are off; a context's first place goes back to the line that began it, in that lane.
- **Step back into:** first of the buttons, its icon Step into's turned over, in the bar and the Debugger's head; its tooltip says ⌘F11 on a Mac, and the key works. Off exactly where Step back is, at every place tried. Where nothing returned it is Step back. Into plain calls, nested calls, blocks a library calls, jobs, and contexts that end in a callee.
- **Step, then Step back:** back at the same place from every place of Order, the folders program and round 14's own: 108 steps, none wrong.
- **Arrows:** no two equal places in Leave request, Order, Rollout, the timer, two small programs of mine; one pair in the shop (W3).
- **P19's situations:** a delegated call has two places, awaiting and returned; a save is no place of its own; `[await sara, await reza]` keeps two.
- **P18:** the bar says the action alone ("awaiting askManager"); with no run the clock is off and no time is drawn (site, 4102); Control+` closes and opens the bottom panel on the site, from the editor too, in `ista dev` and on 4102.
- **Look:** both themes at full width, light at 390 px: seven buttons of 44 px on one line, no sideways scroll.

## Not tried

Dark at 390 px. Other browsers, touch, a screen reader. Ctrl+F11 off a Mac. Step back into while the run is really live: the one breakpoint tried had let the run go on to its end. Step back into from the shop's places 48 to 58. A record that dropped its steps. The shop on 4100, which is shared; my own copy was driven. No test suite was run and no test written.

## Root causes

- **W1:** `isStanding` (`playground/view/pace/controls/stepping.ts`) takes a context's last place, come to from a later one, to be "the present". For a context that is over that is wrong: the present is the run's end, where it stands on no line. The rule already leaves out a job that is over, for this very reason; an ended context is the same case.
- **W2:** Step back into lands on the last *stand* of a lane, while its last *place* is its return (`#returnedAt`, `places-stepped.ts`, by `#standOf`). A job that is one call left to a host has one stand, so the return is never reached. Two notions of "last" are in use.
- **W3:** the property compares recorded values (`placesShown`), the person sees the panel's words. Either the recorded values of these two differ in something the panel does not draw, or the sweep does not meet this pair; I did not find out which.
