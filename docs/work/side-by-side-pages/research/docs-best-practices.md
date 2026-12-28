---
description: documentation best practices from the web, including compiler and language docs, compared with istalang.com's writing rules, page list and sampled pages
status: active
last_updated: 2026-12-28
tags: [website, docs, research]
---

# Documentation best practices against istalang.com

Raw research. It does not judge whether a difference matters.

## Method and limits

- Web pages were read through a fetch tool that summarises them, so quoted words are not all checked verbatim.
- Agreement: **many** (3 or more independent sources), **some** (2), **one**.
- Failed fetches: `diataxis.fr/complex-hierarchies`, the Kotlin and Swift docs navigation. Good Docs glossary template and Stripe's own docs were not read (Stripe claims are third-party).
- Pages read: `start/{quickstart,install,why-ista,what-is-ista,coding-agents}`, start of `tour`, `concepts/{awaits-and-commits,function-forms}`, `reference/{awaiting,optionals}`, start of `glossary`, `tutorials/approval`, `how-to/{retry,fix-frozen,deploy}`, `tools/compiler-errors`, headings of other tools pages. Generated std pages were not read.
- Paths below are under `website/`; page paths under `website/src/content/docs/`.

## Source keys

| Key | URL |
| --- | --- |
| DX-T / DX-H / DX-R / DX-E | https://diataxis.fr/tutorials/ , /how-to-guides/ , /reference/ , /explanation/ |
| G | https://developers.google.com/style/highlights (and /headings, /code-samples, /link-text, /procedures, /accessibility) |
| MS | https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice , /scannable-content/ |
| NN | https://www.nngroup.com/articles/how-users-read-on-the-web/ , /technical-jargon/ |
| WTD | https://www.writethedocs.org/guide/writing/docs-principles/ , /beginners-guide-to-docs/ , /docs-as-code/ |
| TGDP | https://gitlab.com/tgdp/templates (tutorial, how-to, troubleshooting) |
| MDN | https://developer.mozilla.org/en-US/docs/MDN/Writing_guidelines/Page_structures/Page_types |
| KAC | https://keepachangelog.com/en/1.1.0/ |
| RFC1567 | https://rust-lang.github.io/rfcs/1567-long-error-codes-explanation-normalization.html |
| RDG | https://rustc-dev-guide.rust-lang.org/diagnostics/error-codes.html |
| RREF | https://doc.rust-lang.org/reference/introduction.html |
| PYREF | https://docs.python.org/3/reference/introduction.html |
| PY | https://docs.python.org/3/ |
| RUST | https://www.rust-lang.org/learn |
| GO | https://go.dev/doc/ |
| TS | https://www.typescriptlang.org/docs/ |
| KT | https://kotlinlang.org/docs/comparison-to-java.html |
| GLEAM | https://gleam.run/documentation/ |
| TEMP | https://docs.temporal.io/troubleshooting/execution-failures |

## Practices followed

| Practice | Sources | Agreement | Evidence |
| --- | --- | --- | --- |
| Separate tutorial, how-to, reference, explanation | DX, Divio, TGDP, MDN | many | `src/docs/page-list.ts` sections Concepts, Language, Tutorials, How-to |
| Second person, active voice, present tense | G, MS | many | `WRITING.md`: "Plain words, active voice, present tense, \"you\"." |
| Short text, no filler or hype | NN, MS, G, DX-R | many | `WRITING.md`: "No filler ... no hype" |
| Front-load the answer; a summary per page | NN, MS, G | many | every page's `description`, shown under the title (`src/docs/components/page-title.astro`) |
| Informative headings, sentence case | G, MS, NN | many | "A losing receive keeps its message" (rule), "Time stands still inside a segment" |
| Descriptive link text | G, MS | many | `WRITING.md`: "from words that say what is there" |
| Define jargon at first use; one word per thing | NN, G, WTD | many | `WORDS-AND-EXAMPLES.md` two tables |
| Examples on pages, introduced by a sentence | G, WTD, MDN, RREF | many | `WRITING.md`: "Code never stands without a sentence before it" |
| Tested code samples; docs as code | WTD, RREF, RDG | many | "A fence says what its code is, and each is compiled"; `::program` quotes tested programs |
| Quickstart and installation, early | TGDP, GO, WTD, TS | many | `start/install.md`, `start/quickstart.md` |
| Visible result in tutorial; say what you will see | DX-T, TGDP | some | `tutorials/approval.md`: "You should see:" |
| Cover prerequisite concepts first | WTD | one | `page-list.ts` banner: "breadth first" |
| Next steps at page end | TGDP, MS | some | generated "Related" (`src/docs/next-pages.ts`) |
| State limits, when not to use | DX-E | one | `start/why-ista.md` "When not to use it" |
| Glossary | MDN, PY, TGDP | many | `reference/glossary.md` |
| Language tour | GO, GLEAM | some | `start/tour.md` |
| Machine-readable/plain-text copy | (no source gathered) | n/a | `llms.txt`, `.md` twins |

## Differences: general

| Practice (one sentence) | Sources | Agreement | What we do |
| --- | --- | --- | --- |
| A tutorial minimises explanation, options and teaching asides | DX-T (DX-H same for how-to); Good Docs allows explanation | some | `tutorials/approval.md` explains in bullet lists after each step, e.g. "**Each request has its own inbox.** It runs as its own instance ...". `WRITING.md`: "explain what is new in it" |
| A tutorial does not announce what the reader will learn | DX-T; opposite: TGDP, MDN require learning outcomes | contested | `WRITING.md` requires "what building it teaches"; page: "Building it teaches you to wait for a person ..." |
| A tutorial speaks as "we" | DX-T; G says "you" | contested | "you" |
| A how-to is action only, without explanation or teaching | DX-H | one | `how-to/retry.md` explains reasons ("So the kind of answer decides"); `how-to/fix-frozen.md` stages a lesson ("## Make one freeze ... Order a globe") |
| Reference is austere: description only, no instruction, opinion or motivation | DX-R, PYREF ("reference, not a tutorial"), RREF | many | `WRITING.md`: reference opens with "the problem in two or three sentences"; `reference/awaiting.md`: "Work that waits a month needs a point from which it can carry on.", "It belongs after a call that shouldn't be repeated" |
| Prerequisites are listed before steps, in their own place | TGDP, MDN, G procedures | many | `WRITING.md` has no rule; inline sentence in `tutorials/approval.md` ("it assumes you have installed Ista") and `start/quickstart.md`; `how-to/retry.md`: none |
| Steps of a procedure are numbered lists | G, MS, TGDP | many | tutorials number `##` headings; `start/quickstart.md` and most of `how-to/fix-frozen.md` use headed prose and code, no numbered steps |
| Code sample lines stay within 80 columns | G (RFC1567 wraps at 80) | some | no rule; about 67 longer lines in `reference/`, 12 in `concepts/` (rough count) |
| No ellipsis to mark omitted code | G | one | `concepts/function-forms.md` table: "`fn total(self: Cart) -> Int: …`" |
| Avoid code terms in headings, or add a noun | G | one | "## `await` waits and saves", "## `T?` and `none`", "## createRuntime" |
| Refer to "preceding/following", not "above/below" | G | one | `reference/awaiting.md`: "while the lines below it work"; `reference/optionals.md`: "use it below" |
| Serial comma | G, MS | some | not used: "The variables, the place in the code and what the program waits for" (`concepts/awaits-and-commits.md`) |
| Images and diagrams have a text alternative | G, WCAG-based Mermaid docs | many | `src/docs/diagrams.ts` adds none; the renderer's output has no title, desc, role or aria (checked); 7 pages have diagrams. `WRITING.md`: "don't walk through it afterwards" |
| Some repetition is accepted (ARID) | WTD | one | `WRITING.md`: "**Say a thing once.**" (side-by-side pages repeat by design) |
| Troubleshooting pages are arranged symptom, cause, fix | TGDP, TEMP, PY | many | partial only: `tools/editors.md` "When nothing shows", `how-to/fix-frozen.md`, `tools/compiler-errors.md`; no troubleshooting page |
| Feedback and upkeep cues: edit link, last-updated date, "was this helpful" | blog sources only | weak | not configured in `astro.config.ts` |

## Differences: compiler and language documentation

| Practice (one sentence) | Sources | Agreement | What we do |
| --- | --- | --- | --- |
| Every error code has its own explanation page | RDG, RUST (Compiler Error Index), RFC1567 | many (mainly Rust) | not found; `tools/compiler-errors.md` covers six errors and code ranges; no `ista explain` seen |
| An error explanation has: description, minimal failing code, why, corrected code | RFC1567 (RDG calls it largely outdated) | some | failing code and why are there; the fix is prose ("Add the case: `case Expired: \"too late\"`"), rarely corrected code |
| A language reference or specification is published and kept apart from guides | RREF, PY, GO, TS | many | the "Language" section is a guide-like reference; `docs/spec/` is not on the site, yet `tools/compiler-errors.md` says "A number in parentheses at its end is a section of the language's specification." |
| The reference states the grammar in a defined notation | PYREF, RREF, GO spec | many | not found |
| Each rule in the reference can be linked (rule ids) | RREF, WTD "addressable" | some | heading anchors only |
| The standard library has its own reference | PY, GO, RUST | many | followed: generated "Built-in types" and "Standard modules" |
| Migration or "coming from X" guides or cheat sheets per source language | TS, GLEAM, KT, GO (module migration) | many | not found; one section in `start/what-is-ista.md` ("Python's shape, with checked types") and one line in `start/tour.md` |
| One-page printable cheat sheet | TS, GLEAM | some | not found on site; `docs/spec/00-cheat-sheet/` in the repo |
| Runnable playground or in-browser tour | RUST docs, GO tour, GLEAM, TS | many | not found |
| Release notes / what's new / edition guide | PY, GO, TS, RUST, KAC | many | not found (no changelog in repo root either) |
| Stability and versioning policy is stated | GO (Go 1 promise), RUST editions | some | not found; only `start/why-ista.md`: "the language still changes." |
| Documentation is versioned to the release | RREF, PY, blog sources | some | not found |
| FAQ | PY, GO; WTD warns against relying on it | contested | not found |
| Style or idiom guide ("Effective X") | GO; Google publishes per-language style guides | some | not found (`ista fmt` covers layout) |
| Glossary is easy to reach | PY (top level) | one | last entry of the collapsed "Language" section |

## Content kinds expected, and where they are

| Kind | Status |
| --- | --- |
| Installation | `start/install.md` |
| Quickstart | `start/quickstart.md` |
| Language tour | `start/tour.md` |
| Comparison with alternatives | `start/why-ista.md` (against workflow libraries) |
| Glossary | `reference/glossary.md` |
| CLI reference | `tools/cli.md` |
| Editor setup | `tools/editors.md` |
| Host API reference | `tools/runtime-api.md`, `tools/tooling-api.md` |
| Std library reference | generated (`src/docs/std/`) |
| Limits | partial: "How large a save can be" in `reference/awaiting.md`, `how-to/limit-code.md` |
| Troubleshooting | partial (see above) |
| Error code index | partial: `tools/compiler-errors.md` |
| Runtime panic and refusal message reference | partial: `tools/runtime-api.md` "Refusals"; no panic list found |
| Search | Starlight's default, not disabled; not checked in a build |
| FAQ | not found |
| Changelog / release notes | not found |
| Upgrade / edition guide | not found |
| Stability policy / project status | not found |
| Migration / "coming from" guides | not found |
| Cheat sheet | not found on site |
| Playground | not found |
| Formal grammar / specification | not found on site |
| Examples gallery | not found on site (`examples/` in the repo) |
| Community, support, how to report a bug, contributing, license | not found in the page list (GitHub icon link only, `astro.config.ts`) |
| Section landing pages | not found (MDN uses them; one source) |
