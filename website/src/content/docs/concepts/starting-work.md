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
related:
  - reference/awaiting
  - reference/futures
  - reference/select
  - reference/jobs
  - reference/instances
  - how-to/parallel
  - concepts/lifetimes
---

All work starts with a call. What stands before the call decides where the work runs, whether it is saved, and what stops it. The forms look alike, since each is a word or two before `f(x)`, and they are easy to mix up because several of them give something to wait for.

Three questions tell them apart. Does the work run in your own instance, the running piece of durable work your code belongs to, or in another? Does it stop when you let go of it? And is it durable code, which is saved, or live code, which waits in memory?

## A plain call: the value at once

`total(items)` runs a function that doesn't wait, in the middle of your code, and gives its value. Nothing can be held or let go of, and the call has no save of its own: after a crash, the code since the last save runs again, and the call with it. [Functions](/reference/functions/) has every form of a call.

## `await`: wait for one call

Calling an async function, one that can wait, starts it at once. `await` before the call waits for its value:

```ista
ista async fn labelled(id: String) -> String:
  const label = await printLabel(id)     # saved here, then it waits
  `order ${id}: ${label}`
```

In durable code every `await` saves the instance, so this is also where the work carries on after a restart. In live code it only waits. Use it when the next line needs the value. [Awaiting](/reference/awaiting/) has the rules.

## A call you hold: work beside your own

Without `await`, the same call gives a [future](/reference/futures/), a value that arrives later, and your code goes on while the call runs:

```ista
ista async fn prepare(id: String) -> String:
  const packing = pack(id)              # already running
  const label = await printLabel(id)    # beside it
  `${await packing}, ${label}`
```

Both calls share the instance's memory and are saved together. Unlike a spawned call, this one [lives only as long as something holds it](/concepts/lifetimes/), here the constant `packing`, and it stops when `prepare` returns. A call that nothing holds would stop at once, so the compiler refuses one that stands alone.

## `select`: the first of several

[`select`](/reference/select/) waits for several things and carries on with the first. It is for a wait that something else may end, such as a time limit:

```ista
from '/std/time' import * as time

ista async fn labelInTime(id: String) -> String?:
  await select:
    case printLabel(id) as label: label
    case time.delay(2m): none
```

What the losing cases made is let go of, so a call that loses is stopped and a timer never fires. To wait for all of several calls and not for the first, [`futures.all`](/reference/futures/) takes a list of futures.

## `spawn`: a new instance for another piece of work

`spawn` starts a call as a new [instance](/reference/instances/), from durable code:

```ista
ista async fn prepareAll(ids: Array<String>):
  for id in ids: spawn prepare(id)
```

A call you hold is a part of your work, and a spawned one is other work. It has memory of its own, so what it is given is copied and must be [sendable](/reference/sendable-values/), as plain data is. It goes on after `prepareAll` returns, letting go of it stops nothing, and a bug in it [freezes only itself](/concepts/instances-and-messages/). It gives an `Instance`, whose `result()` waits for the end.

## `runtime.delegate`: live work from durable code

Durable code can't call live code, such as a request to a card service, because the request lives in a process and can't be saved. It hands the work over as a [job](/reference/jobs/):

```ista
from '/std/runtime' import * as runtime

ista async fn askCard(id: String, total: Int) -> Result<String>:
  await runtime.delegate charge(id, total)
```

The job starts after the next save, and the wait for its result is saved. It runs at least once: if the process stops before the result is saved, it runs again, so the service needs an id to recognize a repeat. Letting go of its future cancels it. A job is for a service that answers by itself, never for a person.

## `runtime.once`, `runtime.run` and `rt.call`: durable work from live code

Live code can't call durable code directly either. It runs a durable function in an instance that it names, and that instance is made if there is none:

```ista
live async fn main() -> String:
  await runtime.once("order-17") prepare("17")
```

- **`runtime.once`** starts its function only the first time under that name. A program's `main` runs at every start, so this is [the usual way in](/reference/programs/).
- **`runtime.run`** starts its function every time, so a second start would prepare the order twice.
- **`rt.call`** does the same on a runtime that the program keeps open, for several calls. Awaiting it gives a `Result`, and letting go of it stops nothing.

A [host of your own](/how-to/node-host/) makes such calls from JavaScript.

## `runtime.commit`: a save without a wait

`await runtime.commit()` starts nothing. It saves the instance and goes on, which no other form does without waiting for something:

```ista
ista async fn settle(id: String, email: String):
  bookCourier(id)
  await runtime.commit()
  sendEmail(email, `Order ${id} is on its way.`)
```

It belongs after a call that shouldn't be repeated without need, because a crash later in the function [no longer repeats it](/reference/awaiting/).

## All the ways side by side

| Write | The work runs | It is saved | Letting go of it | It gives |
| --- | --- | --- | --- | --- |
| [`f(x)`](/reference/functions/), not async | at once, in your code | with your code | — | its value |
| [`await f(x)`](/reference/awaiting/) | in your instance | at the `await`, in durable code | — | its value |
| [`const call = f(x)`](/reference/futures/) | beside your code | with your instance | stops it | a future |
| [`await select:`](/reference/select/) | as its cases do | at the `await`, in durable code | stops the losing cases | the winning case's value |
| [`spawn f(x)`](/reference/instances/) | in a new instance | by itself, once your code is saved | stops nothing | an `Instance` |
| [`runtime.delegate f(x)`](/reference/jobs/) | in the process, after the next save | only the wait for its result | cancels it | a future |
| [`await runtime.once(name) f(x)`](/reference/programs/) | in the named instance, the first time only | in that instance | — | its value |
| [`await runtime.run(name) f(x)`](/reference/programs/) | in the named instance, every time | in that instance | — | its value |
| [`rt.call(name) f(x)`](/reference/instances/) | in the named instance, every time | in that instance | stops nothing | a `Result`, when awaited |
| [`await runtime.commit()`](/reference/awaiting/) | starts nothing | now | — | — |
