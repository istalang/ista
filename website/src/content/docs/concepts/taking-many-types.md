---
title: Taking more than one type
description: 'The ways a function takes more than one type, side by side: a union, overloads, a trait condition, an any type, a shape and a pack. For each, when the type is chosen and what the code may do.'
references:
  - docs/spec/04-types/02-unions.md
  - docs/spec/06-functions/03-overloading.md
  - docs/spec/08-generics-and-traits/01-generics.md
  - docs/spec/08-generics-and-traits/02-traits.md
  - docs/spec/08-generics-and-traits/03-trait-objects.md
  - docs/spec/08-generics-and-traits/05-type-conditions.md
  - docs/spec/08-generics-and-traits/06-shapes.md
related:
  - reference/unions
  - reference/overloads
  - reference/type-conditions
  - reference/any-types
  - reference/shapes
  - reference/packs
  - reference/generics
---

A function that sends a message should work for an email address and for a phone number. A total should add up tickets, rooms and whatever is sold next year. Ista has several ways to let one function take values of more than one type, and at the call they all look the same.

They differ in two things. One is when the type is known: while the program is compiled, or only while it runs. The other is what the body may do with a value whose type it doesn't know. Most of them use a [type parameter](/reference/generics/), a type that each call fills in, written `<T>` after the function's name. What follows its colon is a [condition](/reference/type-conditions/), which says what that type must be.

## A union takes the types you can list

A [union](/reference/unions/), written `Email | Sms`, is a type whose values are those of several types. It fits when you know every type and one function handles them all. Which one a value is, is known only while the program runs, so a `match` finds out:

```ista
struct Email { address: String }
struct Sms { number: String }

fn reach(contact: Email | Sms, text: String):
  match contact:
    case Email as email: sendEmail(email.address, text)
    case Sms as sms: sendText(sms.number, text)
```

A member without a case is an error. Without a test, the body can only use what all members share.

## Overloads give each type a function of its own

[Overloads](/reference/overloads/) are several functions with one name, which take different things. They fit when the code differs for each type and the caller knows which type it has:

```ista
fn send(self: Email, text: String): sendEmail(self.address, text)
fn send(self: Sms, text: String): sendText(self.number, text)
```

The compiler chooses from the types it knows, before the program runs, and never looks at the value inside. So a value of the union fits neither `send`. Take it apart first, as `reach` does, or declare a trait.

## A trait as condition takes any type that can do something

A [trait](/reference/traits/) is a list of functions a type must have. As the condition of a type parameter, it lets the function take every type that has them, and the body may call them:

```ista
trait Notifier:
  fn send(self: Self, text: String)

fn twice<N: Notifier>(person: N, text: String) -> N:
  person.send(text)
  person.send(text)
  person
```

The type is known at each call, while compiling, so `twice` gives an `Email` back for an `Email`.

## `any(…)` holds a mix in one list

An `Array<N>` holds one type: all `Email`, or all `Sms`. The type [`any(Notifier)`](/reference/any-types/) holds a value of any type that meets the trait, so a list of it holds a mix:

```ista
fn announce(people: Array<any(Notifier)>, text: String):
  for person in people: person.send(text)

fn shipped():
  announce([Email{address: "sam@example.com"}, Sms{number: "555"}], "Your order has left.")
```

Here the type is known only while the program runs. You can call the trait's functions and read its getters, and nothing else. A caller also gets an `any(Notifier)` back, not the type it gave. Choose `any` for a mix, and the type parameter for everything else.

## A shape takes any struct with certain fields

A trait asks for functions. A [shape](/reference/shapes/), braces after the colon, asks for fields that a struct stores, and the body may read them:

```ista
struct Item { name: String, price: Int }
struct Room { number: Int, price: Int }
struct Point { x: Int, y: Int }

fn total<S: { price: Int }>(items: Array<S>) -> Int:
  items.reduce(0) fn(sum, item): sum + item.price

fn isOrigin<T extends Point>(point: T) -> Bool: point.x == 0 and point.y == 0
```

`total` takes a list of items or a list of rooms. [`T extends Point`](/reference/type-conditions/) asks the same with the fields of a struct that exists: any struct that has an `x` and a `y`.

As the type of a parameter, the same braces mean something else: a [struct with exactly those fields](/reference/anonymous-structs/). A [getter](/reference/methods/) doesn't count as a field, and an enum, a union or a [shared struct](/reference/shared-structs/) has no shape. For those, use a trait.

## `S in Status` takes one member, and remembers which

A parameter of a union type forgets which member it was given. Two conditions keep it. [`T: Status`](/reference/type-conditions/) gives the caller's own type back, which may be one member or several. [`S in Status`](/reference/member-parameters/) stands for exactly one member, for code that differs for each:

```ista
type Status = "draft" | "sent" | "paid"

fn pick<T: Status>(a: T, b: T) -> T: if a == "draft": b else: a

fn label<S in Status>() -> String:
  match S:
    case "draft": "Not sent yet"
    case "sent": "Waiting for payment"
    case "paid": "Done"
```

`label<"draft">()` gives "Not sent yet". A value whose status is known only while the program runs must be narrowed with a `match` first. If nothing in the result needs the type, a plain `Status` parameter is simpler and does the same.

## A pack takes a function of any parameters

A wrapper around another function should work however many parameters that function has. A [pack](/reference/packs/), a type parameter with three dots, stands for a whole list of types:

```ista
fn logged<...A, R>(label: String, f: fn(...A) -> R, ...args: A) -> R:
  log.info(`calling ${label}`)
  f(...args)

fn area(width: Int, height: Int) -> Int: width * height

fn example() -> Int: logged("area", area, 3, 4)
```

Inside the function nothing is known about the types in a pack, not even how many there are, so it is only for passing them on.

## Side by side

| Write | The type is known | A list of it holds | The body may |
| --- | --- | --- | --- |
| [`contact: Email \| Sms`](/reference/unions/) | while the program runs | a mix of its members | use what all members share, and `match` |
| [two functions `send`](/reference/overloads/) | while compiling, from the arguments | — | use its one type |
| [`<N: Notifier>`](/reference/type-conditions/) | at each call, while compiling | one type | call the trait's functions |
| [`any(Notifier)`](/reference/any-types/) | while the program runs | a mix | call the trait's functions, read its getters |
| [`<S: { price: Int }>`](/reference/shapes/) | at each call, while compiling | one struct type | read those fields |
| [`<T extends Point>`](/reference/type-conditions/) | at each call, while compiling | one struct type | read `Point`'s fields |
| [`<T: Status>`](/reference/type-conditions/) | at each call, while compiling | — | use a `T` where a `Status` is asked |
| [`<S in Status>`](/reference/member-parameters/) | at each call, while compiling | — | count on one member |
| [`<...A>`](/reference/packs/) | at each call, while compiling | — | only pass them on |
