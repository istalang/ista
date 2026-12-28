---
title: Choosing a type for your data
description: 'A struct, a tuple, an enum, a union, literal types and a type alias, side by side: what each holds, and which fits data that belongs together or comes in kinds.'
references:
  - docs/spec/04-types/02-unions.md
  - docs/spec/04-types/03-literal-types.md
  - docs/spec/04-types/05-tuples.md
  - docs/spec/04-types/06-type-aliases.md
  - docs/spec/05-declarations/02-structs.md
  - docs/spec/05-declarations/03-enums.md
  - docs/spec/05-declarations/04-shared-structs.md
  - docs/spec/17-programs-and-the-host/02-extern-declarations.md
next:
  - reference/structs
  - reference/enums
  - reference/unions
---

Several types can hold the same data. They differ in whether the parts have names, whether the type is one of its own, and how a value is read.

| Type | Holds | A type of its own | Read with |
| --- | --- | --- | --- |
| a [struct](/reference/structs/): `struct Order { id: String }` | named fields | yes: two with the same fields are two types | `order.id` |
| a [struct without a name](/reference/anonymous-structs/): `{ street: String, city: String }` | named fields | no: the same fields are the same type | `address.city` |
| a [tuple](/reference/tuples/): `(Int, String)` | a few values by position | no | `pair.0`, `const low, high = …` |
| an [enum](/reference/enums/) | one of several named variants, each with its own fields | yes, but no variant is | `match` |
| a [union](/reference/unions/): `Email \| Phone` | a value of one of several types | no: its members are | `match`, `is` |
| [literal types](/reference/literal-types/): `"draft" \| "sent"` | one of a closed list of texts or numbers | no | `match`, `==` |
| a [type alias](/reference/type-aliases/): `type Prices = Map<String, Int>` | what its type holds | no: a name for the same type | as that type |
| a [shared struct](/reference/shared-structs/) | named fields that [every copy leads to](/concepts/changing-and-sharing/) | yes | `counter->count` |
| an [extern struct](/reference/externs/) | nothing the program reads, such as a folder on a disk | yes | host functions only |

## Several values together

A [struct](/reference/structs/) is the usual choice, because its parts have names. A [struct without a name](/reference/anonymous-structs/) fits a small group of fields used in one spot, such as an address inside an order. A [tuple](/reference/tuples/) fits two results of one function. A struct is clearer once there are more than three values, a position needs explaining, or other files use the result.

## One of several kinds

| Choose | When |
| --- | --- |
| an [enum](/reference/enums/) | the cases belong together, have names, and mean little on their own |
| a [union](/reference/unions/) | the members are types already, and are also used on their own |

A value that may be missing is a union too: [`String?`](/reference/optionals/) is `String | None`.

## A closed list of words

[Literal types](/reference/literal-types/) joined with `|` let the compiler check each word, so a misspelled status doesn't compile. They also tell structs apart: two with a `kind` field, `"card"` in one and `"transfer"` in the other, are known by a test of that field. That suits data from outside. For your own, an enum is usually shorter.

## When a name of its own pays

An [alias](/reference/type-aliases/) mixes freely with its type, so `type OrderId = String` doesn't stop a customer's id from being passed for an order's. A struct with one field does, since every struct is a type of its own.

Declare a struct when the type means something of its own, has [methods](/reference/methods/), or needs [annotations](/reference/annotations/), values attached with `@`.
