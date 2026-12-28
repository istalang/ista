---
title: Starting work and waiting for it
description: 'The ways to start work and wait for it, side by side: a call, a future, select, spawn, a job and a named instance. For each, where it runs, whether it is saved and what letting go does.'
references:
  - docs/spec/14-persistence/00-persistence.md
  - docs/spec/15-concurrency/02-futures-and-resolvers.md
  - docs/spec/15-concurrency/04-select.md
  - docs/spec/16-lifetimes-and-disposal/00-lifetimes-and-disposal.md
  - docs/spec/17-programs-and-the-host/01-program-structure.md
  - docs/spec/17-programs-and-the-host/03-host-interface.md
next:
  - reference/awaiting
  - reference/instances
  - reference/jobs
---

A call, a held future, `spawn` and a job all start work. They differ in where the work runs, whether it is saved, and what stops it.

| Write | The work runs | It is saved | Letting go of it | It gives |
| --- | --- | --- | --- | --- |
| `f(x)`, a [plain call](/reference/functions/) | at once, in your code | with your code | — | its value |
| [`await f(x)`](/reference/awaiting/) | in your instance | at the `await`, in durable code | — | its value |
| `const call = f(x)`, an async call you hold | beside your code, in your instance | with your instance | stops it | a [future](/reference/futures/) |
| [`await select:`](/reference/select/) | as its cases do | at the `await`, in durable code | cancels what the losing cases made | the winning case's value |
| [`spawn f(x)`](/reference/instances/) | in a new instance | by itself, from your next save on | stops nothing | an `Instance` |
| [`runtime.delegate f(x)`](/reference/jobs/) | in the process, after your next save | only the wait for its result | cancels it | a future |
| [`await runtime.once(name) f(x)`](/reference/programs/) | in the instance of that name, the first time only | in that instance | — | its value |
| `await runtime.run(name) f(x)` | the same, every time | in that instance | — | its value |
| [`rt.call(name) f(x)`](/reference/instances/) | the same, every time | in that instance | stops nothing | a `Result`, when awaited |
| [`await runtime.commit()`](/reference/awaiting/) | starts nothing | now, without waiting | — | — |

## Inside one instance

An async call starts at once. Kept in a constant, it runs beside your code, shares the instance's memory and is saved with it.

Such a call [lives as long as something holds it](/concepts/lifetimes/), so the compiler refuses one that stands alone. `select` waits for the first of several and lets go of the rest.

## Into another instance

An instance has memory of its own, so what it is given is copied and must be [sendable](/reference/sendable-values/).

- **`spawn`** is for durable code. The new instance goes on after your function returns, and a bug in it [freezes only itself](/concepts/instances-and-messages/).
- **`runtime.once`, `runtime.run` and `rt.call`** are for live code. They reach an instance by a name, and make it if there is none. Only `once` can be repeated at every start, because the others start their function each time.

## Across durable and live code

Neither kind [calls the other directly](/concepts/durable-and-live/).

- **Durable code hands live work over** with `runtime.delegate`, as a job. It runs at least once, so the service it asks needs an id to recognize a repeat.
- **Live code runs durable work** in an instance, with the three calls above. A [host of your own](/how-to/node-host/) does the same from JavaScript.
