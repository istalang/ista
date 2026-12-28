---
title: Choosing a type for your data
description: 'A struct, with or without a name, a tuple, an enum, a union, literal types, a type alias, a shared struct and an extern struct, side by side: what each holds and when it fits.'
references:
  - docs/spec/04-types/02-unions.md
  - docs/spec/04-types/03-literal-types.md
  - docs/spec/04-types/05-tuples.md
  - docs/spec/04-types/06-type-aliases.md
  - docs/spec/05-declarations/02-structs.md
  - docs/spec/05-declarations/03-enums.md
  - docs/spec/05-declarations/04-shared-structs.md
  - docs/spec/17-programs-and-the-host/02-extern-declarations.md
related:
  - reference/structs
  - reference/enums
  - reference/unions
  - reference/tuples
  - reference/anonymous-structs
  - reference/literal-types
  - reference/shared-structs
---

The same data can often be written as several types. Two results of a function fit a tuple or a struct, an order's status fits a list of words or an enum, and a customer's contact fits a union or an enum. All of these put values together or choose between them, which is why one is taken for another.

They differ in three things: whether the parts have names, whether the type is one of its own or the same as any other built alike, and how a value is read.

## A struct: named fields that belong together

A [struct](/reference/structs/) groups fields into one value whose parts have names. It is the usual choice for data that belongs together and that several functions use:

```ista
struct Item { name: String, price: Int }

struct Order:
  id: String
  items: Array<Item>
  total: Int
```

A field is read with a dot, `order.total`. Every declared struct is a type of its own: two structs with the same fields are still two types. That sets it apart from a struct without a name.

## A struct without a name: a few fields in one spot

A struct type can be [written in place](/reference/anonymous-structs/), as its fields in braces. It fits a small group that is used in one spot, where a declared struct would need a name and a place of its own:

```ista
struct Delivery:
  id: String
  address: { street: String, city: String }

const delivery = Delivery{id: "order-17", address: struct{street: "Dam 1", city: "Amsterdam"}}
```

The value is built with the word `struct` before the braces, because braces alone are a block of code. Two such types with the same fields are one type, in whatever file they are written. So nothing keeps one address apart from another pair of street and city, which a declared struct would.

## A tuple: a few values by position

A [tuple](/reference/tuples/) is a few values in parentheses, known by their position. It is for giving back two results from a function without declaring a struct for them:

```ista
fn bounds(prices: Array<Int>) -> (Int, Int): (prices[0], prices[prices.length() - 1])

fn spread(prices: Array<Int>) -> Int:
  const low, high = bounds(prices)
  high - low
```

`const low, high = …` gives each part a name, and `pair.0` reads one by position. A struct is clearer once there are more than three values, a position needs explaining, or other files use the result.

## An enum: one of several named forms

An [enum](/reference/enums/) is a type whose value is exactly one of several named forms, called variants, each with its own fields. It fits data that comes in kinds, where one struct would have fields that mean something only sometimes:

```ista
enum Payment:
  Paid(by: String, amount: Int)
  Declined(reason: String)
  Expired

fn describe(payment: Payment) -> String:
  match payment:
    case Paid(by, amount): `${by} paid ${amount} euros`
    case Declined(reason): `declined: ${reason}`
    case Expired: "nobody paid"
```

`match` runs the case for the form the payment has, and a missing case doesn't compile. The enum is a type, but a variant isn't, so no parameter can ask for a `Paid`. Where each form should be a type of its own, a union fits better.

## A union: one of several types

A [union](/reference/unions/) is a type whose values are those of several types, joined with `|`. It is for a value that may be one of several things which already have types of their own:

```ista
struct Email { address: String, name: String }
struct Phone { number: String, name: String }

type Contact = Email | Phone

fn reach(contact: Contact, text: String):
  match contact:
    case Email as email: sendEmail(email.address, text)
    case Phone as phone: sendText(phone.number, text)
```

An `Email` goes in as it is, and `match` tells the members apart. A field that every member has, such as `name`, is read without a test. Choose a union when the members are types already and are also used on their own, and an enum when the cases belong together, have names, and mean little on their own. A value that may be missing is a union too: [`String?`](/reference/optionals/) is `String | None`.

## Literal types: a closed list of words

A [literal type](/reference/literal-types/) is a type with a single value, such as the text `"draft"`. Joined in a union, literal types make a closed list of allowed words or numbers, so a misspelled status doesn't compile:

```ista
type Status = "draft" | "sent" | "paid"

fn label(status: Status) -> String:
  match status:
    case "draft": "Not sent yet"
    case "sent": "Waiting for payment"
    case "paid": "Done"
```

A `Status` can go wherever a `String` is expected. A text from outside must be tested first, because it could be anything. Literal types also tell structs apart: two with a `kind` field, `"card"` in one and `"transfer"` in the other, are known by a test of that field. That suits data that comes from outside with such a field in it. For your own data, an enum is usually shorter.

## A type alias: another name for the same type

A [type alias](/reference/type-aliases/) gives a type another name, with the word `type`. It is for long types that you would otherwise repeat:

```ista
type Prices = Map<String, Int>

fn priceOf(prices: Prices, product: String) -> Int: prices.get(product) ?? 0
```

`Prices` and `Map<String, Int>` are one type, so the names mix freely. An alias therefore protects nothing: `type OrderId = String` doesn't stop a customer's id from being passed for an order's. A struct with one field does, since every struct is a type of its own. Declare a struct, too, when the type means something of its own, has [methods](/reference/methods/), or needs [annotations](/reference/annotations/), values attached with `@`.

## A shared struct: fields that every copy leads to

All the types above are values, so whoever is given one has a copy. A [shared struct](/reference/shared-structs/) is made once and reached from many places, and a change made in one place is seen in all:

```ista
shared struct Counter { count: Int = 0 }

fn visit(counter: Counter): counter->count += 1
```

It is made with `new Counter{}`, and `->` reads or changes a field where a plain struct has a dot. It is no way to group data, but the choice for one thing that several parts of a program change. [Changing, keeping and sharing data](/concepts/changing-and-sharing/) compares it with the other ways to do that.

## An extern struct: a type only the host understands

Some things have no form in the language, such as a folder on a disk. An [extern struct](/reference/externs/) gives them a type without fields, and only functions that the host provides make one or do something with it:

```ista
extern sendable struct Folder

extern live async fn openFolder(path: String) -> Folder
```

The program passes a `Folder` on unchanged. The word before `struct` says how it behaves, and `sendable` here means that all instances share the folder.

## The types side by side

| Type | Holds | A type of its own | Read with |
| --- | --- | --- | --- |
| [struct](/reference/structs/) | named fields | yes: the same fields are still two types | `order.id` |
| [struct without a name](/reference/anonymous-structs/) | named fields | no: the same fields are the same type | `address.city` |
| [tuple](/reference/tuples/) | a few values by position | no | `pair.0`, `const low, high = …` |
| [enum](/reference/enums/) | one of several named variants, each with its own fields | yes, but no variant is | `match` |
| [union](/reference/unions/) | a value of one of several types | no: its members are | `match`, `is` |
| [literal types](/reference/literal-types/) | one of a closed list of texts or numbers | no | `match`, `==` |
| [type alias](/reference/type-aliases/) | what its type holds | no: a name for the same type | as that type |
| [shared struct](/reference/shared-structs/) | named fields that every copy leads to | yes | `counter->count` |
| [extern struct](/reference/externs/) | nothing the program reads | yes | host functions only |
