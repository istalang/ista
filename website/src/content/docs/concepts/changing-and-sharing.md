---
title: Changing, keeping and sharing data
description: 'The ways data is changed, kept and shared, side by side: a copy, clone, mut, esc, a reference, a shared struct, a weak reference, a transient let and using. For each, who sees a change.'
references:
  - docs/spec/06-functions/01-function-declarations.md
  - docs/spec/07-variables-and-references/01-variables.md
  - docs/spec/07-variables-and-references/02-value-semantics-and-handles.md
  - docs/spec/07-variables-and-references/03-references.md
  - docs/spec/05-declarations/04-shared-structs.md
related:
  - reference/copies
  - reference/parameter-words
  - reference/references
  - reference/shared-structs
  - reference/weak-references
  - reference/transient-variables
  - concepts/values-and-handles
---

Data is copied when it is given away. A function that gets your list gets a list of its own, so nothing it does changes yours, and you can read each function by itself. Programs still need the opposite at times: a function that fills the caller's list, a counter that several calls raise, a table that a function shares with the calls inside it.

Each of those has a word of its own, written where it happens. They are easy to mix up because all of them are about the same two questions, who sees a change and who keeps a value. Three of them stand at a parameter, and three say that one thing is reached from several places.

## A copy: what giving a value away does

Assigning, passing or returning a value gives [a copy](/reference/copies/), and nothing is written for it. It is the right choice whenever the other side should not see what you do next:

```ista
fn withoutCharge(order: Order) -> Order:
  let after = order
  after.total = 0
  after
```

The caller's order keeps its total. A parameter can't be changed at all, so a function normally gives back a new value and the caller stores it. Every other way on this page is for the cases where that isn't enough.

## `clone`: a second holder of a list or a map

A copied list isn't really copied at once. Both names read the same memory until one of them changes the list. Copying a long list takes time, so the compiler wants the place to be seen, and [`clone`](/reference/copies/) marks it:

```ista
fn withGift(items: Array<Item>) -> Array<Item>:
  let more = clone(items)
  more.push(Item{name: "Gift", price: 0})
  more
```

Without the word, `let more = items` is refused. `clone` changes nothing about who sees what, since a plain copy already keeps the two apart. It is asked only for a list or a map that has two holders and is changed. Setting a field in a copy of a struct, as above, needs none.

## `mut`: the function's own copy to change

Without a word a parameter is constant. With [`mut`](/reference/parameter-words/) before its name, the function can change it as if it were a `let`, and the caller's value stays as it was:

```ista
fn sorted(mut names: Array<String>) -> Array<String>:
  names.sort()
  names
```

It spares the `let` and the `clone` inside the function. A caller that goes on using its list then has the second holder, and writes the `clone` itself. Unlike `&`, the caller never sees the change.

## `esc`: the function keeps the argument

An argument is kept when it goes into something that lives on after the call: an inbox, a shared struct, a `&` parameter. The word [`esc`](/reference/parameter-words/) says so:

```ista
fn addOrder(day: &Array<Order>, esc order: Order): day.push(order)
```

Nothing is changed here. The word is for the caller, who may have to write a `clone` to keep a list of its own. It is asked only where a copy could cost something, as for an `Order`, which holds a list of items. Leaving it out is an error, and the message offers the word.

## `&`: the caller's own variable

When a function's purpose is to change what it is given, a parameter of type [`&T`](/reference/references/) is the caller's variable itself. The sign also stands at the call, so a reader finds each change:

```ista
fn addGift(cart: &Array<Item>): cart.push(Item{name: "Gift", price: 0})

fn packed(items: Array<Item>) -> Array<Item>:
  let cart = clone(items)
  addGift(&cart)
  cart
```

The `&` holds for that one call. A function can't keep it in a variable, a field or a closure, so nobody changes your variable later. That is the difference from a shared struct, which everyone may keep.

## A shared struct: one thing reached from many places

Some things must exist once, such as a counter that several calls raise over time. A [shared struct](/reference/shared-structs/) is a [handle](/concepts/values-and-handles/): every copy leads to the same fields, so a change made in one place is seen in all.

```ista
shared struct Counter { count: Int = 0 }

fn visit(counter: Counter): counter->count += 1

fn visitTwice() -> Int:
  const first = new Counter{}
  const second = first
  visit(first)
  visit(second)
  first->count              # 2
```

It is made with `new` and read with `->`, so shared data is recognized wherever it is used. `Shared<T>` holds a single value of any type in the same way, in a field called `value`. Both stay in their instance. Another instance gets `*first`, a plain value with the fields as they are now.

## `WeakRef`: reaching a value without keeping it

Holding a value keeps it alive, which is wrong for code that only wants to reach it while it exists. A [`WeakRef`](/reference/weak-references/) leads to a value without holding it. A shop that sends news to its visitors keeps their inboxes this way:

```ista
from '/std/inbox' import Inbox

ista const visitors = new Shared<Array<WeakRef<Inbox<String>>>>{value: []}

ista fn join(news: Inbox<String>): visitors->value.push(WeakRef(news))

ista fn announce(text: String):
  for visitor in clone(visitors->value):
    visitor.deref()?.send(text)
```

`deref()` gives the inbox, or `none` once nothing holds it any longer. The list holds no inbox: each visitor's own code does, and when it lets go, the inbox is gone. A `WeakRef` works for what has a cleanup of its own, such as an inbox, a slot or a running call.

## `transient let`: one variable for nested calls

A function that calls itself may need a table that all those calls fill. An ordinary variable is new in each call, and a parameter for the table would show in every call. A [`transient let`](/reference/transient-variables/) is shared by the outermost call and all the calls inside it:

```ista
fn ways(stairs: Int) -> Int:
  transient let known: Map<Int, Int> = [:]
  if stairs <= 1: return 1
  if stairs in known: return known[stairs]
  const count = ways(stairs - 1) + ways(stairs - 2)
  known[stairs] = count
  count
```

The table is gone when the outermost call ends, so it is no cache between calls. A value that should stay belongs in a `Shared` that you pass along.

## `using`: a value from around the call

A currency that every price needs would have to go through all the functions in between, which only hand it on. A [context parameter](/reference/context-parameters/) is provided once, and reaches every function that asks for it with `using`:

```ista
fn price(amount: Int) using { currency: String } -> String: `${amount} ${currency}`

fn receipt() -> String:
  Using{currency: "EUR"} { price(40) }
```

`Using{…} { … }` provides the value to every call in its block. The function reads it by its name and can't change it, where a `transient let` can be assigned.

## Who sees a change

| Written | Where | What it does | Who sees a change |
| --- | --- | --- | --- |
| [nothing](/reference/copies/) | anywhere | gives a copy | only who made it |
| [`clone(items)`](/reference/copies/) | at a second holder of a list or a map | marks where a change copies | only who made it |
| [`mut items`](/reference/parameter-words/) | before a parameter | makes it the function's own copy | the function alone |
| [`esc order`](/reference/parameter-words/) | before a parameter | says the function keeps it | nobody: nothing changes |
| [`cart: &Cart`, `&cart`](/reference/references/) | in the head and at the call | passes the caller's variable | the caller, for that call |
| [`shared struct`, `Shared<T>`](/reference/shared-structs/) | a declaration, then `new` | makes every copy lead to the same fields | everyone with a copy |
| [`WeakRef(inbox)`](/reference/weak-references/) | around a value with a cleanup | leads to it without holding it | everyone, while it exists |
| [`transient let`](/reference/transient-variables/) | at the top of a function | shares a variable among nested calls | those calls |
| [`using`](/reference/context-parameters/) | after the parameters | reads a value from around the call | nobody: it can't change |
