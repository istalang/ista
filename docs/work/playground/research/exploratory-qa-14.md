---
description: round 14 by hand of P14 (Step into, Step back, hidden paths), P15 (the step's lines) and P16 (who started a lane), with three things wrong — read before closing them
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, qa]
---

# Exploratory QA, round 14

| Phase | Verdict |
|---|---|
| P14 · Step into, Step back, hidden paths | **changes** (W2, W3) |
| P15 · The step's lines | **approve** |
| P16 · Who started a lane | **changes** (W1) |

Nothing is broken; three things are wrong. Begun on 7e8ebb5b20. The branch moved and the pages were rebuilt (15:39) during the round, so W1, W2 and W3 were repeated on fresh pages of the build of 08f3b3fc70. P17 to P19 are not judged here.

## Wrong

### W1 · P16: a context a job starts and does not await at once is tied to the wrong lane

Required: a lane is tied to the lane whose code started it, "the job that made it, with no guess".

On the site, run:

```ista
from '/std/runtime' import * as runtime
from '/std/time' import * as time

live async fn child(n: Int) -> Int:
  const c = runtime.once("deep") deep(n)
  await time.delay(1s)
  await c

ista async fn deep(n: Int) -> Int:
  await time.delay(5s)
  n

ista async fn ctx(n: Int) -> Int:
  await runtime.delegate child(n)

live async fn main() -> Int:
  await runtime.once("c") ctx(1)
```

- Observed: `deep(1)` is tied to `main`, and listed under `main`. There is no line back to `child(1)`, though `child` goes on with the result. With `child` or `ctx` selected, `deep` is grey.
- Expected: tied to `child(1)`, both ways, and listed under it.
- Without the `delay` line, or with `await runtime.once(…)` written directly, it is right. Step into does go from `child` into `deep`, so the two disagree.

### W2 · P14: with a path hidden, selecting a shown job brings back its hidden context

Required: the filter decides what is shown and stood on. The reopening's own rule (`rows-shown.ts`): "selecting what is shown anyway changes nothing drawn".

Three files, `/pkg/lib` unticked in the filter:

- `main.ista`: `await runtime.once("m") mid(1)`
- `lib/mid.ista`: `ista async fn mid(n)` keeps `runtime.delegate leaf(n)`, awaits a delegated job of its own file (`job(n)`, which awaits a `delay`, then `leaf`), then `await time.delay(1m)`, then the kept one
- `work/leaf.ista`: `live async fn leaf(n)`: `const k = n + 1`, `await time.delay(3s)`, `k`

1. Nothing selected: `mid(1)` has one mark, its return.
2. Press Home, then the right arrow, to stand in `leaf(1)`, which is shown.
   - Observed: `mid(1)` gets two more marks (`Awaiting a job`, `Awaiting timer`), and every later mark moves right. They go again when `main` or a context with no hidden parent is stood on.
   - Expected: nothing drawn changes.
3. Go on with the right arrow: four places in a row stand on `mid(1)` at line 7 of `main.ista`, one said as `answered: timer`. They are the hidden file's waits. The slider's count also jumps back and forth (5/28, 4/22, 8/28).

The ruling "selecting something the filter hides entirely still draws that one row" does not cover it: what is selected here is shown. The shop does not show it, since its contexts run `/pkg` code.

### W3 · P14: Step back is enabled where it has nowhere to go

Required: disabled where no place to go back to is kept.

Any run: focus the timeline's slider, press Home, press Step back (or Shift+F10).

- Observed: the button is enabled, the press does nothing, and nothing is said.
- Expected: disabled.
- The same at a context's first place reached by click or arrow (Leave request: `requestLeave(` on line 16). P17's button is to be disabled "exactly where Step back is", so it would inherit this.

## For the lead to rule

1. **Step back from a context's first place.** A job's first place goes back to the line that delegated it; a context's stays put. If a context's should go to the line that began it, W3's second case is a missing step instead of a missing disable.
2. **A result ready before it is awaited.** `const a = runtime.delegate quick(1)`, `await time.delay(1m)`, `await a`: no line goes back from `quick`. The plan says one is drawn "once the parent has gone on with it", which it has; the design says none where the parent "never waits for the result". It has to be one or the other.

## Rough

- At 390 px the step's highlight can be off screen to the right: the line is shown, the editor does not scroll sideways to the words (rollout program, `const two = runtime.once("b") …`).
- Step back from a returned row goes to the line before the last one. Already left for the human.

## What holds

- **Step into:** enters a job, a `delegate` block, a `once` context and a context a job starts, selection following, live and looking back. Step over stays in its context. Shop: `db.transaction {` enters its block.
- **Step back after a step:** every place, each of over, into and out, then back: the rollout program (32 places), a failing program (all), the folders program with either folder hidden, and all 60 places of the shop. Always back to the same place, words and lane. Four random walks of up to 14 steps came back through the same places.
- **Step back with no step before:** from a clicked place, a dragged one and one reached by Play.
- **Keys** F10, F11 and Shift+F10. Shift+F11 was pressed only where Step out is disabled, and did nothing.
- **Next context** is gone from the page, its words and the keys.
- **Hidden paths in the shop** (`/pkg` alone shown): none of the 60 places, no step and no present, live from start to end, stood on a library's line. Stepping into the transaction's job adds no second stretch.
- **Round 13's W1:** the bar named the marked line, 31, in the shop.
- **Step lines:** no dashed border; full width, margin included; unmuted code; the part starts at the code on the first line and at the line's beginning after it, ends with the text, with the artboards' corners. Editor `#090e12` dark, `#f4f6f8` light. Same at 390 px.
- **Lanes:** lines to and from, corners, grey outside the selection, a gap only over a lane that is alive there, a function started from the menu at the top level with its own lanes tied, the nearest shown parent with a folder hidden, Hide returned, the narrowest scale, both themes, 390 px with no sideways page scroll.

## Not tried

Other browsers, touch, a screen reader. Hide returned with a returned parent whose child still runs. A record long enough to have dropped its steps. The shop on 4100 was not driven, as it is shared; my own copy was. On 4102 only the page's opening was looked at. No test suite was run and no test written.

## Root causes

- **W1:** `Executions.jobRunning()` (`src/runtime/run/executions/executions.ts`) finds the job by walking who awaits the running call. `once` carries on after it has opened the runtime, and by then nobody awaits it if its future was only kept, so the walk finds no job and `durable-world.ts` falls back to the instance, `main`. Who made a call is a fact of its start; who awaits it is another, which can be nobody. Everything else that asks `jobRunning` (`capabilities.ts`) may have the same gap; I did not test that. The runtime's test only awaits `once` directly.
- **W2:** `rowsShown` takes a selected job's context as selected too (`kept = trackOf(selection)`), and draws it `whole` when its function is hidden. The reopening fixed this for the other jobs of a lane, not for the context above it.
- **W3:** the page guesses whether Step back leads anywhere (`leads` in `stepping.ts`: any place with a step number counts), while the session knows. Two answers to one question.
