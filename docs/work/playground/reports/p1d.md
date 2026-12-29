---
status: done
---
PHASE p1d — done

SHIPPED:
- `playground/`, a workspace of the root: package, tsconfig, Vite config, a placeholder page (`index.html`, `main.tsx`, `page.tsx`, `page.css`), `README.md`.
- Wired into the root: `workspaces`, `build` (the package, then the workspace), `typecheck`, `lint` (biome overrides, depcruise), `cohesion`, `knip`, vitest's tiers. Import rule in `.dependency-cruiser.mjs`: `playground/` reaches itself, npm packages and Node only, so the toolchain by `@istalang/ista/…` alone.
- Test setup: a component test (`page.test.tsx`, happy-dom), a browser kit (`browser.test-kit.ts`, `openedPage()`: Vite's dev server and Playwright's headless Chromium) with a nightly test (`page.nightly.test.ts`), and `page-outputs.slow.test.ts` on what the build ships.
- The page build's outputs under `dist/playground/`: `index.html`, `page.js`, `page.css`, and, empty in their formats, `importmap.json` (`{"imports":{}}`), `react-exports.json` (`{}`), `classes.txt` (`page-outputs.ts`).
- One shim fragment: `browserShims { alias, define }` in `src/live/browser-shims.ts`, exported as `@istalang/ista/browser-shims`. Used by `examples/vite.config.ts`, `playground/vite.config.ts`, the site's how-to (`how-to/browser.md`), and `src/live/browser-bundle.test.ts` derives its list from it.
- `architecture.md`, `AGENTS.md`, `docs/reuse/runtime-and-persistence.md`, `docs/arch/definition.md` updated.

DEVIATED:
- The workspace builds straight into `dist/playground/`; nothing is copied (`contracts.md` §1 says "copied"). One copy fewer to go stale. In debts.md for the lead to amend the line.
- "The site" configured no shims in code: its copy was the how-to's text, which now shows the fragment.

PLAN IMPACT:
- Merge: `package.json` (`exports`, scripts) and `tsconfig.declarations.json` also change in P1a; `package-lock.json` changed (new workspace, `playwright` 1.66.1). After merging, checkouts run `npm install`.
- The root's `npm run build` now also runs a Vite build of the page (about a second).
- A night's tests need Chromium once per machine: `npx playwright install --only-shell chromium`.
- P2a: the page's outputs are placeholders written by `playground/page-outputs.ts`; `page.tsx` and `main.tsx` are placeholders to replace. Only the stylesheet has a fixed name; other assets are `[name][extname]`, unhashed, so two of one name would collide.
- P2a/P2b: `ista dev` cannot import the workspace, so the outputs' names and formats need one home in the package (debt below; the reviewer's root cause).
- P2c: takes the shims by `browserShims`; `buffer` and `util` are installed in `playground/`.
- Tests under `playground/` import the root's `test/` kits (teardowns, timeouts, built-modules), as the examples' do: depcruise excludes test files. `contracts.md` §1 does not say tests are exempt.

DEFERRED: none

DEBT FILED:
- [ ] Found by P1d, older than the task: `.vscode/extensions/ista/package.json` ends without a newline, so `biome ci` (`npm run lint`) fails on it, on main too. `biome format --write` on that file fixes it.
- [ ] Found by P1d's review, to pay in P2a/P2b: the page outputs' file names and formats (`importmap.json`, `react-exports.json`, `classes.txt`) have their only home in `playground/page-outputs.ts`, which `ista dev` (`src/cli/commands/dev/`) cannot import, so the reader would state them a second time. Give names and shapes one home in the package (an export the workspace imports), written by P2a and read by P2b.
- [ ] Found by P1d's review, the lead's: `contracts.md` §1 "Build order" says the workspace's output "is copied under `dist/playground/`"; P1d builds straight into it (no copy). Amend the line.

QA (laza, r10), first verdict, at 20ae9523a0:

> VERDICT p1d: pass (herd verdict recorded: approve).
>
> VIOLATIONS: none.
>
> CHECKED (all at HEAD 20ae9523a0):
> - Tiers: quick runs playground/page.test.tsx; ISTA_NIGHTLY=1 adds page.nightly.test.ts (real Chromium, passes); slow runs page-outputs.slow.test.ts. A plain quick run lists no nightly test.
> - Import rule: a temp probe in playground/ importing ../src, ../dist, ../examples, ../website, ../test each failed depcruise as not-in-allowed; @istalang/ista/live passed. Probe removed.
> - tsc -p playground, biome ci, knip, cohesion: clean.
> - Shims: the only alias/define statement left is src/live/browser-shims.ts; examples, playground and the site how-to read it; browser-bundle test and test/exports.slow.test.ts (14 exports) pass.
> - contracts §6 outputs: dist/playground holds exactly index.html, page.js, page.css, importmap.json, react-exports.json, classes.txt, and npm pack ships them.
> - architecture.md names the workspace.
>
> E2E TESTS ADDED: none. The three placeholder tests plus the outputs test already cover every done-when line; more would be copies.
>
> UNCOVERED:
> - Full verify not run (yours).
> - Ambiguity, not resolved: "the package exports only" is enforced for non-test code only. depcruise excludes test files repo-wide, and playground tests import ../test kits (teardowns, timeouts, built-modules). Say in contracts §1 whether tests are exempt.
> - contracts §1 "copied under dist/playground" vs built straight in: already in debts.md for you. Note debts.md has 2 uncommitted lines in the worktree.
>
> ROOT CAUSES: none.

QA, recheck of d57908a3af:

> p1d recheck of d57908a3af: pass, approve recorded. Rebuilt the page: dist/playground still holds exactly the six contracts §6 files (page.css at its fixed name); tsc, biome, the outputs slow test, the component test and the nightly browser test pass. AGENTS.md and debts.md changes are docs only. No violations, no tests added.

REVIEW (zela, r9), first verdict, at 20ae9523a0:

> REVIEW: phase p1d
> VERDICT: approve with debt (herd verdict recorded: approve)
>
> Second witness only: validate each point yourself and decide.
>
> QUALITY — must fix
> none. One shim fragment remains (`browserShims`), the browser-bundle test now derives its expectation from it, wiring follows the examples'/site's existing idioms (happy-dom banner, test/teardowns.ts, `distRoot`, depcruise allow-list, `npm run build` as the one build).
>
> QUALITY — filed as debt (appended to docs/work/playground/debts.md, UNCOMMITTED in your worktree: commit it)
> 1. clean-dev:dry / contract seam — the page outputs' names and formats live only in `playground/page-outputs.ts` (+ repeated in the slow test and README). `ista dev` (src/cli, P2b) cannot import the workspace, so the reader will restate them. One home in the package, exported, imported by both -> P2a/P2b.
> 2. contracts.md §1 "Build order" says the output "is copied under dist/playground/"; you build straight into it (simpler, fine). Stale contract line -> lead amends.
>
> NITS (your call, no recheck needed)
> 1. clean-dev:dry — `buffer`/`util` pins and the knip `ignoreDependencies` exception now exist twice (examples, playground), a third for each new bundling workspace. Question, not defect: could the package itself carry them (dependencies) so a consumer installs and excuses nothing?
> 2. AGENTS.md's `test:nightly` line still says only "tests needing a server of their own"; a night now also needs `npx playwright install --only-shell chromium` once per machine (only vitest.config.ts and playground/README say so).
> 3. `assetFileNames: 'page[extname]'` names every asset `page.*`; the first second asset of one extension (a font, an image) collides. Banner says "one stylesheet" only; fine while empty, P2a should know.
>
> CORRECTNESS
> none found by reading (behaviour is QA's).
>
> ARCHITECTURE DOC
> accurate: names the workspace, the export, the build order, the test tiers.
>
> ROOT CAUSES
> The workspace may import the package but the package may not import the workspace, and contracts.md §6 assigns the page-build outputs to the workspace side only. Any fact both sides need (output names/formats, later the kit's shared-module list) has no reachable shared home unless it is put in the package from the start. Debt 1 is the first instance; decide the rule once before P2a/P2b.

REVIEW, recheck of d57908a3af (nits 2 and 3 applied; nit 1 left as the question it is):

> p1d recheck d57908a3af: approve (recorded). Nits 2 and 3 resolved, debts committed. One remark, your call: other assets are now `[name][extname]` unhashed, so two same-named assets from different folders would still collide; only matters once P2a adds assets. Validate yourself.

RISK:
- Full `verify` not run (the lead's at merge). Run here: build, typecheck, biome, depcruise, cohesion, knip, citations, and the tests of what changed in the quick, nightly and slow tiers.
- `npm run lint` is red until the extension manifest's newline debt is paid (red on main too).
- Reviewer's nit 1, a question for the lead: should the package itself depend on `buffer` and `util`, so no bundling workspace or user installs them and no knip exception repeats?
