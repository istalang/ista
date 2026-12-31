---
description: exploratory test by hand of a delegated job's work, P6's fixes and stepping into the std, in a browser — five defects with steps and causes, the job's drawing left out since it is being redone; read before closing P9's reopening
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 7: a job's work

**Verdict: changes.** Five wrong, all about jobs (W1 to W5). None is about how a job is drawn: the
human has overruled that drawing, so it is not judged here.

Tested at f005b9f385 in Playwright's Chromium, 1440 px wide, dark: the shop under `ista dev`, and the
site's page with Leave request and the programs below. Places are the timeline's, "58 of 73".
Screenshots are in `/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-7/`.

## The programs used

Paste over an example on the site's page, Build, Run main.

**Pair:** two contexts, each with two jobs at once.

```ista
from '/std/log' import * as log
from '/std/runtime' import * as runtime
from '/std/time' import * as time

live async fn work(name: String, n: Int) -> Int:
  log.info(`${name} job ${n} begins`)
  let sum = 0
  for i in 0..n:
    sum += i
  await time.delay(1s * n)
  log.info(`${name} job ${n} ends`)
  sum

ista async fn pair(name: String) -> Int:
  const a = runtime.delegate work(name, 2)
  const b = runtime.delegate work(name, 3)
  const x = await a
  const y = await b
  x + y

live async fn main() -> Array<Int>:
  const one = runtime.once("one") pair("one")
  const two = runtime.once("two") pair("two")
  [await one, await two]
```

**Risky:** a job that panics.

```ista
from '/std/log' import * as log
from '/std/runtime' import * as runtime
from '/std/time' import * as time

live async fn risky(n: Int) -> Int:
  log.info(`try ${n}`)
  await time.delay(1s)
  if n == 2: panic("the job broke")
  n

ista async fn one() -> Int:
  const a = await runtime.delegate risky(1)
  const b = await runtime.delegate risky(2)
  a + b

ista async fn calm() -> Int:
  await time.delay(1h)
  7

live async fn main() -> Int:
  const c = runtime.once("calm") calm()
  const x = await runtime.once("one") one()
  x + await c
```

## Wrong

**W1. Step back jumps forward to the end of the run where it comes to a job's last line.**
- Pair, run to its end, the timeline's line to place 58 (`pair, one`, line 17), Step back.
- Observed: place 73 of 73, "The program is over", with the job's variables and stack in the
  Debugger. The same from 60, 69 and 71.
- Expected: the job's last line, line 12, at its own place (54 from 58), in Replay.

**W2. Step back over a call enters a job that call delegated.**
- Shop, run to its end, place 144 (`purchase.ista:100`, returned), Step back. The same from 143.
- Observed: place 135, `purchase.ista:60`, inside the transaction's block.
- Expected: over the whole of line 100. "Over, out and back run whole a job delegated beneath the line
  stood on; only into enters it" (`docs/arch/playground.md`, Stepping). Step over from 79, the same
  line, does go over it, to 144.

**W3. A panic in a job is said to be called by `main`.**
- Risky, Run main.
- Observed: "risky panicked, called by main: the job broke."
- Expected: called by `one`, the context whose job it is. `main` never calls `risky`, and the
  Debugger's stack one place earlier says `risky`, then `one`, delegated here.

**W4. A job of an outside function stands "before its first line".**
- Leave request, Run main, answer the second request. Places 20 and 21, and 27 and 28.
- Observed: "requestLeave, reza, before its first line", and no line marked as stood on, though `reza`
  has run lines 25 to 30, or to 42. With the clock a week on: "before its first line, answered:
  answered". The same at every `notify`.
- Expected: the line of its `delegate`, 25, 36 or 42, which the stack there names. `n86`

**W5. A variable holding a job's future reads "no answer yet" after the job has returned.**
- Pair, place 69 (`pair, one`, line 19). `x` is 1 and `y` is 3.
- Observed: `a: no answer yet`, `b: no answer yet`.
- Expected: answered or returned, as `main`'s `one` ("context one, returned 4") and Leave's `reply`
  ("answered") are. Whether it is older than P9 was not checked. `f69`

## For the lead to rule on

- **Step over at an await lands in the middle of a job.** Pair, place 59 (line 18, `await b`), Step
  over: place 63, line 11 of the job, not line 19. From line 17, `await a`, it goes to 18. The
  documented rule allows it, since `b` was delegated on line 16 and not under line 18, but
  the person pressed "over" on a line that only awaits.

## What holds

- **Whose a job is:** in Pair, each step, log and stack is of its own context, with the jobs of both
  interleaved. In the shop, no step of a job is `main`'s, and `main` awaits at line 20 (place 59).
- **Stacks:** a job's ends at its `delegate`, marked "delegated here". At `purchase.ista:29` it is the
  block, `_worked`, `attempt`, `buy`. No `_serve` or `_runJob`.
- **Step over and into:** over goes past a job delegated under the line; into enters it, and at its
  end goes back to the context.
- **Next context,** on a live run: 14 places of Leave tried, none went back in time.
- **A 60-day clock move:** done in under 2 seconds, and the page kept answering.
- **Why a run is over:** finished, stopped and a crashed call each have their own sentence. A crashed
  call is said in Calls too.
- **Step into libraries:** shown before a run and after, on the site and locally. Into goes to
  `prelude.ista`, opened read only as `library std`; out comes back. Off, only the person's lines.

## Not reached

- The new drawing, the scale slider, the brand's icon and Cmd/Ctrl+S: not in these pages yet.
- A job run again after a withdrawn call, a panicking job of a context started by hand, and a
  stand-in that fails, as Calls says it.
- The light theme and 700 px were run, but not looked over. No test suite was run, no test written.

## Root causes

- **The page asks "is this its last?" of the job, not of the context** (W1). `isStanding`
  (`playground/view/pace/controls/stepping.ts`) compares a place with the last moment of its own
  stream. A job's end is always that, so the page takes a place long gone for the present.
  `isAtNewest`, in the same file, already asks it of the whole track.
- **What a step back runs whole leaves out the line stood on** (W2). `ranWhole`
  (`src/playground/session/run/places-stepped.ts`) counts from the line come to up to the line stood on,
  and not that line's own calls. Standing where line 100 has returned, its job is not in the range.
- **The end of a run names the start that served the job** (W3). Where `main` serves it, the failure
  arrives as `main`'s own, and `panickedIn` (`playground/frame/timeline/run-ended.ts`) words that as
  "called by". P9 named the job only where the serving run is no start of the session.
- **A job is a third case that some words have not learned** (W4, W5). `pace-words.ts` knows a place
  with a line or one before the first; `awaited.ts` knows a call, a context and a timer, and a job
  falls to "no answer yet".
