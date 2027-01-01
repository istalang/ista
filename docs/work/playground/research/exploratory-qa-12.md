---
description: recheck by hand of P12 (the timeline's filter) after its fix, and check of P13 (steps within a line) against its Done-when list — one broken step into a job's block, one wrong line number, questions and rough notes; read before closing P12 and P13
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 12: the filter again, and steps within a line

**Verdict: P12 approve, P13 changes.** P13 breaks Step into on a block a job runs (B1), which also undoes
the first ruling on P12 for the shop's transaction. One wrong line number beside it (W1).

Tested at 7935bb937d in Playwright's Chromium, 1440 px wide unless said: programs of my own on the site's
page, and copies of the shop and of my linked packages under `ista dev`. Screenshots are in
`/private/tmp/claude-501/s/141799798138/scratchpad/qa12-shots/`.

## Broken (P13)

**B1. Step into passes the first steps, or all, of a block that a job runs.** At first `/pkg` alone is ticked.

```ista
from '/std/log' import * as log
from '/std/runtime' import * as runtime
from '/std/time' import * as time

fn bar(n: Int) -> Int:
  n + 1

ista async fn ship(n: Int) -> Int:
  const a = await runtime.delegate {
    const q = bar(n)
    log.info("in the job")
    await time.delay(1h)
    bar(q)
  }
  const b = await runtime.delegate { bar(a) }
  a + b

live async fn main() -> Int:
  const r = await runtime.once("s") {
    const k = bar(5)
    await ship(k)
  }
  r
```

- Run main, drag the timeline's line to `block in main, line 9`, Step into.
  - Observed: inside `bar`, line 6. The block's own `bar(n)`, line 10, is passed. Line 15's
    `{ bar(a) }` does the same.
  - Expected: `bar(n)` on line 10, then line 6.
- The shop, at `db.transaction {` (`purchase.ista:27`), Step into.
  - Observed: line 62. The whole block, lines 28 to 60, is passed.
  - Expected: `insert(…)` on line 31, the next place on the timeline. In round 11 Step into did enter it.
- Against: "lands directly on the block's first step … never past the block" (`plan.md`, P13), and "a shown
  step is never skipped" (`decisions.md`, the filter's ruling 1).
- `try { … } catch` and `xs.map { … }`, which no job runs, are entered rightly.

## Wrong (P13)

**W1. The line said is not the line marked, where a statement's first call is on a later line.**
- `const sum = add(` on line 27 with `bar(1)` on line 28: the editor marks line 28, while the timeline's
  bar says "main, line 27" and the Debugger's call stack `main.ista:27`. `m3-arg`
- The shop: `insert(` is marked on line 31, the bar says `purchase.ista:29`; 40 and 38 likewise.
- Expected: one line for one place. The next step there (`it.all(`, line 30) does say its own.

## For the lead to rule on

- **A block given to `runtime.once("k") { … }`.** Step into on it goes to the next line of the one
  stepping, here straight to `returned`; Next context does enter it. The arch doc has Step into keep
  to its own context and that context's jobs; P13's words on a block know no such exception.
- **Breakpoints on an argument's line.** With `add(` on 27 and its calls on 28 to 30, a press beside 28
  sets the dot on 32, the next statement, though 28 is now a place steps stand on. The arch doc says so;
  P13 says a breakpoint stops "at the line's first step".

## P12: what was found in round 11

- **W1 fixed.** The loop of `0..60000`, and of `0..400000`, keeps all three awaits.
- **W2 fixed.** Three runs of the shop, each change of the timeline watched: no wait of the library shows,
  and the width only grows.
- **Ruling 1, the drawing:** holds. `attempt(main, ...)` has a lane with the block's own lines, and the arrow
  keys walk them, 28 to 60. Over and back from inside the block hold too. Step into is B1.
- **Ruling 2:** holds. From a breakpoint in the hidden `connections.ista`, over, into and out stop only at
  that breakpoint's next hit, and with it removed over goes to the next shown line. Back goes to the shown
  line before.
- **Rough notes fixed.** `router` holds its own linked package, and ticking it takes that along.
  `package` and `package-lock` are gone. The choice still outlives a reload.

## P13: what holds, against the Done-when list

- **Step over:** `bar(1)`, `baz(2)`, `foo(…)`; `map`, then `filter`; two statements on a line are two
  steps; also in templates, method chains, `??`, `if … else`, loops and recursion.
- **A call with a block is passed at once,** any number of items. Step back takes the same places backwards.
- **`try { … } catch`** over several lines is marked whole. Over passes it. Into enters its block with
  `/std` hidden, and `try`'s own code first with `/std` shown. A failing one goes on to its `catch`.
- **Into, out** of a callee and of a lambda, per item; out lands on the call that made it.
- **Operators** are no steps.
- **The mark** is over the whole-line mark, right with an emoji before it, in both themes and at 390 px.
- **Breakpoints:** a line of several calls stops once, at its first; a loop's line once a pass.

## Rough

- From `returned`, Step back passes the last step: after `s + bar(1) + baz(2)` it lands on `bar(1)`, and
  `baz(2)` is reached only from before. The rule is older than P13 (the end stands on its last line), but it
  now costs a call, and nothing is marked at `returned`.
- With the code edited since the build, no place is marked, the steps still moving. The values stay on
  the old line numbers, so `r = 6` stands beside `main`'s own line. I didn't check whether the lost mark is new.
- In the shop, the arrow keys stop at the end of the library's job, and the page opens the hidden `once.ista:52`.

## Not reached

- Other browsers, touch and a screen reader. That a build which doesn't record is unchanged byte for byte,
  the recording's cost, and the fallback of a step with no known position. No test suite was run and no test
  written.

## Root cause

- **B1: "the same place" grew from a line to all of a call's words.** `#beside`
  (`src/playground/session/run/places-stepped.ts`) looks for the next step in the track's jobs and leaves out
  those within the words stood on (`isWithinWordsOf`). Before P13 it left out those on the line stood on. A
  call's words now hold its block, so every step of the block is left out as if it were the call itself.
  The tests name `try`, whose block runs in the same stream, and no block a job runs.
- **W1: a place has two lines,** its statement's (`site.line`) and its words' (`site.words.from`). The editor
  reads the second; the bar and the call stack show the first.
