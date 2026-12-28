---
description: the final state of the side-by-side docs pages — the page kind, where the pages stand, and each page's things, sections and sources
owner: tech-lead
status: active
applies_to: website
last_verified: 2026-12-28
last_updated: 2026-12-28
tags: [website, docs, design]
---

# Side-by-side pages: what is built

## The page kind

`website/WRITING.md` gains a shape beside Concept, Reference, Tutorial and How-to:

- **Side by side** (the group of that name in `concepts/`, at most 1,200 words), in three parts:
  1. **All of them together,** before any heading: what the things have in common and why they are
     confused.
  2. **A section for each thing:** where it can be used, what problem it solves, why a reader may need
     it, how it differs from the ones most like it, with a small example where the form is new. Things
     that only make sense together may share a section.
  3. **The table, as the last section:** a row for each thing, a column for each way they differ.
- **It links to every page it draws on,** each thing in its section and in its row. They stand before
  the reference, so a term of it is said in a clause where it first appears, as on any concept page.
- **It states no fact its references and the pages of its things don't state,** so they can't drift
  apart.
- **These pages look alike on purpose:** the rule against one template for all pages doesn't hold for
  them. Headings still say what their section says.

## Where the pages stand

A group `Side by side` in the `concepts` section of `src/docs/page-list.ts`, its last, with its pages
in the order below. Files are `src/content/docs/concepts/<slug>.md`. `WORDS-AND-EXAMPLES.md` ("Which page explains a term") keeps
each term's home on its single page; the side-by-side pages are homes of no term.

Examples come from the shop of `WORDS-AND-EXAMPLES.md`.

## The sections' order, and the quickstart

- The sections of `page-list.ts` stand in this order: Start, Concepts, Language (the reference, under
  that label), Tutorials, How-to, the std's sections, Tools. `WRITING.md` ("The reader") says so.
- A tutorial or a how-to links each thing of the language it uses to that thing's reference page, where
  it first appears.
- `start/quickstart` links to `/how-to/node-host/` in its text, where it says what runs the program,
  and names it first in its `related`.
- A page ends with its related pages under "Related": the page after it in a section read in order,
  then those its front matter names (`related`, at most seven, earlier pages allowed, never the page
  right after). Every written page's list is chosen by the rule of `website/README.md`: the
  side-by-side page that compares its thing first, and that page names its things' pages back.

## The pages

Each entry: the things compared, each with a section of its own unless they share one, the table's
columns (its first bullet), and the spec files it is written from (its `references`, beside the single
pages it links to). An entry's other bullets are choices a reader faces: the sections of the things say
them where they differ, and they are no headings.

### `words-before-fn` — Words before fn and struct (P2a)

Things: `ista`, `live`, no mark, a mark parameter, `async`, `confined`, `extern`, `sendable` and
`inert` on a function type, `shared`, `sendable` and `live` on an extern struct, `shared struct`.

- Table: the word, where it stands, what it promises.
- Only a mark decides who calls whom.
- One word in two places: `live fn` and `extern live struct`, `sendable fn` and a sendable handle.
- Which words combine, and their order.

From: spec 2.2, 6.1, 6.4, 9.1, 9.2, 17.2, 5.4.

### `starting-work` — Starting work and waiting for it (P2a)

Things: a plain call, an async call with `await`, a future that is held, `select`, `spawn`,
`runtime.delegate`, `runtime.once`, `runtime.run`, `rt.call`, `runtime.commit`.

- Table: where it runs, whether it is saved, what letting go does, what comes back.
- Inside one instance.
- Into another instance.
- Across durable and live code.

From: spec 14, 15.2, 15.4, 16, 17.1, 17.3.

### `passing-values` — Passing values between running code (P2a)

Things: a future, a slot, an inbox with `send` and `sendRevertible`, a shared struct, a message to
an instance, an extern queue.

- Table: one value or many, who waits, whether it crosses instances, what becomes of an unread one.
- One value or a stream.
- Inside an instance or across.

From: spec 15.1, 15.2, 15.3, 5.4, 17.1, 17.2.

### `value-properties` — What a value may do (P2b)

Things: the kind (plain, durable, live), value or handle, sendable, inert, disposable.

- Table: the question, the property, who decides it, what is refused.
- The table names the types that have each property; there is no second table of types.
- A struct takes them from its fields.
- Asking for one in generic code.

From: spec 7.2, 7.4, 9.1, 16, 8.4.

### `changing-and-sharing` — Changing, keeping and sharing data (P2b)

Things: a copy, `clone`, `mut`, `esc`, `&`, a shared struct, `WeakRef`, `transient let`, `using`.

- Table: who sees a change.
- The function's own copy.
- The caller's variable.
- One thing reached from many places.
- Passed along without being written.

From: spec 6.1, 7.1, 7.2, 7.3, 5.4.

### `choosing-a-data-type` — Choosing a type for your data (P2b)

Things: struct, anonymous struct, tuple, enum, union, literal types, type alias, shared struct,
extern struct.

- Table: what it holds, whether it has a name, how it is told apart or taken apart.
- Several values together.
- One of several kinds.
- A closed list of words.
- When a name of its own pays.

From: spec 4.2, 4.3, 4.5, 4.6, 5.2, 5.3, 5.4, 17.2.

### `taking-many-types` — Taking more than one type (P2c)

Things: a union parameter, overloads, `T: Trait`, `any(Trait)`, a shape, `S in Union`, `extends`,
a pack.

- Table: chosen while compiling or while running, mixed types in one list or not, what the body may do.
- Types you can list.
- Any type that can do something.
- Any struct with certain fields.

From: spec 4.2, 6.3, 8.1, 8.2, 8.3, 8.5, 8.6.

### `function-forms` — Every way to write a function (P2c)

Things: a declaration, a method, a static function, a getter, an operator function, an extern, an
overload, the lambda forms, a named lambda, the trailing forms, a function's type.

- Table: the form, how it is written, how it is called.
- Declared with a name.
- Belonging to a type.
- Written in place.
- After the call's parentheses.
- As a type.

From: spec 6.1 to 6.5, 5.2, 8.4, 17.2.

### `missing-and-failing` — Missing values and failures, sign by sign (P2c)

Things: `T?`, `?.`, `??`, `!`, `?`, `try` and `catch`, `is` and `match`, `_ =`, `panic`, `todo`.

- Table: what each does on none, on `Err`, on a bug.
- Carry on with a fallback.
- Pass it up.
- Stop here.

From: spec 10.4, 11.3, 12.
