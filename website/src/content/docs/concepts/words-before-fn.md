---
title: Words before fn and struct
description: 'The words that stand before fn and struct, such as ista, live, async, extern and shared, side by side: where each stands, what it promises and which go together.'
references:
  - docs/spec/02-lexical-structure/02-reserved-words-and-modifiers.md
  - docs/spec/06-functions/01-function-declarations.md
  - docs/spec/06-functions/04-function-types-and-closures.md
  - docs/spec/09-marks/01-marks-and-the-data-rule.md
  - docs/spec/09-marks/02-mark-parameters.md
  - docs/spec/05-declarations/04-shared-structs.md
  - docs/spec/17-programs-and-the-host/02-extern-declarations.md
next:
  - reference/marks
  - reference/parameter-words
  - reference/externs
---

Several words can stand before `fn` or `struct`, and two of them, `live` and `sendable`, say one thing before `fn` and another before `struct`.

| Word | Stands before | It says |
| --- | --- | --- |
| none | `fn` | [plain code](/reference/marks/), which calculates and never waits |
| `ista` | `fn`, `async fn`, `const` | [durable code](/reference/marks/), saved at every `await`; a [constant of each instance](/reference/instances/) |
| `live` | `fn`, `async fn` | [live code](/reference/marks/), which waits in memory |
| a type parameter, such as `K` | `fn`, `async fn` | [either mark](/reference/mark-parameters/), chosen by each call |
| `async` | `fn` | the function [can wait](/reference/awaiting/), and a call gives a [future](/reference/futures/), a value that arrives later |
| `confined` | `fn` | the function [changes its parameters and nothing else](/reference/parameter-words/) |
| `extern` | `fn`, `struct`, a value's name | [the host provides it](/reference/externs/), so it has no body |
| `sendable` | `fn` in a type | such a function [may go to another instance](/reference/sendable-values/) |
| `inert` | `fn` in a type | such a function [holds nothing that needs cleanup](/reference/sendable-values/) |
| `live` | `extern struct` | a [value of the host's](/reference/externs/) that belongs to this process, such as a connection |
| `sendable` | `extern struct` | one thing of the host's that [all instances share](/reference/externs/), such as a queue |
| `shared` | `struct` | a struct made with `new`, whose [copies all lead to the same fields](/reference/shared-structs/) |
| `shared` | `extern struct` | a value of the host's that [stays in one instance](/reference/externs/) |

## Only a mark decides who calls whom

A mark is `ista`, `live` or a type parameter in their place. Durable code calls plain and durable functions, live code calls plain and live ones, and [neither calls the other directly](/concepts/durable-and-live/).

No other word changes that. An `async fn` without a mark isn't plain, though: it [takes the mark of the code that calls it](/reference/marks/). An `extern live async fn` is live like any other, so durable code hands it over as a [job](/reference/jobs/).

## `live` and `sendable` stand in two places

Each has two rows above. Before `fn`, `live` is about code: the function waits in memory. Before `extern struct` it is about values, which only live code may hold. Before `fn` in a type, `sendable` lets a function go to another instance. Before `extern struct` it names one thing that every instance reaches.

## Which go together, and in what order

The words stand in any order, each once. `ista fmt` writes them as: `confined`, `extern`, then `sendable`, `inert` or `shared`, then the mark, then `async`.

```text
confined extern fn
extern live async fn
extern shared struct
sendable ista async fn(Order) -> Unit
```

- **`sendable` includes `inert`,** so writing both means `sendable`.
- **`extern` never goes with `ista`,** because a host can't run durable code.
