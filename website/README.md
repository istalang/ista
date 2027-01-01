---
description: how istalang.com is built and how to write a page of its docs (front-matter, checked examples, setups, quoted programs) — read before adding or editing a docs page, a landing section or a program the site shows
owner: tech-lead
status: active
applies_to: website
last_verified: 2026-12-28
last_updated: 2027-01-02
tags: [website, docs, authoring]
---

# istalang.com

The landing page and the docs, built with Astro and Starlight to static files in `dist/`.

- `npm run build` at the root first: the site loads the toolchain as the `@istalang/ista` package, from its build.
- `npm run dev --workspace website` serves it while you write. A changed page, setup or program reloads.
- `npm run site` at the root builds it with every check: the programs, the templates, each page's examples, each link and anchor within the site. Links to other sites aren't opened: a build mustn't fail with somebody else's server.
- `wrangler deploy` in this folder puts `dist/` on Cloudflare. It isn't deployed before the package is on npm.

## Write a page

A page is a Markdown file in `src/content/docs/<section>/`. A new one also goes into `src/docs/page-list.ts`, which holds the order the docs teach in: put it where a reader of the pages before it is ready for it.

```md
---
title: Set a deadline
description: How a workflow stops waiting after a fixed time, with a timer beside what it waits for.
references:
  - docs/spec/15-concurrency/04-select.md
related:
  - how-to/reminders
---
```

- **How to write it** is in `WRITING.md`: what a page answers, its length, its prose, and how to name the language. Its words and the examples' shop are in `WORDS-AND-EXAMPLES.md`.
- **`references`** are the files the page is written from, for whoever rewrites it. The site ends a page with its related pages, under "Related", by title and description, so the text never lists that. Below it stand the cards of the pages before and after this one in the page list; a neighbour that is related is named all the same. **`related`** are the slugs of up to seven others, the most relevant first, an earlier page among them where it is the relevant one: the side-by-side page that compares the page's thing, then what the thing builds on or is confused with, a how-to or tutorial that uses it, the concept behind it. The list is chosen, not complete; a side-by-side page and the pages of its things name each other, so a new one is added at both ends.
- **`description` is the page's answer.** It stands under the title, in search and in `llms.txt`, so the text doesn't repeat it.
- **Remove `stub: true`** when you write a page. It keeps a page out of `llms.txt` and says so on it.
- **Plain Markdown only,** no MDX: each page is also served as Markdown, and a component would be missing there.
- **Headings start at `##`.** In a tutorial each `##` is a numbered step.
- **Link by path,** `/how-to/reminders/`, with the last slash.
- **A rule that surprises** goes in a note where it bites: `:::caution[Watch out]`, closed by `:::`.

### Examples

Every `ista` fence is compiled. What its words mean, and what an example sees of the others, is in `WRITING.md` ("The format"). What the page never shows goes in `<page>.setup.ista` beside it.

### Programs

A program worth running lives in `programs/<name>/`, a package with its own tests, which the suite runs. A page quotes it, never copies it:

```md
::program{file="approval/leave.ista" part="decide"}
```

`part` names lines between `# part: decide` and `# end` in the file, and a part may hold others (`//` in JavaScript). Without it the whole file is shown.

A program that its page builds goes to `builds/` in its folder. Git ignores it, and the program's test makes it.

## The rest

- `src/playground/`: the playground page (`src/pages/playground.astro`), the UI workspace's web shell (`playground/README.md`, "The web shell") with the site's examples: each a program in `programs/`, its host modules in `hosts/`, listed in `examples.ts` and held by `runner.worker.ts` at the same addresses. React, where the rest of the site is Preact, so a TypeScript project of its own.
- `src/docs/`: how a page becomes what its readers get (`page-text.ts`), the std's pages (`std/`), the Markdown twins, and Starlight's replaced components.
- `src/landing/`: the landing, a folder per section with its styles; all of it is still, but the copy button and the choice of a use case. Its programs are in `programs/`, and each marked line is found by its words (`marksIn`), so a program edited past them stops the build. A run is drawn by `lanes/` from a written `Run`, with the playground's marks.
- `src/code-blocks/`: `ista` code coloured by the compiler, for both.
- The std's text is the std's own docstrings. Fix it there.
