---
title: Passing values between running code
description: 'A future, a slot, an inbox, a shared struct and a message to an instance, side by side: how many values each carries, who waits, and whether it reaches another instance.'
references:
  - docs/spec/15-concurrency/01-slots.md
  - docs/spec/15-concurrency/02-futures-and-resolvers.md
  - docs/spec/15-concurrency/03-inboxes.md
  - docs/spec/05-declarations/04-shared-structs.md
  - docs/spec/17-programs-and-the-host/01-program-structure.md
  - docs/spec/17-programs-and-the-host/02-extern-declarations.md
next:
  - reference/inboxes
  - reference/slots
  - how-to/deliver-events
---

Futures, slots, inboxes and shared structs all take a value from one piece of running code to another. They differ in how many values they carry, who waits, and how far they reach.

| Thing | Carries | Who waits | Reaches another instance | An unread value |
| --- | --- | --- | --- | --- |
| a [future](/reference/futures/) | one value, which arrives once and stays | whoever awaits it | no | — |
| a [slot](/reference/slots/) | one value at a time | the sender until it is empty, the taker until it is full | no | goes with the slot |
| an [inbox](/reference/inboxes/), with `send` | any number of messages, oldest first | only the receiver | no | is kept until taken, and goes with the inbox |
| an inbox, with `sendRevertible` | a message that can be taken back | only the receiver | no | leaves the inbox when its sender lets go of it |
| a [shared struct](/reference/shared-structs/) | fields that every holder reads and changes | nobody | no | — |
| a [call into an instance](/reference/instances/) | its arguments, as copies | the caller, for the result | yes | — |
| an [`extern sendable struct`](/reference/externs/), such as a queue of the host's | what the host's functions take | as the host decides | yes: all instances share it | — |

## One value or many

A future is for one result. Its value stays, so a second `await` gives the same value at once.

A slot also holds one value, but it can be emptied and filled again, and its sender waits for room. That fits a turn that one call at a time may have.

An inbox is for a stream. Each message goes to one receiver, and the sender never waits. Two modules build on it: with [`/std/fanout`](/std/fanout/) every listener gets each message, and with [`/std/rpc`](/std/rpc/) a message gets an answer.

A shared struct carries no message. Every holder sees its fields as they are now.

## Inside an instance or across

Futures, slots, inboxes and shared structs belong to the memory of one instance, and [none of them can be sent](/reference/sendable-values/) to another instance or to the host.

Another instance, or the host, calls a function in the instance by its name, and that function sends into an inbox there. The inbox is an `ista const`, which each instance makes for itself, so every order has its own. [Deliver an event to running work](/how-to/deliver-events/) shows the host's side.

What goes across is copied. An `Instance`, which `spawn` gives, is one handle that may go along, so that others can wait for that instance's end.
