---
title: Words before fn and struct
description: 'The words that stand before fn and struct, such as ista, live, async, extern and shared, side by side: where each stands, what it promises and which go together.'
references:
  - docs/spec/02-lexical-structure/02-reserved-words-and-modifiers.md
  - docs/spec/06-functions/01-function-declarations.md
  - docs/spec/06-functions/04-function-types-and-closures.md
  - docs/spec/09-marks/01-marks-and-the-data-rule.md
  - docs/spec/09-marks/02-mark-parameters.md
  - docs/spec/05-declarations/04-shared-structs.md
  - docs/spec/17-programs-and-the-host/02-extern-declarations.md
related:
  - reference/marks
  - reference/externs
  - reference/shared-structs
  - reference/parameter-words
  - reference/mark-parameters
  - concepts/durable-and-live
  - concepts/function-forms
---

A function's head can begin with several words before `fn`. Each answers another question: which kind of code the function is, whether it waits, what it may change, who provides it. They are easy to take for one another, because they stand in one place and are all short.

Two of them, `live` and `sendable`, say something else before `struct`, where `shared` stands too. There the words describe values and not code, which is the second reason they are confused.

Several words can stand on one head, in any order, each once. `ista fmt`, the command that formats a file, writes `confined` first, then `extern`, then `sendable` or `inert`, then the mark, then `async`: `confined extern fn`, `extern live async fn`, `sendable ista async fn(Order) -> Unit`.

## No word: plain code that calculates

A function with no word before `fn` works something out and gives it back. It never waits, and it holds nothing that belongs to a process or to a save. Most functions are [plain](/reference/marks/), and every other kind of code can call them.

```ista
fn total(items: Array<Item>) -> Int:
  items.reduce(0) fn(sum, item): sum + item.price
```

Leaving the word out is a statement of its own, since the compiler never adds one for you. When a plain function needs a word, the error names the call or the value that asks for it.

## `ista` and `live`: which kind of code it is

These two are the **marks**. A function marked `ista` is durable code: at every `await` its state is saved, so it carries on after a restart. A function marked `live` waits in memory and ends with its process. [Durable and live code](/concepts/durable-and-live/) helps you choose.

```ista
from '/std/inbox' import Inbox

ista const payments = Inbox.create<Int>()
ista fn paid(euros: Int): payments.send(euros)
ista async fn waitForPayment() -> Int: await payments.receive()
live async fn pay(id: String, euros: Int) -> Result<String>: await charge(id, euros)
```

Only a mark decides who calls whom. Durable code calls plain and durable functions, live code calls plain and live ones, and neither calls the other directly. No other word on this page changes that.

A mark is also needed without any waiting. `paid` only sends to an inbox, a queue of messages inside the program, but an inbox is durable, so the function that touches it is marked `ista`. The same word before `const` makes [a constant that each instance has for itself](/reference/instances/), an instance being one running piece of durable work.

## A type parameter as the mark: one function for both kinds

A helper that runs any work twice would have to be written once for durable and once for live code. With a type parameter where the mark stands, here `K`, it is written once, and each call chooses the mark:

```ista
K async fn twice<K in Persistence, T>(work: Fn<(), Future<T, K>, K>) -> (T, T):
  const first = await work()
  (first, await work())
```

You meet this in libraries, mostly for functions that take a function. [Code for either mark](/reference/mark-parameters/) explains the head.

## `async`: the function can wait

`async` is not a mark. It says that the function may contain an `await`, and that calling it gives a [future](/reference/futures/), a value that arrives later. The mark beside it says what the waiting means: saved in an `ista async fn`, in memory in a `live async fn`.

```ista
from '/std/time' import * as time

async fn pause(): await time.delay(1s)
```

An `async fn` with no mark is the one function without a word that isn't plain. It [takes the mark of the code that calls it](/reference/marks/), so `pause` is saved when durable code calls it and waits in memory when live code does.

## `confined`: it changes nothing but its parameters

A mark says what kind of code a function is, and `confined` says what the function may change: its parameters and nothing beyond them, such as an inbox of the file. It is a promise to the caller, and the compiler checks it:

```ista error 5186
ista confined fn announce(order: Order): payments.send(order.total)
```

[Keeping and changing an argument](/reference/parameter-words/) has it beside `mut` and `esc`, the words that stand before a parameter.

## `extern`: the host provides it

The host is the application that runs a program. `extern` declares a function, a value or a type that the host provides, so a function has a head and no body:

```ista
extern fn findOrder(id: String) -> Order?
extern supportEmail: String
```

`extern` goes together with a mark. An `extern live async fn`, such as `charge` above, answers later and is live code like any other. There is no `extern ista fn`, because a host can't run durable code. [Externs](/reference/externs/) has the rest.

## `sendable` and `inert`: what a function's type promises

These two stand before `fn` only in a type, the type of a function that is passed as a value. `sendable` promises that the function may go to another instance, so it remembers only values that can be copied there:

```ista
ista fn inBackground(work: sendable ista async fn() -> Unit):
  spawn(work)
```

`inert` promises less: the function holds nothing that needs cleanup, such as a running call. Every sendable function is inert, so writing both means `sendable`. [What can leave an instance](/reference/sendable-values/) explains both.

## `shared`, `sendable` and `live` before `struct`

Before `struct`, a word describes the values of the type:

```ista
shared struct Counter { name: String, count: Int = 0 }
extern sendable struct Folder
extern live struct Socket
```

- **`shared struct`** is a struct of your own that is made once and [reached from many places](/reference/shared-structs/). `shared` never stands before `fn`.
- **`extern live struct`** is a type of the host's whose values belong to this process, such as a connection. A `live fn` is live code, and this is what only live code may hold.
- **`extern sendable struct`** is one thing that all instances share, such as a folder. A `sendable fn` type is about a function that is copied to another instance, and this is about a value that every instance reaches.
- **`extern shared struct`** is a value of the host's that stays in one instance.

The three words on an `extern struct` are [compared on its page](/reference/externs/).

## All the words side by side

| Word | Stands before | It says |
| --- | --- | --- |
| none | `fn` | [plain code](/reference/marks/), which only calculates |
| `ista` | `fn`, `async fn` | [durable code](/reference/marks/), saved at every `await` |
| `ista` | `const` | [a constant of each instance](/reference/instances/) |
| `live` | `fn`, `async fn` | [live code](/reference/marks/), which waits in memory |
| a type parameter, such as `K` | `fn`, `async fn` | [either mark](/reference/mark-parameters/), chosen by each call |
| `async` | `fn` | the function [can wait](/reference/awaiting/), and a call gives a future |
| `confined` | `fn` | the function [changes only its parameters](/reference/parameter-words/) |
| `extern` | `fn`, `struct`, a value's name | [the host provides it](/reference/externs/) |
| `sendable` | `fn` in a type | the function [may go to another instance](/reference/sendable-values/) |
| `inert` | `fn` in a type | the function [holds nothing that needs cleanup](/reference/sendable-values/) |
| `shared` | `struct` | [every copy leads to the same fields](/reference/shared-structs/) |
| `shared` | `extern struct` | a value of [the host's](/reference/externs/) that stays in one instance |
| `sendable` | `extern struct` | one thing of [the host's](/reference/externs/) that all instances share |
| `live` | `extern struct` | a value of [the host's](/reference/externs/) that only live code holds |
