---
title: Missing values and failures, sign by sign
description: 'The signs and words for a missing value or a failure, side by side: ?, ?., ??, !, try and catch, match, panic and todo. For each, what happens on none, on an error and on a bug.'
references:
  - docs/spec/10-expressions-and-operators/04-optionals.md
  - docs/spec/11-control-flow-and-patterns/03-patterns.md
  - docs/spec/12-errors-and-panics/00-errors-and-panics.md
next:
  - reference/optionals
  - reference/errors
---

Three things can go wrong with a value, and the signs for them look alike: it may be missing, the step that gives it may fail, or the program may have a bug. An [optional](/reference/optionals/), written `String?`, holds a value or `none`. A [`Result`](/reference/errors/) holds a value in an `Ok` or an error in an `Err`. A [panic](/concepts/errors-and-panics/) is the stop a bug causes.

| Write | On `none` | On an `Err` | On a bug |
| --- | --- | --- | --- |
| [`order?.total`](/reference/optionals/) | skips the rest of the chain and gives `none` | | |
| [`email ?? "unknown"`](/reference/optionals/) | gives the value on the right | is refused on a `Result` | |
| [`findOrder(id)?`](/reference/errors/) | leaves the function with `none` | leaves the function with the `Err` | |
| [`try { … } catch { 0 }`](/reference/errors/) | gives the handler's value | gives the handler's value | never sees a panic |
| [`is None`, `is Ok(x)`, `match`](/reference/patterns/) | runs the code you give that case | runs the code you give that case | |
| [`_ = save(x)`](/reference/errors/) | | ignores the `Result` on purpose | |
| [`email!`](/reference/optionals/) | panics | panics with the error's text | |
| [`panic("…")`](/reference/errors/) | | | freezes the instance at its last save |
| [`todo()`](/reference/own-messages/) | | | panics when it runs |

## A value in its place, or code of its own

`??` puts a value where one is missing, and `?.` reads on only if a value is there. `??` is refused on a `Result`, where a `try` with a `catch` gives the value instead. When the two outcomes need different code, a test with `is` or a [`match`](/reference/patterns/) names what is inside, and a `match` must cover every case.

## `?` lets the caller decide

`?` passes `none` or the `Err` on, so the function's own result must be able to hold it. An `Err` never becomes `none` by itself, because its reason would be lost. Inside a `try` block, a `?` goes to the handler and not out of the function.

A `Result` that nobody uses is an error. `_ =` says that you ignore one on purpose.

## A panic is for bugs, not for failures

`!` and `panic` are for what should never happen. No `catch` sees a panic, and the instance stays frozen until someone [retries or ends it](/concepts/errors-and-panics/). So `!` gets a warning outside tests, because `??`, `?` or a test nearly always says better what should happen.

`todo()` stands for a body you haven't written. Each one is a warning, and a release build refuses a program that still has one.
