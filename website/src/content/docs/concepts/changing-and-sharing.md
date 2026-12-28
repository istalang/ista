---
title: Changing, keeping and sharing data
description: 'The ways data is changed, kept and shared, side by side: a copy, clone, mut, esc, a reference, a shared struct and a weak reference. For each, who sees a change.'
references:
  - docs/spec/06-functions/01-function-declarations.md
  - docs/spec/07-variables-and-references/01-variables.md
  - docs/spec/07-variables-and-references/02-value-semantics-and-handles.md
  - docs/spec/07-variables-and-references/03-references.md
  - docs/spec/05-declarations/04-shared-structs.md
next:
  - reference/copies
  - reference/parameter-words
  - reference/shared-structs
---

Data is copied when it is given away, so nobody else sees what you change. Each way around that has a word of its own.

| Written | What it does | Who sees a change |
| --- | --- | --- |
| nothing: `let after = order` | gives a copy | only who made it |
| [`clone(items)`](/reference/copies/) | adds a second holder of a list or a map, which its first change copies | only who made it |
| [`mut items`](/reference/parameter-words/) before a parameter | makes it the function's own copy to change | the function alone |
| [`esc order`](/reference/parameter-words/) before a parameter | says the function keeps the argument after the call | nobody: nothing changes |
| [`&`](/reference/references/): `cart: &Cart` in the head, `&cart` at the call | makes the parameter the caller's variable | the caller |
| [`shared struct`, `Shared<T>`](/reference/shared-structs/) | makes every copy lead to the same fields | everyone with a copy |
| [`WeakRef(inbox)`](/reference/weak-references/) | leads to a value without keeping it alive | everyone, while it exists |
| [`transient let`](/reference/transient-variables/) | shares one variable among a call and the calls inside it | those calls |
| [`using { currency: String }`](/reference/context-parameters/) | takes a value from around the call | nobody: it can't change |

## The function's own copy

Without a word a parameter is constant. A function that changes its list writes [`mut`](/reference/parameter-words/), and one that keeps its argument, in an inbox or a shared struct, writes `esc`. Both words are for the caller: if it goes on using its list, there are two holders, and it writes the [`clone`](/reference/copies/). Only a list or a map that has two holders and is changed asks for one.

## The caller's variable

When a function's purpose is to change what it is given, [`&`](/reference/references/) lets it. Both sides write the sign, so a reader finds each change. It holds for that one call, and the function can't keep it.

## One thing reached from many places

A [shared struct](/reference/shared-structs/) is for one thing that several parts of a program change, such as a counter. It is made with `new` and read with `->`, and `Shared<T>` holds a single value the same way. Both stay in their instance: another instance gets `*counter`, a plain copy of the fields.

A [`WeakRef`](/reference/weak-references/) is for code that reaches a value only while others keep it, such as a list of listeners.

## Passed along without being written

- **A [`transient let`](/reference/transient-variables/)** is one variable for the outermost call of a function and every call inside it. It is gone when that call ends, so it is no cache. What should stay belongs in an [`ista const`](/reference/instances/) or a `Shared`.
- **A [`using` clause](/reference/context-parameters/)** reads a value that `Using{currency: "EUR"} { … }` provides to every call in its block.
