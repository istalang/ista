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
next:
  - reference/type-conditions
  - reference/any-types
  - reference/overloads
---

A function can take values of more than one type in several ways. They look alike at the call, and differ in when the type is known and in what the body may do with the value. Four of them use a [type parameter](/reference/generics/), a type that each call fills in, written `<T>`. What follows its colon is a condition, which says what that type must be.

| Write | The type is known | A list of it holds | The body may |
| --- | --- | --- | --- |
| `contact: Email \| Phone`, a [union](/reference/unions/) | while the program runs | a mix of its members | use what all members share, and `match` for the rest |
| two functions `area`, [overloads](/reference/overloads/) | while compiling, from the arguments | | use its one type |
| `<T: Priced>`, a [trait](/reference/traits/) as [condition](/reference/type-conditions/) | at each call, while compiling | one type | call the trait's functions |
| `any(Notifier)`, an [`any` type](/reference/any-types/) | while the program runs | a mix | call the trait's functions and read its getters, nothing else |
| `<S: { price: Int }>`, a [shape](/reference/shapes/), or `<T extends Point>` | at each call, while compiling | one struct type | read those fields |
| `<S in Status>`, [one member](/reference/member-parameters/) of a union | at each call, while compiling | | count on that one member |
| `<...A>`, a [pack](/reference/packs/), for a function of any parameters | at each call, while compiling | | only pass the arguments on |

## Types you can list

A union takes them in one function, and a `match` finds out which it has. Overloads give each type a function of its own, chosen from the types the compiler knows, so a value of the union fits neither. Take it apart first, or declare a trait.

A `Status` parameter forgets which member it was given. `<T: Status>` gives the caller's type back, and `<S in Status>` stands for exactly one member, for code that differs for each. If nothing in the result needs that type, the plain parameter is simpler.

## Any type that can do something

`<T: Priced>` and `any(Priced)` both accept every type with the trait's functions, even one written later. Choose `any` for a mix in one list, and the type parameter for everything else: it gives the caller back the type it gave.

## Any struct with certain fields

A shape asks for at least these stored fields, in any struct. `<T extends Point>` asks the same with the fields of a struct `Point`. As the type of a parameter, `{ price: Int }` is a [struct with exactly that field](/reference/anonymous-structs/) instead.

A [getter](/reference/methods/) doesn't count as a field, and an enum, a union or a [shared struct](/reference/shared-structs/) has no shape. For those, use a trait.
