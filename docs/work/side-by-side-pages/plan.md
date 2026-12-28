---
description: plan for the docs' side-by-side pages, nine pages that compare look-alike constructs, and the page kind they are written in
owner: tech-lead
status: active
applies_to: website
last_verified: 2026-12-28
last_updated: 2026-12-28
tags: [website, docs, plan]
---

# Side-by-side pages

Nine docs pages that each tell look-alike things apart in one place, and a page kind of their own in
`website/WRITING.md`. What is built: `design.md`.

## Process

One small phase in the lead's session fixes every shared file, then three parallel phases write three
pages each, grouped by the part of the spec they read. Pages are independent once the shared files
exist, so nothing else stays sequential.

- **QA skipped in every phase.** `npm run site` compiles each `ista` fence, holds an `error` fence to
  its code and checks every link and anchor; no behaviour exists beyond that.
- **A reviewer on each page phase,** cold: a comparison page restates other pages, so the risk is a
  wrong or drifting fact, which only a reader of the spec catches.
- **P1 has no review of its own:** the merge review sees it whole.
- **Merge review** over the whole branch, as parallel work demands.

## P1 · Page kind and stubs

The "Side by side" shape in `WRITING.md`, the group in `page-list.ts`, the nine pages as stubs with
their final title, description and references, and the terms' homes in `WORDS-AND-EXAMPLES.md`.

Done when `npm run site` passes with the nine stubs listed, and `WRITING.md` states the shape of
`design.md`, "The page kind".

## P2a · Durable code pages

`words-before-fn`, `starting-work`, `passing-values`.

## P2b · Data pages

`value-properties`, `changing-and-sharing`, `choosing-a-data-type`.

## P2c · Function and type pages

`taking-many-types`, `function-forms`, `missing-and-failing`.

## Acceptance of P2a, P2b and P2c

Each page of the phase, against `design.md`:

- holds the things and the sections its entry lists, and no `stub: true`;
- follows the "Side by side" shape of `WRITING.md`, its word limit included;
- states no fact its references and the single pages don't state, and contradicts none of them;
- links each thing it compares to the page that explains it;
- `npm run site` passes.

A phase edits its own three pages and their setup files only. A shared file that needs a change goes
to the lead.
