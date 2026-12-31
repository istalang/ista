---
description: recheck by hand of the seventh exploratory test's five defects and of jobs drawn in lanes, with the new scale slider — all five fixed, the lanes as designed, two defects of the slider with steps and causes; read before closing P9
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 8: lanes and the scale

**Verdict: changes.** W1 to W5 of `exploratory-qa-7.md` are fixed and the lanes are as designed. The
scale slider, new here, has two wrong.

Tested at b967329bf4, the lanes' names and W1 again at f572eb0a5e, in Playwright's Chromium, 1440 px wide unless said. Screenshots are in
`/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-8/`.

## The seventh test's entries

| Entry | Now |
| --- | --- |
| W1 Step back jumps to the end | fixed: Pair, 69 goes to 64 and 71 to 67, each the job's last line; 58 goes to 6 and 60 to 10, over a job the line come to began |
| W2 Step back enters a job of the call gone over | fixed: the shop, 144 and 143 go to 61 |
| W3 a job's panic "called by main" | fixed: "risky panicked, called by one: the job broke." |
| W4 "before its first line" | fixed: in Leave, all 73 places name a line, a job's its `delegate`'s |
| W5 a job's future "no answer yet" | fixed: "answered" |
| Step over on `await b` | fixed as ruled: 59 goes to 69, the next line. Step into still enters the job |

## The lanes, against design-next.md § A job's work

- **Whose:** each job is under its context, indented. The context's row has its own stretches alone.
- **One line** from a job's beginning to its end, its stops on it.
- **Apart and reused:** a context of five jobs, at most three alive at once, has three lanes. The jobs
  of lines 10, 11 and 14, one after another, share one. `many`
- **Named** by the function the job runs, as a context is (tested at f572eb0a5e, the pages rebuilt
  since): `work, one`, `step, 9`, `risky, 2`, `askManager, sara`. The title is "Delegated at
  main.ista:15". A reused lane's name and title follow the place looked at: `step, 1`, `step, 2`,
  `step, 1`.
- **A press** on a lane selects its job. Where that job had not begun at the place looked at, the
  Debugger says so.
- **`main`'s line** breaks where it awaits a context. The light theme draws the lanes as the dark.
- **The brand's symbol** is top-left, in both themes.

## Wrong against the design

**W1. The scale slider is cut off at the window's edge, or out of sight.**
- Leave, Run main, answer the first request, the clock a week on, place 40 of 73.
- Observed: at 1440 px the slider ends 8 px past the edge, and 11 at the newest place. At 1280 and
  1024 it is wholly outside, and at 1280 "Hide returned" is cut too. The bar scrolls sideways, but its
  scrollbar is hidden, so nothing tells of it.
- Expected: seen at the far right of the timeline's buttons, where the human asked for it. At 1600 it
  is. `bar1440`, `bar1280`, `shop129`

**W2. Scaled down, the ruler's times run into each other.**
- The same run, the slider at its left end; or halfway to it.
- Observed: at the end, "Jan, 00:24:00:00:00:00". Halfway, the days are cut: "3 Jan, 0", "5 Jan, 0".
- Expected: times that can be read, fewer of them where columns are narrow. The smallest scale is for
  seeing a whole run, and there no time on it can be read. `scale-2`, `scale-1`, `many`

## Rough

- A job's place reads "awaiting no answer yet", then "answered: answered". A start's says of what:
  "awaiting context leave-sara, no answer yet". Leave, places 18 and 20.
- The shop's lane is `attempt, main`: the library's own function, and the database's name, which reads
  as the program's `main`. The rule gives it; the title says `purchase.ista:27`.
- The scale is back at its middle after a reload. The design doesn't say whether it is kept.

## Not reached

- Left out as told: `ista dev`'s editing and saving.
- A job run again after a withdrawn call as such, a panicking job of a context started by hand, touch,
  and other browsers. No test suite was run and no test written.

## Root causes

- **The bar has one part that gives way, and it stops at 220 px** (W1). In
  `playground/frame/timeline/timeline.tsx` the sentence has `min-w-[220px]` and the rest never shrinks,
  so each control added is pushed out by its own width.
- **A ruler's label is drawn for each column, whatever its width** (W2). `tracks.tsx` maps every label;
  that suited a fixed column width, and the scale made the width vary.
