---
description: what the playground's workspace is (the page built into the toolchain's package), how it builds and how it is tested — read before adding a folder, a dependency, a build output or a browser test to playground/, or putting a playground in a page
owner: tech-lead
status: active
applies_to: playground/
last_verified: 2026-12-30
last_updated: 2026-12-30
tags: [playground, workspace, vite, testing]
---

# The playground's workspace

The playground's page: React and Tailwind, bundled by Vite. It is a workspace of the root, beside
`examples/` and `website/`, and ships inside the toolchain's package, under `dist/playground-page/`.
What the playground is: `docs/work/playground/design.md` while it is built.

## What it may import

The toolchain by the package's exports only (`@istalang/ista/…`), never `src/`
(`.dependency-cruiser.mjs`): the page bundles what a user's page would. What runs a program (the
session, the runner) is the package's, under `src/playground/`; this workspace holds what needs
React or a browser.

## The web shell

`web/` is a playground in anyone's page, the site's included (`website/src/playground/`):
`createPlayground(place, { examples, frame, panels, session })` (`web/create-playground.tsx`).

- **Three threads.** The page holds the editor and the view. A worker holds the session, the
  compiler and the language server, on one workspace (`web/session/session-host.ts`); it starts a
  second worker per run for the program and its host modules (`web/runner-host.ts`), which a stop
  ends, so an endless loop freezes neither the page nor the session.
- **The page writes both workers' modules,** two lines each, so its bundler finds them and puts
  the host modules in the runner's graph: an example lists its host modules by an address, and the
  runner's worker and the page's table of panels hold each module at that address.
- **The editor is the one writer of the text.** It sends ranged edits to the language server; a
  build is asked of a document version and waits for the server to hold it. Opening an example is
  the editor's own edit, after the session is told whose host modules the next build lists.
- **Monaco with its own language-server client** (`web/editor/`), colours from the server's
  semantic tokens; Monaco's own worker is an entry (`web/editor/editor.worker.ts`).
- The workspace's `exports` (`package.json`) are what a page outside it imports; it stays private,
  never published.

## Building

The root's `npm run build` builds the package, then this workspace on it, straight into
`dist/playground-page/` (`vite.config.ts`). `npm run dev` here serves the page from its sources.

The build writes, at fixed names: `index.html`, `page.js`, `page.css`, and three files telling
`ista dev` what a panel shares with the page (`page-outputs.ts`).

## Tests

Beside their code, run by the root's vitest, each tier by a file's name:

- **Component tests** (`*.test.tsx`): happy-dom, by `@vitest-environment happy-dom` in the file's
  banner, with `@testing-library/react`. No layout and no stylesheet.
- **Browser tests** (`*.nightly.test.ts`): a real Chromium on the page, opened by `openedPage`
  (`browser.test-kit.ts`), the page itself or another of the workspace's by its path: the web
  shell's is `web/testing/`, a stub frame and the fixture plug-in. A night's tier only, since each costs a browser. The browser is
  downloaded once per machine: `npx playwright install --only-shell chromium`. By hand:
  `ISTA_NIGHTLY=1 npx vitest run --project quick playground`.
- **The build's outputs** (`*.slow.test.ts`): what `dist/playground-page/` holds.
