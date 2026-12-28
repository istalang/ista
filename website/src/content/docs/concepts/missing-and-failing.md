---
title: Missing values and failures, sign by sign
description: 'The signs and words for a missing value or a failure, side by side: ?, ?., ??, !, try and catch, match, panic and todo. For each, what happens on none, on an error and on a bug.'
references:
  - docs/spec/10-expressions-and-operators/04-optionals.md
  - docs/spec/11-control-flow-and-patterns/03-patterns.md
  - docs/spec/12-errors-and-panics/00-errors-and-panics.md
related:
  - reference/optionals
  - reference/errors
  - reference/patterns
  - reference/narrowing
  - concepts/errors-and-panics
---

Three things can go wrong with a value. It may be missing, such as the email of a customer who gave none. The step that gives it may fail, such as a card that is declined. Or the program may have a bug. Ista has a type for each of the first two, and a stop, called a panic, for the third.

The signs that deal with them look alike, and `?` stands in four of them. They differ in what they do next: carry on with another value, hand the decision to the caller, or stop the work.

## `T?` and `Result` say what can go wrong

`String?` is an [optional](/reference/optionals/): a `String`, or `none` when it is missing. A [`Result`](/reference/errors/) holds its value in an `Ok`, or an error in an `Err`. Use it when the caller should know why there is no value. Both are ordinary types, so a function's head shows what can go wrong, and the compiler refuses code that uses the value without a look at the other case.

```ista
struct Customer { name: String, email: String? }
struct Order { id: String, total: Int, customer: Customer }

extern fn findOrder(id: String) -> Order?

fn parseAmount(text: String) -> Result<Int>:
  const amount = Int.parse(text.trim())?
  if amount <= 0: return Err(Error{message: `${amount} is no amount to pay.`, code: "amount"})
  Ok(amount)
```

A customer's `email` may be missing, `findOrder` may find nothing, and `parseAmount` may fail with a message.

## `is` and `match` give each outcome code of its own

A test with [`is` or `match`](/reference/patterns/) tells the cases apart, and after it the compiler knows which one it has. It is the form to choose when the missing value or the failure needs an answer of its own:

```ista
fn addressOf(customer: Customer) -> String:
  if customer.email is None: return "no address"
  customer.email.toLowerCase()              # a String from here on

fn describe(text: String) -> String:
  match parseAmount(text):
    case Ok(amount): `${amount} euros`
    case Err(error): "Refused: " + error.message
```

`is` asks for one case, and [`match`](/reference/patterns/) must cover all of them. The signs below are shorter.

## `??` and `?.` carry on without the value

Both are for [a value that may be missing](/reference/optionals/). `email ?? "unknown"` gives the email, or the value on the right when it is missing. `?.` reads a field or calls a method if the value is there. If it isn't, the rest of the chain is skipped and the whole gives `none`:

```ista
fn emailFor(id: String) -> String: findOrder(id)?.customer.email ?? "unknown"
```

`??` is only for missing values, so it is refused on a `Result`. There a `try` puts a value in the failure's place.

## `?` hands the decision to the caller

`?` after a value gives what is inside, or leaves the function at once: with `none` after an [optional](/reference/optionals/), and with the `Err` after a [`Result`](/reference/errors/). The function's own result must be able to hold what is passed on:

```ista
fn domain(customer: Customer) -> String?:
  const email = customer.email?
  email.split("@").at(1)

fn doubled(text: String) -> Result<Int>:
  const amount = parseAmount(text)?
  Ok(amount * 2)
```

It differs from `?.` in how far it goes: `?.` gives up on one chain, and `?` on the whole function. An `Err` never becomes `none` by itself, because its reason would be lost.

## `try` and `catch` answer several steps at once

[`try`](/reference/errors/) runs a block of steps. If one fails, the handler after `catch` gives the value that takes the block's place:

```ista
fn sum(first: String, second: String) -> Int:
  try {
    const a = parseAmount(first)?
    const b = parseAmount(second)?
    Ok(a + b)
  } catch { 0 }
```

Inside the block, a `?` goes to the handler and not out of `sum`. Choose it over `match` when several steps share one answer. A block that gives an optional works too, and its handler runs on `none`.

## `_ =` ignores a `Result` on purpose

A [`Result` that nobody uses](/reference/errors/) is an error, so a failure can't go unnoticed. Where you don't care how a step went, say so:

```ista
fn warmUp(text: String):
  _ = parseAmount(text)
```

## `!`, `panic` and `todo()` stop the work

A [panic](/concepts/errors-and-panics/) is for what should never happen: a bug, not a failure somebody can answer. It freezes the instance, the running piece of work, at its last save, and no `catch` sees it.

- **[`panic("…")`](/reference/errors/)** stops where your code finds the bug.
- **[`value!`](/reference/optionals/)** gives the value, and panics when it is missing or an `Err`. It gets a warning outside tests, because `??`, `?` or a test nearly always says better what should happen.
- **[`todo()`](/reference/own-messages/)** stands for a body you haven't written, as in `fn shippingCost(order: Order) -> Int: todo()`. Each one is a warning, running one panics, and a release build refuses a program that still has one.

```ista
fn firstPrice(prices: Array<Int>) -> Int:
  if prices.length() == 0: panic("An order has at least one item.")
  prices[0]
```

## Sign by sign

| Write | On `none` | On an `Err` | On a bug |
| --- | --- | --- | --- |
| [`x is None`, `x is Ok(v)`, `match`](/reference/patterns/) | runs that case's code | runs that case's code | — |
| [`x ?? other`](/reference/optionals/) | gives the value on the right | is refused on a `Result` | — |
| [`x?.name`](/reference/optionals/) | skips the rest of the chain, gives `none` | — | — |
| [`x?`](/reference/errors/) | leaves the function with `none` | leaves the function with the `Err` | — |
| [`try { … } catch …`](/reference/errors/) | gives the handler's value | gives the handler's value | never sees a panic |
| [`_ = f()`](/reference/errors/) | — | ignores the `Result` | — |
| [`x!`](/reference/optionals/) | panics | panics with the error's text | — |
| [`panic("…")`](/reference/errors/) | — | — | freezes the instance at its last save |
| [`todo()`](/reference/own-messages/) | — | — | panics when it runs |
