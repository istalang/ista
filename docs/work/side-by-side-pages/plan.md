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
exist, so nothing else stays sequential. A last phase, asked for after those merged, links the how-tos
and tutorials to the reference.

- **QA skipped in every phase.** The site's build compiles each `ista` fence, holds an `error` fence to
  its code and checks every link and anchor; no behaviour exists beyond that. CI runs that build, so
  no phase runs `npm run site`: a phase stops at lint and the quick tests of `website/src/docs`.
- **A reviewer on each page phase,** cold: a comparison page restates other pages, so the risk is a
  wrong or drifting fact, which only a reader of the spec catches.
- **P1 has no review of its own:** the merge review sees it whole.
- **Merge review** over the whole branch, as parallel work demands.

## P1 · Page kind and stubs

The "Side by side" shape in `WRITING.md`, the group in `page-list.ts`, the nine pages as stubs with
their final title, description and references, and the terms' homes in `WORDS-AND-EXAMPLES.md`. Also
`design.md`, "The sections' order, and the quickstart": How-to before the reference, and the
quickstart's link to the Node host page.

Done when lint and the quick tests of `website/src/docs` pass with the nine stubs listed, `WRITING.md`
states the shape of `design.md`, "The page kind", and the sidebar's order and the quickstart are as
`design.md` says.

## P2a · Durable code pages

`words-before-fn`, `starting-work`, `passing-values`.

## P2b · Data pages

`value-properties`, `changing-and-sharing`, `choosing-a-data-type`.

## P2c · Function and type pages

`taking-many-types`, `function-forms`, `missing-and-failing`.

## P3 · Links from how-tos and tutorials

The docs' order is now Start, Concepts, Language, Tutorials, How-to, the std's sections, Tools, so a
tutorial or a how-to comes after the reference and leans on it. Each of the 24 `how-to/` pages and the
4 `tutorials/` pages links every thing of the language it uses to that thing's reference page, where
the thing first appears on the page (`WRITING.md`, "The reader").

Done when, on each of those pages: every construct, type and std facility of its text and examples that
has a reference page is linked to it at its first mention in the text; no link leads to a page that
doesn't explain the thing; nothing else of the page changed, its word limit holds, and tracker Q273 is
removed. Lint and the quick tests of `website/src/docs` pass. A reviewer examines it; QA is skipped as
in every phase.

## P4 · Every page's next pages

A page's `next` may now name up to seven pages, earlier ones among them (`next-pages.ts`,
`content.config.ts`). Every written page of `start/`, `concepts/`, `reference/`, `tutorials/`, `how-to/`
and `tools/` gets its `next` reviewed against all the pages there are, the nine side-by-side pages
included.

Done when, on each of those pages: `next` names the pages a reader of it most likely wants after it,
most relevant first: the side-by-side page that compares its thing, the pages of the things it builds
on or is confused with, a how-to or tutorial that uses it, the concept behind it; it names no page that
is only loosely related, none twice, never the page right after it in a section read in order, and at
most seven; a page with nothing relevant names none. Only front matter changes. Lint and the quick
tests of `website/src/docs` pass. A reviewer examines it; QA is skipped as in every phase. It runs
beside P3, which changes the same files' text only.

## Acceptance of P2a, P2b and P2c

Each page of the phase, against `design.md`:

- holds the things and the sections its entry lists, and no `stub: true`;
- follows the "Side by side" shape of `WRITING.md`, its word limit included;
- states no fact its references and the single pages don't state, and contradicts none of them;
- links each thing it compares to the page that explains it, and each section to the pages it leads to;
- lint and the quick tests of `website/src/docs` pass.

A phase edits its own three pages and their setup files only. A shared file that needs a change goes
to the lead.
