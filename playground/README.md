---
description: what the playground's workspace is (the page built into the toolchain's package), how it builds and how it is tested — read before adding a folder, a dependency, a build output or a browser test to playground/
owner: tech-lead
status: active
applies_to: playground/
last_verified: 2026-12-29
last_updated: 2026-12-29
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
  (`browser.test-kit.ts`). A night's tier only, since each costs a browser. The browser is
  downloaded once per machine: `npx playwright install --only-shell chromium`. By hand:
  `ISTA_NIGHTLY=1 npx vitest run --project quick playground`.
- **The build's outputs** (`*.slow.test.ts`): what `dist/playground-page/` holds.
