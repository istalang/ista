---
title: What a value may do
description: 'What decides where a value may go, side by side: its kind, whether it is a value or a handle, and whether it is sendable, inert or cleaned up. With the common types compared.'
references:
  - docs/spec/07-variables-and-references/02-value-semantics-and-handles.md
  - docs/spec/07-variables-and-references/04-sendable-and-inert-types.md
  - docs/spec/09-marks/01-marks-and-the-data-rule.md
  - docs/spec/16-lifetimes-and-disposal/00-lifetimes-and-disposal.md
  - docs/spec/08-generics-and-traits/04-built-in-traits.md
next:
  - reference/sendable-values
  - reference/disposal
  - reference/marks
---

The compiler works out five things about a value from what its type is made of. They are easy to mix up, because every value has all five.

| The question | The word for it | Decided by | Refused |
| --- | --- | --- | --- |
| Does a copy lead to the same thing? | a [handle](/concepts/values-and-handles/) if so, else a value | the type's declaration | changing a list with two holders without a `clone` |
| Which code may hold it? | its kind: plain, durable or live | what it holds | a function without that [mark](/reference/marks/) |
| May it go to another instance? | [sendable](/reference/sendable-values/) | its parts | `spawn` or a job given it |
| Does it hold anything that needs cleanup? | [inert](/reference/sendable-values/) if not | its parts | an `inert fn` that uses it |
| Is something done when nothing holds it? | it has a [cleanup](/reference/disposal/) | its type | the value alone on a line |

## Common types side by side

| Type | A copy is | Can leave its instance | Needs cleanup |
| --- | --- | --- | --- |
| `Int`, `String`, `Bool` | a value | yes | no |
| a struct, an enum, a tuple, `Array`, `Map` | a value | if every part can | if a part does |
| [`Future`](/reference/futures/) | a handle | no | yes: the call stops |
| [`Inbox`](/reference/inboxes/), [`Slot`](/reference/slots/) | a handle | no | yes: it goes, with what is in it |
| `Shared`, a [shared struct](/reference/shared-structs/) | a handle | no | with a [`dispose`](/reference/disposable-types/), or if a part does |
| [`WeakRef`](/reference/weak-references/) | a handle | no | no |
| [`Instance`](/reference/instances/) | a handle | yes | no |
| a [function](/reference/closures/) | the function, with the variables it remembers | as a `sendable fn` | unless it is an `inert fn` |

A future of durable code, an inbox, a slot and a timer are durable, and an open connection is live. A function as a value is plain whatever its mark, because holding it calls nothing.

## A struct takes them from its fields

Two of the five are declared: a handle with `shared` before `struct`, and a cleanup with a [`dispose`](/reference/disposable-types/) beside a [shared struct](/reference/shared-structs/). The kind, and whether a value is [sendable or inert](/reference/sendable-values/), follow from the fields, and one field is enough. A struct with an inbox in it is still a value, but it is durable, can't leave its instance and needs cleanup. The same holds for a list, a map, a tuple and a union.

## Asking for one in generic code

A type parameter, the `T` of a [generic function](/reference/generics/), may stand for any type. Code that needs one of these says so, with one of the [built-in traits](/reference/built-in-traits/):

- **`T: Sendable`** for a value it sends, and `sendable fn` for a function.
- **`T: Inert`** for a value that holds nothing with a cleanup, and `inert fn` for a function.
- **`T: Disposable`** for a value that has a cleanup, as `WeakRef<T>` asks.
- **A [mark parameter](/reference/mark-parameters/)** for code that serves durable and live callers alike.
