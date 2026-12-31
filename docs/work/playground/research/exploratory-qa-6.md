---
description: recheck by hand of the fifth exploratory test's findings and of the human's rulings since, on the merged reopenings of P5b, P7a, P8a and P8c — what is fixed, and one defect of Next context with its steps and cause; read before starting P6
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 6: the recheck

**Verdict: approve.** The five entries answered since are fixed. One wrong is left for P6 (W1): it is
older than these commits, and close to what the human reported of Next context.

Tested at f743887dc9 in Playwright's Chromium, at 1440, 759, 700 and 390 px, as `exploratory-qa-5.md`
says. Screenshots are in `/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-6/`.

## The fifth test's entries

| Entry | Now |
| --- | --- |
| B1 the Debugger's rows at 272 px | fixed: of the shop's 48 rows none has an empty part, web and local; the whole is the tooltip's. `askManager` and `timer` are whole |
| B2 the pinned line over the drawer | fixed at 390, 700 and 759 px: the head of To answer is seen and folds |
| W1 "No errors" over a database | fixed |
| K1 a library's file "behind your code" | fixed: opened from the explorer, closed, and from a row of the Debugger |
| R4 Logs' count after Clear | fixed: none, then 31 after another run |
| R1, R2, R3, R5 | open in `debts.md`, not tried again |

## The human's rulings

- **Side bar:** icons 24 px in cells 48 px high (47 wide beside the border), the open one blue.
- **Step back before Play,** in the timeline's bar and the Debugger's head.
- **Logs:** every context's lines, a column naming it, the others dimmed with one selected, and the
  filter finds a line by that name.
- **Debugger:** no top block; Contexts is first.
- **A live function's line** is one over the awaits that took no time, and breaks at the shop's
  2-second delay. An answer given by a person meanwhile was not tried.
- **Next context** leaves the context looked at, whoever is selected. But see W1.

## Wrong against the design

**W1. Next context goes back in time where nothing ran later, while the program is live.**
- Web, Leave, Run main, the timeline's line to place 18 of 20 (`main`, line 25), Next context: the page
  goes to place 10 (`requestLeave, sara`, line 30), before `reza` began. The same from place 19.
- Order: place 10 goes to 9, and 9 to 10, for as long as it is pressed. Rollout: 5 to 4, and back.
- Expected: the place after this one (`docs/arch/playground.md`, Next context; `decisions.md`: to go
  back in time is "against 'after current'"). The button's own words say "the next line that ran in
  another". With the program stopped, the button is off there, which is right.
- It is likely what the human saw: pressed from `main`, it lands in the middle of a context. P7a's
  tries in a browser were on a run that was over, where it cannot happen.
- `03-before`, `03-after`

## Not reached

- What `exploratory-qa-5.md` lists, and the reasons a run ended in failure, which are P6's. No test
  suite was run and no test written.

## Root cause

**"Where it waits now" is given as "the next place"** (W1). With no later stretch, `nextContext`
(`playground/view/pace/controls/stepping.ts`) and `step-to.ts` (`src/playground/session/pacing/`) name
the context that waits for a person (`personAwaited`) without asking where the page looks. Its newest
place may lie before the one looked at. From the present that is right; from a place gone by it is not.
