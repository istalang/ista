---
title: Every way to write a function
description: 'Every way to write a function, side by side: declared with a name, belonging to a type, written in place, after a call''s parentheses, and as a type.'
references:
  - docs/spec/06-functions/01-function-declarations.md
  - docs/spec/06-functions/02-methods-and-static-functions.md
  - docs/spec/06-functions/03-overloading.md
  - docs/spec/06-functions/04-function-types-and-closures.md
  - docs/spec/06-functions/05-trailing-lambdas.md
  - docs/spec/05-declarations/02-structs.md
  - docs/spec/08-generics-and-traits/04-built-in-traits.md
  - docs/spec/17-programs-and-the-host/02-extern-declarations.md
next:
  - reference/functions
  - reference/closures
  - reference/trailing-lambdas
---

A function can be written in many forms, and where it is declared decides how it is called.

| Form | Written | Called |
| --- | --- | --- |
| a [function](/reference/functions/) | `fn shipping(total: Int) -> Int: …` | `shipping(40)` |
| a [method](/reference/methods/) | `fn total(self: Cart) -> Int: …` | `cart.total()`, or `total(cart)` |
| a [function of the type](/reference/methods/) | `fn Cart.empty() -> Cart: …` | `Cart.empty()` |
| a [getter](/reference/methods/) | `fn get isEmpty(self: Cart) -> Bool: …` | `cart.isEmpty` |
| an [operator's function](/reference/operator-functions/) | `fn op_add(left: Money, right: Money) -> Money: …` | `goods + fee` |
| an [extern](/reference/externs/) | `extern fn findOrder(id: String) -> Order?` | `findOrder(id)` |
| [overloads](/reference/overloads/) | `fn area(self: Circle)` beside `fn area(self: Square)` | `circle.area()`: the arguments choose |
| a [lambda](/reference/closures/) | `fn item: item.price > limit`, `fn(a, b): a + b` | by the function it is given to |
| a lambda with a name | `fn go(n: Int) -> Int: …` | `go(n - 1)`, inside itself only |
| a [trailing block](/reference/trailing-lambdas/) | `orders.filter { it.total > 100 }` | by `filter`, with `it` |
| a block with parameters | `orders.reduce(0) fn(sum, order): sum + order.total` | by `reduce` |
| a call for later | `spawn place(order)` | by `spawn`, in a new instance |
| a [function's type](/reference/closures/) | `fn(Int) -> Unit`, `ista async fn(String) -> Bool` | |

## Declared with a name, it has defaults and named arguments

Only a function at the top level takes defaults, a `...` list and type parameters. Names and defaults belong to the declaration, so a function kept in a variable takes all its arguments by position. An extern has a head and no body, because the host provides it.

## A method stands beside its type

The name `self` for the first parameter makes a function a method, in any file and for any type. A function of the type has no `self`, which suits one that builds a value. A getter is read like a field but isn't one, so `==` and JSON don't see it. A method can't be passed as a value: put the call in a block.

## Written in place, it takes its types from there

A lambda is a function without a name, written where it is used, and a closure once it remembers variables around it. Its parameters' types come from the place it is given to, so you write them only where there is none, as in a constant. It needs a name only to call itself.

## After the parentheses when it is the last argument

A trailing block is a lambda in braces after the call. `return` is refused in it. The form with parameters is for several values, or to leave early. Without braces, a single call is handed over and runs later.

## A type says what the function takes and gives

An async function's type has a [mark](/reference/marks/), the word `ista` or `live`. A plain function fits where an async one is asked, but not the other way round.
