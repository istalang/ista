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
related:
  - reference/futures
  - reference/slots
  - reference/inboxes
  - reference/shared-structs
  - reference/instances
  - how-to/deliver-events
  - concepts/instances-and-messages
---

Code that runs side by side has to hand values over: a result, a message, a turn. Each thing on this page is a place that both sides can reach, where one puts a value and the other finds it. That is why they look alike, and why a slot is taken for an inbox, or an inbox for a way to reach another instance.

They differ in how many values they carry, in who waits, and in how far they reach. Most belong to the memory of one instance, the running piece of durable work they were made in, and only two reach beyond it.

## A future: one result, once

A [future](/reference/futures/) is a value that arrives later. Calling an async function gives one, and so does a timer:

```ista
ista async fn packed(id: String) -> String:
  const packing = pack(id)       # a future
  await packing
```

It carries exactly one value, from the call to whoever awaits it. The value stays, so a second `await` gives the same one at once. Nobody puts a value into a future by hand, which is what the next two are for.

## A slot: one value at a time, and the sender waits

A [slot](/reference/slots/) is a place for one value. `put` waits until it is empty, and `take` waits until it is full and empties it:

```ista
ista const seat = Slot.create<String>()

ista async fn serve(name: String) -> String:
  await seat.put(name)               # waits until the seat is free
  await time.delay(10m)
  await seat.take()                  # frees it
```

Unlike a future, a slot can be filled again. Unlike an inbox, it makes its sender wait, which fits a turn that one call at a time may have. `read` gives the value and leaves it there, for an answer that several calls need.

## An inbox: any number of messages, and nobody waits to send

An [inbox](/reference/inboxes/) is a queue. `send` adds a message and goes on at once, and `receive` takes the oldest one or waits for it:

```ista
ista const payments = Inbox.create<Int>()

ista fn paid(euros: Int): payments.send(euros)
ista async fn waitForPayment() -> Int: await payments.receive()
```

Messages that come before anyone waits are kept, so nothing is lost by coming early. Each message goes to one receiver. Most programs want an inbox and not a slot, because whoever reports something shouldn't have to wait.

## A revertible message: taken back when nobody needs the answer

[`sendRevertible`](/reference/inboxes/) sends a message that leaves the inbox when its sender lets go of it:

```ista
ista async fn ask(desk: Inbox<String>, answers: Inbox<Bool>) -> Bool?:
  const asked = desk.sendRevertible("May I?")
  await select:
    case answers.receive() as yes: yes
    case time.delay(1d): none
```

A message sent with `send` stays until someone takes it. This one disappears if nobody has read it when `ask` returns. One that was read is final.

## A shared struct: fields that every holder sees

A [shared struct](/reference/shared-structs/) carries no message. It is made once with `new`, and every copy of it leads to the same fields, read and changed with `->`:

```ista
shared struct Counter { name: String, count: Int = 0 }

ista async fn visit(visits: Counter):
  await time.delay(1m)
  visits->count += 1
```

Nobody waits and nobody is told of a change, so it suits a state that several calls keep up to date, and not news that someone waits for.

## A call into an instance: the way across

Futures, slots, inboxes and shared structs [can't be sent](/reference/sendable-values/) to another instance or to the host, because each belongs to one instance's memory. What reaches an instance from outside is a call of one of its functions, by the instance's name. `paid` above is such a function: the host, or [live code](/reference/instances/), calls it in the instance `order-17`, and it sends into the inbox there.

The arguments go as copies, so they must be sendable, as plain data is. The inbox is an `ista const`, which each instance makes for itself, so every order has its own. [Deliver an event to running work](/how-to/deliver-events/) shows the host's side.

## A type of the host's: one thing that all instances share

The host is the application that runs the program. A type declared `extern sendable struct` stands for something of the host's that every instance can reach, such as a queue or a folder:

```ista
extern sendable struct Folder
extern live async fn listFiles(folder: Folder) -> Array<String>
```

Only [externs](/reference/externs/), the functions the host provides, do something with it. Unlike everything above, it may be sent to another instance, and what it carries and who waits is the host's to decide.

## All of them side by side

| Thing | Carries | Who waits | Reaches another instance | An unread value |
| --- | --- | --- | --- | --- |
| a [future](/reference/futures/) | one value, which arrives once and stays | whoever awaits it | no | — |
| a [slot](/reference/slots/) | one value at a time | the sender for room, the taker for a value | no | goes with the slot |
| an [inbox](/reference/inboxes/), with `send` | any number of messages, oldest first | only the receiver | no | is kept until taken, and goes with the inbox |
| [an inbox, with `sendRevertible`](/reference/inboxes/) | a message that can be taken back | only the receiver | no | leaves when its sender lets go of it |
| a [shared struct](/reference/shared-structs/) | fields that every holder reads and changes | nobody | no | — |
| a [call into an instance](/reference/instances/) | its arguments, as copies | the caller, for the result | yes | — |
| an [`extern sendable struct`](/reference/externs/) | what the host's functions take | as the host decides | yes | — |
