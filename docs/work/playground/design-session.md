---
description: the session's record, moments and protocol as they stand once the refactor is built — where each lives, the shapes the page reads, who owns a step, when a statement is over and how a timer is named; read before changing the record, a moment, a standing or a wait
owner: playground
status: active
applies_to: src/playground, playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, session, protocol, record]
---

# The session's record, moments and protocol

Settles, of `research/quality-review.md`, E5, E6, Q3-c, Q3-d, Q4-a, D2 to D4, D9, D10, D15 and D16,
and the session lines of `debts.md`. The types below
are the contract: P5f writes them, in the code and in `contracts.md`, before any phase builds on them.
A phase that needs one changed asks the lead, who decides, amends and tells the others.

## Folders

| Folder | Holds |
|---|---|
| `src/playground/protocol/` | types alone, but for `Answered`'s two readers and the version |
| `src/playground/record/` | the ring a stream's record is kept in, on both sides of the runner: `stream-steps`, `step-window`, `future-causes`, `calls-held`, `calls-lost` |
| `src/playground/history/` | what is derived from moments and steps, for session and page alike |
| `src/foundation/structures/` | `Pending` and `LastKept`, of no one feature |

`protocol/` imports neither `history/`, `session/` nor `page/`: `StepWay` moves in, `refused` moves
beside `Answered`, `standInStatesKept` moves beside the log that keeps them.

## Small mechanisms, one each

- **`Pending<Id, Answer>`**: asks waiting for their answer by id; settled by id, all of them when
  the other side is lost. Four users: the runner's link, calls into contexts, connected stand-ins,
  the page's worker transport.
  It is exported by `@istalang/ista/playground` beside the transports, for the last of them.
- **`LastKept<Item>`**: the newest N in order, dropping without moving the rest. Users: the event
  log's passing events, the page's logs, the stands kept by step, the ended futures.
- **`resultOf(answered)` and `refusalOf(answered)`**, beside `Answered`: the one reading of a
  command's answer.

## The wire

- **Version.** `Hello` carries `protocol: number`; a page that knows another says so and reloads once.
- **What is awaited** is a union by kind, no field optional that its kind always has:

  ```ts
  type Awaited =
    | { kind: 'timer'; timer: number; until: number }
    | { kind: 'instance'; instance: string }
    | { kind: 'call'; call?: number; standIn?: string }
    | { kind: 'job'; call?: number; standIn?: string }
    | { kind: 'other' };
  ```

- **A wait on a timer has an identity,** to be shown by: the future it fills, by its id in the run
  that made it, as an external call's. The runtime's wait tells it, Clock's rows and where a timer
  was made are keyed by it, and two timers of one instant are two.
- **What fires is an instant, not a timer:** the runtime fires all of a run's timers of one instant
  together, or a `select` would decide as no clock could. What the session asks the runner to fire
  stays `TimerNamed`, `{ of, at }`.
- **One rule of the timers that wait:** those some start or context awaits, each by its identity,
  read off the standing waits by one function of `history/`, for the pace, the Clock at the present
  and the Clock in the past. The runner tells none of its own.
- **A failure** is `Failure { message; trace: TraceLine[] }`, once. The runner reads a trace's text;
  a run that panicked names its start and message, its trace being that start's.

  ```ts
  interface Failure { message: string; trace: readonly TraceLine[] }

  type RunEnd =
    | { how: 'stopped' } | { how: 'finished' }
    | { how: 'crashed'; call: number }
    | { how: 'panicked'; start: string; message: string }
    | { how: 'failed'; message: string };
  ```

- **`AppRequest`** is derived from `Turn`.
- **A start says `isMain: boolean`,** so no reader compares a name with `'main'`.

## Standing and moments

- **One map of streams.** A start and a context are one kind of entry, keyed by `streamOf`, and end
  by one function whatever ended them.
- **The wait a stream stands on** is chosen by one function of `history/`: the first naming a
  frame, else the first. Session and page both call it.
- **A moment says a thing once.** `stood` holds the waits and the error; `what` keeps its kind and
  only what `stood` cannot say (the function called, what was answered or saved and its outcome,
  and what a call returned: a call into a context that still waits returns its value and leaves
  the wait standing, so the value is what happened, not how the stream stands).

  ```ts
  type MomentWhat =
    | { kind: 'began' | 'awaited' | 'failed' | 'unsettled' | 'ran' }
    | { kind: 'returned'; value?: RecordedValue }
    | { kind: 'called'; function: string }
    | { kind: 'answered'; on: Awaited; outcome?: Outcome }
    | { kind: 'saved'; awaited?: Awaited; outcome?: Outcome };

  interface Standing {
    state: 'running' | 'waiting' | 'resting' | 'returned' | 'unsettled' | 'failed';
    waits: readonly WaitShown[];
    returned?: RecordedValue;
    error?: Failure & { frame?: number };
  }
  ```

- **Inside the session, how a stream ended is one fact:** `end?: { what, at? }`, no `endedAt` beside it,
  made by the one function that ends a stream.
- **Moments are dense.** The page's projection holds them in order and gives out no hole.
- **A crash across streams** is told in the order it happened: the context's `answered` and
  `failed`, then the start that awaited it.

## Who owns a step

- **Every step belongs to a stop of its own stretch.** A start's stream may run lines while the
  start itself awaits: it serves its contexts' jobs. As the runner goes quiet, a stream that ran
  lines and has no stop of its own there is told one, `{ kind: 'ran' }`: it stands as it stood.
  So no step waits for its owner until the start's next stop, days later.
- **`ownerOf(moments, stream, step)`** in `history/` is the one search; a step with no owner yet is
  of the present, and each caller says what it does with that.

## A statement, when it is over and what it changed

- **The session says it:** a statement's step carries `over?: number`, the step that ended it: the
  next of its frame that is no call, the frame's return or its unwinding; none while it is open. A place shows what a statement
  wrote only from `over` on. The page infers nothing from the shape of the steps.
- **A `case` that binds is a statement,** at its own line: the lowering begins one there, so what it
  binds is shown there and a step stands on the arm taken.
- **A stack at any step is whole down to the start's own frame:** a frame whose caller ended hangs
  under the nearest caller still running, in the stream as a frame ends
  (`record/calls-held.ts`) and in the recorder as it tells a call late, one rule. The runtime
  opened by the program itself is no exception. Rejected: the run telling a callee's unwinding
  before its caller's. Real runs break a stack three ways, and order mends one: a caller that
  *returned* before its async callee, having given its future on (the fixture's block returns,
  then the `send` it made); `_serve` unwound before `_serveInstance`, each stopped by itself; and
  `_serve` told late under an `open` long returned.
- **One walk up a chain of callers,** `callersOf`, for the ring, the steps and the calls told.
- **One walk** of a step to what is told, for the outline and the whole step alike.

## Pacing

- **A quiet call** (`CallWords.quiet`, a stand-in's own plumbing) is no stop: paused, its answer
  passes by itself, and no step ends at it. `next` neither names nor holds it.

## The logs' values

A log's fields are read off the record where it holds them: the inputs of the call of `std:log`
the program wrote, the outermost of that module's still running (the `write` inside it has JSON
already), that had begun as the line was written (`LogTold.recorded` says where that was). So a
`Decimal` or a time reads in Logs as in Variables, with no change to `std:log`. The `log` event
carries them beside its JSON (`recorded?: RecordedValue`), and the JSON stays what was logged:
a type may write its own another way (`toJson`, a card masked), so a page writes the JSON and takes
of the record only what a text of it is, where the value's own JSON is that text. A log the record holds no such call
of (`write` called with JSON made elsewhere, a line with no fields) is shown from its JSON as
today.

## Rejected

- **A step per variable written:** every write of a loop would be a place of the record, for a value
  no line of the page stands between.
- **A wider key for a timer** (its waiter, its instant, its line): two timers of one line still share it.
- **Folding `Awaited`'s `call` and `job` into one kind:** a job's result is awaited before any call of
  it is open, and the words differ.
