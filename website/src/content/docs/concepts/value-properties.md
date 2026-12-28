---
title: What a value may do
description: 'What decides where a value may go, side by side: its kind, whether it is a value or a handle, and whether it is sendable, inert or cleaned up.'
references:
  - docs/spec/07-variables-and-references/02-value-semantics-and-handles.md
  - docs/spec/07-variables-and-references/04-sendable-and-inert-types.md
  - docs/spec/09-marks/01-marks-and-the-data-rule.md
  - docs/spec/16-lifetimes-and-disposal/00-lifetimes-and-disposal.md
  - docs/spec/08-generics-and-traits/04-built-in-traits.md
related:
  - reference/sendable-values
  - concepts/values-and-handles
  - reference/marks
  - reference/disposal
  - reference/disposable-types
  - concepts/lifetimes
---

An order and an inbox can both be given to a function, but they behave differently from then on. The order is copied, any code may hold it, it can go to another instance, and nothing happens when it is dropped. For the inbox, none of that is true. Five properties of a value say which holds, and the compiler works them out from the value's type.

They are taken for one another because they often come together: an inbox is a handle, it is durable, it can't leave its instance and it needs cleanup. Each is still a question of its own. An `Instance` is a handle that can leave, and a `Shared<Int>` is one that needs no cleanup. Two of the five are declared, and the other three follow from the fields of a type, where one field is enough.

## Value or handle: whether a copy leads to the same thing

A value is yours alone. Numbers, text, structs, enums, lists and maps are values, so whoever gets one gets a copy, and no function can change the one you have. A [handle](/concepts/values-and-handles/) leads to one thing that everyone means: an inbox, a slot, a running call, an `Instance`. Copying it copies only the way there, and `==` asks whether two handles lead to the same thing.

A handle of your own is declared, as a [shared struct](/reference/shared-structs/):

```ista
shared struct Counter { count: Int = 0 }

fn visit(counter: Counter): counter->count += 1
```

`->` reads or changes a field behind the handle, where a plain struct has a dot. This is the only one of the five that is about copying. A struct with a handle in one of its fields is still a value: its copy is a second struct, which leads to the same inbox.

## The kind: which code may hold it

Durable code is saved and live code belongs to a running process, so a value that only one of them can keep must stay with it. That is the value's kind: plain, durable or live. A future of durable code, an inbox, a slot and a timer are durable. An open connection is live. Most values are plain, and so is a function as a value, because holding it calls nothing.

A function that touches a value of a kind needs that kind's [mark](/reference/marks/), the word `ista` or `live` before `fn`, even if it never waits. `Desk` holds an inbox, so this is refused although it only reads the name:

```ista error 5609
from '/std/inbox' import Inbox

struct Desk { name: String, questions: Inbox<String> }

fn label(desk: Desk) -> String: "Desk " + desk.name
```

With `ista fn label` it compiles. One struct can't hold both kinds, because no code could then touch it. The kind is about code inside one instance, where sendable is about leaving it. Generic code that serves durable and live callers alike takes a [mark parameter](/reference/mark-parameters/).

## Sendable: whether it may go to another instance

Instances share no memory, so what goes from one to another goes as a copy. A [sendable](/reference/sendable-values/) value is data that is complete by itself: numbers, text, and structs, enums, tuples, lists and maps of them. A handle can't leave, since a copy elsewhere couldn't lead back to the same thing, and one part that can't leave keeps the whole value in:

```ista error 5644
ista fn start():
  const counter = new Counter{}
  spawn visit(counter)
```

`spawn` starts a new instance, so it takes sendable values only. The same holds for a call into an instance and for what a job is given. An `Instance` is the handle that can leave, so that others can wait for its end. A function leaves only as a `sendable fn`, and generic code that sends a `T` asks for `T: Sendable`.

## Inert: whether it holds anything that needs cleanup

[Inert](/reference/sendable-values/) is a wider group than sendable: values that hold nothing with a cleanup, at any depth. Every sendable value is inert, and so is a `Shared<Int>`, which stays in its instance but holds only a number. A future or an inbox isn't.

You meet the word in libraries that keep a function you give them, as in `fn onChange(listener: inert fn() -> Unit)`. Such a function may use inert values only. If it could hold a call or an inbox, it might hold the very thing that keeps it, and neither would ever be let go of. Being inert says what a value holds, where a cleanup says what the value itself does.

## A cleanup: what happens when nothing holds it

Some values do something when their last holder [lets go](/reference/disposal/). A running call stops at its `await`, a timer ends, an inbox or a slot goes with what is in it. Plain values, such as numbers, text and lists of them, need nothing.

A type of your own gets a cleanup from a function named [`dispose`](/reference/disposable-types/) beside it:

```ista
shared struct Lease { table: Int }

fn dispose(self: Lease): freeTable(self->table)
```

Only a shared struct can have one, because a plain struct is copied and has no single last holder. A value that needs cleanup can't stand alone on a line, since it would end on the spot. A [`WeakRef`](/reference/weak-references/), which leads to a value without holding it, asks for a type with a cleanup: `WeakRef<T: Disposable>`.

## The five side by side

| Property | The question | Decided by | Has it | Refused |
| --- | --- | --- | --- | --- |
| [handle](/concepts/values-and-handles/) | Does a copy lead to the same thing? | the type's declaration | inboxes, slots, futures, shared structs, `Instance` | a dot on a shared struct |
| [kind](/reference/marks/) | Which code may hold it? | its fields | durable: futures of durable code, inboxes, slots, timers; live: connections | a function without the mark |
| [sendable](/reference/sendable-values/) | May it go to another instance? | its fields | plain data, `Instance`, a `sendable fn` | `spawn` given a handle |
| [inert](/reference/sendable-values/) | Does it hold nothing with a cleanup? | its fields | every sendable value, `Shared<Int>`, an `inert fn` | an `inert fn` that uses a future |
| [cleanup](/reference/disposal/) | Is something done when nothing holds it? | a `dispose` beside the type | running calls, timers, inboxes, slots | the value alone on a line |
