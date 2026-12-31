---
description: recheck by hand of the scale slider and the ruler, and of lanes that belong to one function with names written as calls — all fixed and as designed, the bar in narrow windows (W1) by the recheck at its end
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 9: the bar, the ruler, the names

**Verdict: approve.** Both entries of `exploratory-qa-8.md` are fixed, and the lanes and names are as
designed. The one wrong found (W1), in windows narrower than 1023 px, is fixed since (The recheck).

Tested at ed46701a12 in Playwright's Chromium, 1440 px wide unless said. Screenshots are in
`/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-9/`.

## The eighth test's entries

| Entry | Now |
| --- | --- |
| W1 the slider out of sight | fixed: whole at 1600, 1440, 1280, 1024, 900 and 800 px, at the newest place and in Replay |
| W2 the ruler's times overlap | fixed: none overlaps or is cut at seven scales, from the smallest to the largest; the day is said where it changes |
| Rough: the scale lost at a reload | fixed: -1.5 stayed -1.5 |

The slider is continuous (steps of 0.01), the timeline follows while it is dragged, and the place looked
at stays in sight.

## Lanes and names

- **A lane is one function's.** Two contexts each ran `alpha`, `beta`, `alpha`, two `alpha` at once,
  `gamma`, `beta`, `delta`. Each had two lanes of `alpha`, the second for `alpha(4)` alone, and one of
  each other function. A function's lanes are together, in the order each first began. `names-small`
- **A lane's name changes only with its input:** `alpha(1)`, `alpha(2)`, `alpha(3)`.
- **Names are calls:** `pair("one")`, `work("one", 2)`, `requestLeave(sara)`, `delta()`,
  `gamma(7, ..., 7)`, `shop(8, ...)`. The title has the whole call, and a job's says where it was
  delegated. The timeline, Logs, the Debugger, Next context and a panic's sentence say the same name.
- **Steps still hold:** in Pair, 69 back to 64, 58 back to 6, 59 over to 69, 7 into 12.

## Wrong against the design

**W1. Under 1023 px the bar's other controls go behind the slider or past the edge.**
- Leave with one request answered, the window made narrower.
- Observed: at 900 px "Hide returned" is hidden, at 800 "Step into libraries" too. At 390 "Next
  context", "To the end" and the clock are past the edge. The bar scrolls to them, but its scrollbar
  is hidden.
- Expected: "The slider and the buttons are in sight at every width the frame supports"
  (`design-next.md`, Scale).
- Not held against the approve: nothing is lost at 1023 px and up, each control can still be reached,
  and the bar scrolled at a phone's width before the slider came. `bar900`

## The recheck at 1bfdd72302

Leave with one request answered and the clock a week on, at places 18, 40 and 73, in eleven widths from
1440 to 360 px. Screenshots are in `exploratory-qa-10/`, beside the folder named above.

- **W1 is fixed.** No control is past the edge, covered or over another, and nothing of the bar or the
  page scrolls sideways. At 1440 and 1280 px it is one row. At 1024 and 900 the two ticks and the
  slider are in a row below. At 800 the time joins them there. At 390 there are five rows.
- **The tracks keep their room:** 132 px of them at 390 px wide, whether the window is 900, 844 or 667
  px high, since the bottom panel grows with its bar.
- **"awaiting no answer yet" and "answered: answered" are gone:** places 18, 20 and 22 of Leave read
  "awaiting askManager" and "answered: askManager". This report first called them still there, carried
  over from `exploratory-qa-8.md` without trying again. That was a mistake.

## Not reached

- Left out as told: `ista dev` saving files (P10) and Start in the top button (P11).
- Touch and other browsers. No test suite was run and no test written.

## Root cause

**Only the sentence gives way** (W1). Once it is gone, the controls still need 1023 px, and what is
over that scrolls under the slider, which stays put. Fitting less needs a second thing to yield, such
as the two boxes' words or the "No other context" label.
