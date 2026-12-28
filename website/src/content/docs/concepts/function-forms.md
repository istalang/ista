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
related:
  - reference/functions
  - reference/methods
  - reference/closures
  - reference/trailing-lambdas
  - reference/overloads
  - reference/operator-functions
  - reference/externs
---

Every form on this page is a function: it takes values and gives one back. The forms differ in where the function is written, and that decides how it is called. One has a name that any file can use, one belongs to a type and is called with a dot, and one is written inside the call that needs it.

They are easy to mix up because one function can often be written in several of them. A cart's total can be a method or a getter, and the function you give to `filter` can be a name, a lambda or a block.

## A declaration has a name, defaults and named arguments

A [function](/reference/functions/) declared with `fn` and a name is the form to start from. Only a function at the top level takes defaults, any number of arguments with `...`, and type parameters, and only its call can give an argument by name:

```ista
fn shipping(total: Int, free: Int = 50) -> Int: if total < free: 5 else: 0

fn example() -> Int: shipping(40) + shipping(40, free: 30)
```

Its name without parentheses is the function itself, as a value. Names and defaults belong to the declaration, so a function kept in a variable takes all its arguments, and only by position.

## An extern has a head and no body

An [extern](/reference/externs/) is a function that the program declares and its host provides, such as a look in the shop's database. It is called like any function, and the type in its head is all the compiler knows of it:

```ista
extern fn findOrder(id: String) -> Order?
```

## Overloads share one name

Several functions may have one name when they take different things. They are [overloads](/reference/overloads/), and the arguments of a call choose one while the program is compiled. It saves a `circleArea` beside a `squareArea`:

```ista
struct Circle { radius: Float }
struct Square { side: Float }

fn area(self: Circle) -> Float: 3.14 * self.radius ** 2
fn area(self: Square) -> Float: self.side ** 2
```

## A method, a function of the type and a getter belong to a type

Ista has no classes, so what you can do with a struct are functions beside it. Three forms tie one to a type, and all three are [on one page](/reference/methods/):

```ista
struct Item { name: String, price: Int }
struct Cart { items: Array<Item> }

fn Cart.empty() -> Cart: Cart{items: []}

fn total(self: Cart) -> Int: self.items.reduce(0) fn(sum, item): sum + item.price

fn get isEmpty(self: Cart) -> Bool: self.items.length() == 0
```

- **A method** is a function whose first parameter is named `self`. `cart.total()` and `total(cart)` are the same call.
- **A function of the type** has no `self` and is called through the type: `Cart.empty()`. It suits functions that build a value.
- **A getter** has `get` before its name and is read like a field, `cart.isEmpty`. It runs each time you read it, and it isn't a field, so `==` and JSON don't see it.

A method can't be passed as a value, as a function's name can. Put the call in a lambda or a block.

## An operator's function makes `+` work for your type

An operator such as `+` is a function with a fixed name, here `op_add`. [Declaring it](/reference/operator-functions/) for a type of your own makes the operator work there:

```ista
struct Money { amount: Int, currency: String }

fn op_add(left: Money, right: Money) -> Money: Money{...left, amount: left.amount + right.amount}

fn bill(goods: Money, fee: Money) -> Money: goods + fee
```

`total += fee` works then too, since it is short for `total = total + fee`.

## A lambda is written where it is used

A function such as `filter` takes another function, which decides for each item. A [lambda](/reference/closures/) is that function written in place, without a name. Together with the variables it remembers from around it, it is a closure:

```ista
fn dear(items: Array<Item>, limit: Int) -> Array<Item>:
  items.filter(fn item: item.price > limit)

const factorial = fn go(n: Int) -> Int: if n < 2: 1 else: n * go(n - 1)
```

One parameter needs no parentheses, and several are written `fn(a, b): a + b`. The types come from the place the lambda is given to, so `item` needs none. A lambda takes a name, as `go` here, only to call itself, and that name is seen only inside it. `return` leaves only the lambda, not the function around it.

## A trailing block stands after the call

When a function is the last argument, it can stand [after the parentheses](/reference/trailing-lambdas/), which reads better for a long one. There are three forms:

```ista
fn large(orders: Array<Order>) -> Array<Order>: orders.filter { it.total > 100 }

fn sum(orders: Array<Order>) -> Int: orders.reduce(0) fn(sum, order): sum + order.total

ista fn placeAll(orders: Array<Order>):
  for order in orders: spawn place(order)
```

- **Braces** stand for a lambda, and `it` is the one value the block is given. `return` is refused in them.
- **Parameters after the call** are for a function given several values, or one that leaves early with `return`.
- **A single call without braces** doesn't run here. `spawn place(order)` gives `spawn` something to call, and `spawn` does so in a new instance.

## A function's type says what it takes and gives

A parameter or a field that holds a function [says what it takes and what it gives](/reference/closures/):

```ista
struct Button:
  label: String
  onClick: fn() -> Unit
  onHover: (fn(Int) -> Unit)? = none
```

An async function's type has a [mark](/reference/marks/), the word `ista` or `live`: `ista async fn(String) -> Bool`. A plain function fits where an async one is asked, but not the other way round.

## Side by side

| Form | Written | Called |
| --- | --- | --- |
| [function](/reference/functions/) | `fn shipping(total: Int, free: Int = 50) -> Int: …` | `shipping(40)` |
| [extern](/reference/externs/) | `extern fn findOrder(id: String) -> Order?` | `findOrder(id)` |
| [overloads](/reference/overloads/) | two functions `area` | `circle.area()`: the arguments choose |
| [method](/reference/methods/) | `fn total(self: Cart) -> Int: …` | `cart.total()`, or `total(cart)` |
| [function of the type](/reference/methods/) | `fn Cart.empty() -> Cart: …` | `Cart.empty()` |
| [getter](/reference/methods/) | `fn get isEmpty(self: Cart) -> Bool: …` | `cart.isEmpty` |
| [operator's function](/reference/operator-functions/) | `fn op_add(left: Money, right: Money) -> Money: …` | `goods + fee` |
| [lambda](/reference/closures/) | `fn item: item.price > limit` | by the function it is given to |
| [lambda with a name](/reference/closures/) | `fn go(n: Int) -> Int: …` | `go(n - 1)`, inside itself |
| [trailing block](/reference/trailing-lambdas/) | `orders.filter { it.total > 100 }` | by `filter`, with `it` |
| [block with parameters](/reference/trailing-lambdas/) | `orders.reduce(0) fn(sum, order): …` | by `reduce` |
| [call for later](/reference/trailing-lambdas/) | `spawn place(order)` | by `spawn`, in a new instance |
| [function's type](/reference/closures/) | `fn(Int) -> Unit` | — |
