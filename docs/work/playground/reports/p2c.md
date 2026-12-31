---
status: done
---
PHASE p2c — done

SHIPPED:
- The language server takes ranged edits (`TextDocumentSyncKind.Incremental`, `changedText`, `src/editor/lsp/document-changes.ts`); a change of a document never opened is dropped. `serveLanguage(connection, projects, heard?)` tells each version it wrote (`DocumentsHeard`).
- `playground/web/`, the web shell: `createPlayground(place, { examples, frame, panels, session })`; the session, compiler and language server in one worker (`serveSession`), a second worker per run for the program and its host modules (`serveRunner`), which a stop ends; `workerTransport`; plain Monaco 0.58 on its own LSP client, semantic-token colours, Monaco's worker an entry; examples (text, introduction, host modules by address), asking before edited code is replaced, code kept across a reload as it is typed.
- The website's page: `website/src/pages/playground.astro` + `website/src/playground/` (three examples: Order, Rollout, A timer, with their host modules; a bare frame). Checked by hand in a browser on `astro dev` (runs, switches examples) and as a production Vite bundle of the test page; the site was not built locally.
- In the package: `runner(channel, imported?)` + `ModuleImport`/`platformImport` (a bundle's own host modules), `rootHost`, `runnerAt` (the one runner handle: thread, worker, test pair), `stored` (the one store; `viewOf` is built on it), `BuildShown.files[].module` filled by the web shell, a new entry `@istalang/ista/language-client` (`isStdDocument`, `stdSourceMethod`, no dependency).
- Tests: `document-changes.test.ts` (ranged edits, property + protocol); 9 nightly browser tests over a stub frame with P1c's fixture plug-in (`playground/web/web-shell.nightly.test.ts`): diagnostic + completion after an edit, run + events + fixture panel, an endless loop stopped with the page alive, another example's host modules replacing the first's, ask-before-replace and reload, plus QA's; quick tests of the transport on the real dispatch, document versions, kept code, the import seam, and each site example built and run to its end.
- The task branch is merged into the phase (P2b, P4a), conflicts resolved.

DEVIATED:
- Approved by komu (#221881): the workspace `ista-playground` has package `exports` (`./web`, `./web/examples`, `./web/frame`, `./web/session-host`, `./web/runner-host`, `./web/page-program`, `./page.css`); `website/` depends on it (one depcruise line, `website/src/playground/` → `playground/`), and `website/src/playground/` is a TypeScript project of its own (React; `typecheck` and `cohesion` scripts name it).
- The editor is the one writer of the text: `example { id }` only switches whose host modules the next build lists and stops the run; the page then replaces the text and asks `build { version }`. (contracts §3 says "switch to an example's text and host modules".)
- Host modules and panels are the bundle's own, found by address (`serveRunner(table)`, `panels` table), since one build graph has no importable address of a source.

PLAN IMPACT (what integration must do):
1. `website/src/playground/page.ts`: pass the kit's `Frame` instead of `BareFrame`; delete `website/src/playground/bare-frame.tsx`.
2. Replace `playground/web/frame/frame-seam.ts` by the kit's types (`LoadPanel(key, attempt)`, `source: { editor: ReactNode, examples?: ReactNode }` as hilu settled); `createPlayground` already passes `source.editor` (the placed editor) and `source.examples` (the picker).
3. contracts.md §6 still reads `source: { editor: element }` and names no `examples` (both examiners noted it): amend.
4. `playground/web/editor/editor-theme.ts`: derive from the kit's design tokens.
5. The page is not linked from the site's navigation: decide when (it shows a bare frame until 1).
6. `buffer`/`util`: decided no, the package does not depend on them; the bundling package installs them, as `browser-shims.ts` already states (now `website/` too).
7. `openedPage(path)` serves the package from its sources (`packageSources()`, `istaTextPlugin`): P2a's browser tests get the same.

DEFERRED:
- The site's page itself is opened by no test (CI builds the site).
- Language configuration for Monaco (comments, brackets) and Monaco's unused bundled languages: debts.

DEBT FILED (docs/work/playground/debts.md):
- [ ] P2c, at the integration of P2a: bare frame and `frame-seam.ts` replaced by the kit's.
- [ ] P2c: the editor's colours from the kit's tokens.
- [ ] P2c: the editor has no language configuration; its home is the VS Code extension's JSON, which the workspace cannot import.
- [ ] P2c: a page's bundle carries every language Monaco ships.
- [ ] P2c review, for the lead to place: the event-log cap (P2b's report says it paid it: tick it).
- [ ] P2c QA, for the integration of P2a: with the bare frame an offered build cannot be taken.
- [ ] P2c recheck, the lead's to decide: `website/src/playground/examples.test.ts` reaches `sessionTest`/`pairedRunner` by path into `src/`.
- Paid in the phase: the store written twice, the bundle lookup spelled three times, a refused storage killing the page, the example held three times, the bundle import written twice.

QA (tore, r31), first verdict:
> VERDICT: fail
> VIOLATIONS
> 1. design.md §3 ("choosing another example asks first when the code was edited") / plan P2c ("pick another example") — a second pick made while the first example is still opening shows "Opening Loop replaces the code you edited" though nothing was edited, then the question vanishes and the second pick is dropped.
> 2. plan P2c ("the code kept across a reload") — what was typed in the last 300 ms before a reload is lost: code is written to storage only by the build's pause timer.
> Everything else in "Done when" holds: ranged edit test passes (slow tier), the 5 existing nightly browser tests pass.
> UNCOVERED
> - The site's page itself (playground.astro, Astro's bundling of the two workers and Monaco's) is opened by no test; the site is not built locally. Only its examples are tested.
> - Monaco's worker as an entry of its own in a production bundle: the browser tests run on Vite's dev server, not a build.
> OUTSIDE THE SPEC (filed in debts.md)
> - Storage refused kills the page […]
> - With the site's bare frame, Run after an edit made after the first run starts the old code (build offered, no way to take it); goes away with P2a's frame.
> AMBIGUITY
> - contracts.md §6 still says a web frame's `source` is `{ editor: element }`; the shell passes `{ editor, examples? }`. […]
> ROOT CAUSES
> - Opening an example is an unserialized async step […] There is no "opening" state and no queue; a pick during it is neither refused nor deferred.
> - Keeping the code is a side effect of the build's debounce rather than of the edit […]

QA, recheck:
> P2c re-examined at e39490ed59: approve. Both violations fixed (openings serialized, last pick wins, no spurious question; code kept on every edit), refused storage no longer kills the page. All 9 web-shell nightly tests, the quick web tests, lint and the playground typecheck pass. Still open, not blocking: the site page itself is opened by no test; contracts.md §6 does not name source.examples; bare frame cannot take an offered build (debts.md).

QA, last recheck:
> P2c re-examined at 26d90ddcb2: approve. The refactor keeps both fixes: all 9 web-shell nightly tests, the 11 quick web and site tests, lint and both typechecks pass.

REVIEW (masu, r27), first verdict: changes required
> QUALITY — must fix
> 1. Contract — `LoadPanel` is restated in `frame-seam.ts` as `(page, attempt)` […] `contracts.md` §6 says `LoadPanel(id, attempt)`.
> 2. DRY — `workerRunner` is `threadRunner` again […] One "runner handle over an endpoint" in `src/playground/runner/`.
> 3. DRY, and a test of a copy — `portTo` in `worker-transport.test.ts` rewrites `serveSession`'s dispatch […]
> 4. DRY — `website/src/playground/examples.test.ts` restates the page's build recipe […] and the address-to-module table of `runner.worker.ts`.
> 5. DRY — `language-client.ts` states `stdScheme = 'std:'` and the method `'ista/source'` itself.
> CORRECTNESS
> 1. `pause.forget()` runs after `await view.send({ kind: 'example' })` […]
> 2. `open` sets `chosen.open` before the session answered […] A refused `example` still replaces the text.
> 3. Question, `server.ts`: `before ?? ''` reads "not open" as "empty".
> 4. Question: `website/src/playground/tsconfig.json` includes the two ambient `.d.ts`.
> ROOT CAUSES
> - The workspace may not import `src/`, and each time a fact was needed on both sides the phase chose between exporting it and writing it again. […] The rule that removes all of them: a fact both sides need is exported by the package, never restated.
> - The consumer stubbed against its own restatement of the contract, not the contract's text.
> - Text travels on the language server's channel and "which example" on the session's, joined by two flags in the worker (`isNew`, `lastBuilt`) and an order of calls in the page. […] it is worth asking whether the session's `example` could itself mean "the next build is a clean start" so the worker needs no `takeBuild` whose refusal is expected.

REVIEW, recheck:
> VERDICT: approve with debt. All five must-fix findings are resolved: LoadPanel takes the contract key (panelKey, contracts.md §6 amended), runnerAt is the one runner handle, sessionDispatch is the tested dispatch, pageProgram and website hosts.ts are the single recipe and table, the std names come from @istalang/ista/language-client. Correctness 1-3 and the tsconfig question are resolved too; the store and the bundle lookup debts were paid rather than deferred. One note, not blocking: frame-seam.ts now has source: { editor: ReactNode, examples? }, while contracts.md §6 still reads source: { editor: element } and names no examples. […] ROOT CAUSES: none new.

REVIEW, second recheck (QA's fixes):
> VERDICT: approve with debt. Both commits are sound […] Two debts filed: 1. web-shell.ts now holds "which example" three times (chosen.open, holding, coming). […] 2. examples.test.ts restates the runner-host import seam […] and reaches session test kits by path into src/; export both. ROOT CAUSE, unchanged: example choice and text travel on two channels joined by page-side state; each race fix so far added a variable instead of removing one.

REVIEW, third recheck:
> VERDICT: approve. holding is gone, chosen.open is the one fact set as the code is replaced, and bundleImport is the one import over a bundle table. The remaining half of the debt (test kits reached by path into src/) is correctly left for the lead to decide. Nit, no action required: if replaced() throws after told() succeeded, chosen.open already names the new example while the code is the old one; the catch swallows it.

RISK:
- The site's build (`astro build` with two nested module workers, Monaco, Tailwind and React beside Preact) ran only as `astro dev` here: watch CI's first build of `/playground/`.
- `test/exported-names.test.ts` fails on the task branch (P2b's filed debt, the fixture panels' `report`), not this phase's.
- The reviewer's standing root cause: which example and its text travel on two channels (session, language server), joined by `isNew`/`lastBuilt` in the worker and an order of calls in the page. A session-level "next build is a clean start" would delete that join.
- Monaco lower-cases document URIs: the page's document address is all lower case by design.

---

REOPENED (the site's production build, found by the lead's `npm run verify` on the merged branch) — done

CAUSE: `website/astro.config.ts` gave `browserShims.alias` as `resolve.alias`, which every Vite environment reads; the server's side (the content sync of `astro check`, the pages rendered) so resolved Node's `buffer` to the npm port, CommonJS, which Vite's module runner cannot evaluate ("require is not defined").

FIXED:
- The shims are a plugin (`shimmedForBrowsers`, same file) that resolves them for what a browser loads alone: it skips server-side resolution (`options.ssr`) and is given to the workers' bundles too (`worker.plugins`). `browser-shims.ts` stays the one home of which modules and to what.
- Found on the way: with the site built, `npm run lint` crashed (exit 134): dependency-cruiser's parser panics printing an error on the bundled playground in `website/dist/_astro`. `website/dist/` is excluded there, as the examples' build output is.

VERIFIED: `npm run build --workspace website` through `herd queue`, to its end: programs, `astro check`, `astro build` (173 pages), links (355 scanned, none broken). The built `/playground/`, served by `astro preview` and opened in Chromium with the kit's `Frame`: Order runs to its end (main returned, the context ended, 2 calls, 1 log), another example opens, no page or console error. `npm run lint` passes with `website/dist` present.

WHAT /playground/ WEIGHS (built, 10 requests until an example ran): 10.45 MB raw, 2.94 MB gzipped.
- the page's script (Monaco, React, the frame): 5.63 MB, 1.50 MB gzipped
- the session's worker (compiler, language server, session): 2.83 MB, 0.84 MB gzipped
- the runner's worker: 1.29 MB, 0.39 MB gzipped
- Monaco's worker: 0.34 MB, 0.10 MB gzipped; Monaco's stylesheet 0.21 MB, its icon font 0.15 MB
- `website/dist/_astro` is 20 MB on disk: the rest is Monaco's languages and their workers, lazy chunks no page asks for (the Monaco debt).

RISK: no test opens the built page; the check above was by hand.

REVIEW, fourth recheck (the reopening):
> VERDICT: approve. The shim fix is at the level that owns the cause: resolve.alias reached the server side of the Astro build, so the alias became a pre plugin that skips ssr and is given to the workers too; it still reads the one table (browserShims.alias), so nothing is restated. Excluding website/dist/ from dependency-cruiser is right, as examples build/ already is. Nit, no action required: the plugin spells the own-key lookup (Object.hasOwn ? x[k] : undefined) again; heldAt lives in the playground workspace, which a config file cannot sensibly import, so it is fine as it is. No new debt. ROOT CAUSES: none.

QA, recheck (the reopening):
> P2c re-examined at 7a0458af52: approve. The shims fix is config only and touches none of my earlier findings. I opened the built website/dist /playground/ (built 05:48, just before the commit) in Chromium myself: editor and language server work (a diagnostic appears), Order runs to its end (2 calls, 1 log), switching to A timer starts clean and runs, no page, console or request errors. Lint on the two changed files, the site playground typecheck and its 3 tests pass. Not done: I did not rebuild the site or rerun the nightly suite; still no test opens the built page.

---

REOPENED 2 (merge review 1: must-fix 1; integration 1, 2, 3; of 10, `hostsOf` bypassed) — done

MUST-FIX 1 (a workspace's program as a session's build, written per shell) — fixed.
- One unit, `ProgramBuilds` (`src/playground/build/program-builds.ts`, exported by `/playground`): every module of the project a file with its sha256 digest (memoized on the source), no build alike the last, `source` by the build's path, `BuildMade` its type. A shell gives the workspace, the entry, the hosts, what it names the program by, and what only it knows (`unfit`, `instead`).
- `ista dev`'s `ProjectBuilds` keeps what the disk and the manifest say (the entry asked again, hosts listed, a manifest that doesn't read) and calls the unit. Structural: its tests pass unchanged.
- The web's `pageProgram` calls the same unit: `built(hosts, named)` gives a `BuildMade` or nothing, `source` is served by the session's worker. Gone: the version as digest, the skip by identity (`checked`, `lastBuilt`), `DocumentVersions.reached`'s number.
- Behaviour that changed in the web: a build lists every file (the example's manifest and other modules, a linked library's), not `main.ista` alone; `changed` of a file is told by its text.

INTEGRATION 1 (going to a source line does nothing in the web) — fixed, with no change to `Frame`'s source or the protocol's shapes.
- `playground/web/source-lines.ts` reads `Viewed.source`: a line of the program is gone to in the editor; a line of another file of the build opens it there read only, its text asked by `source`, as the language server's document (coloured and hovered as the program). A bar above the editor names the file read and leads back (`EditorPlace`, which now takes the shell).
- "Only the program is edited" is the editor's one rule (`onDidChangeModel`), for a std definition gone to as well; the opener's own `readOnly` by scheme is gone. Other files' models are let go of as an example replaces the program.
- A site in no file of the build (the std's) goes nowhere, as locally.

INTEGRATION 2 (hosts from `Example.hosts`/`linked`, not the example's manifest) — meant; said in `examples.ts` and `playground/README.md`. `contracts.md` is the lead's: one line there is still to write.

INTEGRATION 3 (`LoadPanel`'s `attempt` ignored in the web) — the code holds: "load it again" promises a new draw, which it gets (the boundary is keyed by the attempt, and the bundle is asked again); no newer module exists in a page. Said at `panelLoader`; nothing changed.

OF 10, `hostsOf` bypassed — fixed: `exampleBuild(example)` (page-program.ts) is an example as a page first builds it, hosts included; the site's test and the ORM's two use it.

DEVIATED: none. No shared shape changed (the `source` command's comment no longer says "Locally").
PLAN IMPACT: `BuildMade` is defined in `build/program-builds.ts` (was `session/builds.ts`); `PageProgram.built()` takes hosts and may give nothing, `checked` is gone; `EditorPlace` takes `shell`. Two ORM tests of other phases were edited for it (`shop-example.slow.test.ts`, `database.nightly.test.ts`): a conflict there is theirs to keep, mine one line each.
DEFERRED: the reuse doc's twin entries and the architecture docs are the lead's pass (I added `ProgramBuilds`' line and `exampleBuild` only).
DEBT FILED: none.

VERIFIED: typecheck, lint, knip, cohesion, citations clean. Quick and browser tests of `playground/web` (10 browser tests, one new: a line of another module read only, the program's again, back, another example clean), `website/src/playground`, `src/playground/build`, `src/playground/session`, `ista dev`'s builds: 120 passed. `shop-example.slow`, `exports.slow`, `exported-names`: passed. Not run: `database.nightly` (needs Postgres), the full suite.

RISK:
- Another file's read-only model is the server's open document until the example is replaced; an example whose paths hold upper-case letters would be a second document to Monaco's client (the lower-casing noted above).
- The digest of every source is now sha256 in the browser too, once per source text.

REVIEW, fifth recheck (merge review 1):
> VERDICT: approve. A second witness: validate and decide yourself.
> ProgramBuilds is the right unification: ista dev and the page build through one unit, and the web lost its version-as-digest and its skip by identity (lastBuilt, checked), which were the flags I named as a root cause. source-lines.ts derives from Viewed.source and adds no protocol shape; read-only is now one rule in the editor.
> Nits, no action required:
> 1. WebShell.reading and WebShell.chosen spell { get, subscribe } inline; that shape is Stored<Value> (src/playground/page/store.ts).
> 2. Question, P2b scope and unchanged by this refactor: the build key is [named, files, hosts, unfit]; a manifest that stops reading while no .ista file and no host changed gives the same key, so the instead build may never be made. Was that covered by a test?
> 3. ProgramAsked carries two options only ista dev sets (unfit, instead). Fine with one user each; if a third shell-only option appears, pass the made build through a shell hook instead.
> No new debt. ROOT CAUSES: none.

On nit 2: covered. The manifest is a module of the project, so a file of the build with its digest; `project-builds.test.ts` ("a manifest that lists a host that is no file, or does not read") rewrites `package.ista` alone and gets the failed build.

QA, recheck (merge review 1):
> P2c re-examined at f2d437832c: approve. The shared ProgramBuilds unit, the source-line reading and exampleBuild keep every earlier finding fixed. Ran: all 10 web-shell browser tests (the new source-line one included), 123 quick tests over playground/web, website/src/playground, src/playground/build, src/playground/session and ista dev, lint on those folders, the playground and site-playground typechecks: all pass. Not run: the ORM slow and nightly tests the commits edited, the site build, the full suite.

A QA run started by mistake (r44, beri: `herd qa` in place of `herd recheck --role qa`) was abandoned at once; the phase's QA is r31.

---

REOPENED 3 (wave 4: plan.md § P2c, the tests) — done

SHIPPED:
- **Kits by name.** `@istalang/ista/playground/testing/run` (`src/playground/testing/run-kits.test-kit.ts`), a second entry beside the plug-in author's `/playground/testing`, which is unchanged: `sessionTest`, `pairedRunner`, `closedAfterEach`, `nameOf`, `buildOf`, `program`, `linkedKit`, `stood`. Its closure stays inside `src/` and imports no test runner (`closedAfterEach(afterEach)` takes the hook). The UI workspace's kits leave by `ista-playground`'s `*.test-kit` exports. The site, the ORM and the workspace's own tests import by name. Cross-package kit imports by path: 67 before, 31 left, listed below. Two of the kits left are the playground's: `run-walked.test-kit.ts` and `dev.test-kit.ts`, both of which import the root's `test/` (a temporary project on disk, the built CLI as a process), so neither can leave by an entry whose closure stays in `src/`.
- **Once each.** The real-time seams: `realTime` (`src/playground/session/runner-link.ts`, exported by `/playground`), used by `ista dev`, the page's worker and the thread runner's test. The wait: `stood` (`src/playground/testing/stood.ts`), which `sessionTest`'s and `pageAt`'s `until` now are; the ORM's dev test and both shop tests lost their own. An example run as a page runs it: `exampleStarted` (`playground/web/testing/example-started.test-kit.ts`), used by the site's `examples.test.ts` and the ORM's two shop tests.
- **The shop's 11 s: one cause, paid in the product.** Measured by CPU profile: the program is imported from a `data:` URL holding its whole text (the shop's is over a megabyte), and an engine names every stack frame by its module's address, so each stack read (one per recorded call) built and parsed megabytes. `textModuleAddress` now names the text by a `sourceURL` of its hash. The shop's run outside vitest's stack hook: 7.1 s before, 0.5 s after.
- **The layout browser test** (failing since P5h) rewritten to the rule as it is since sizes are dragged.
- `linkedKit` no longer writes a comment into each manifest to tell kits apart (a workaround for a debt since paid by `readings`); it and `shopLinkingKit` take one set of texts, `shopAndKitTexts` (`package-texts.test-kit.ts`).
- Split for the entry's closure: `src/project/packages/package-texts.test-kit.ts` (manifest and lockfile texts, no disk) out of `packages.test-kit.ts`; `src/playground/testing/program-build.test-kit.ts` (`buildOf`, `program`, `linkedKit`) out of `fixture.test-kit.ts`.

CLOSED WITH EVIDENCE (no cause found, not reproduced):
- The dev-playground watch test ("tells the page of a panel whose file was edited…", 20 s limit): 100 of 100 with all 12 cores busy; the wait for the panel told changed min 7, median 114, p95 226, max 251 ms. The test alone now takes 1.7 s, where the debt line said 10 s.
- The wait for Run main after the dev page opens (30 s limit): 100 of 100 with all 12 cores busy; `ista dev` up in median 3.7 s (max 8.2 s), the page opened in at most 0.42 s, Run main enabled at most 101 ms after.
- A trace's line terminators: already read back (P4a; the frame's pattern is dot-all and a trace splits on `\n` alone); `src/runtime/observer/traces.test.ts` passes with every random case.

DEVIATED: the criterion "no test imports a kit of another package by path" is met for the playground's kits that can ship, not for all: the lead ruled (hcom #237086) no new published entry for a kit that is not the playground's own, a test moved beside its kit where that is its home, and what fits neither left by path and listed here for one tracker line. The 31 below are that list.

PLAN IMPACT:
- `closedAfterEach` takes the test's `afterEach`. `buildOf`, `program`, `linkedKit` live in `program-build.test-kit.ts`; `manifest`, `manifestWith`, `gitLink`, `lockTextOf`, `pathLockedOf` in `package-texts.test-kit.ts`.
- `sessionTest(build, seams, { patience })`: a third argument for a test whose run outlasts ten seconds.
- A text module's frames are named `text-module-<hash>.js` in a stack, no longer by a `data:` URL.

FOR THE LEAD (not paid here, no debt line written):
- **The shop's tests are still about 33 s each under vitest** (the reviewer's line in `debts.md` § P2c). What is left is vitest's own stack hook (vite's module runner, `prepareStackTrace`): it reads each frame's real file name, the megabyte `data:` URL, and percent-decodes it at every stack read: 18 of the 26 s of the run. Vitest gives no switch for it. Two ways out, neither a test's to choose: the runtime reads its stack past a host's `Error.prepareStackTrace` (`wholeStack`, `src/runtime/natives/panic.ts`; a panic's stack would then be unmapped in tests), or a runner imports its program from something with a short address (Node imports no `blob:`).
- **Kits still reached across a package by path** (file: import), for one tracker line:
  - `examples/FormBuilder/form-builder/generator/generate.slow.test.ts`: `src/project/packages/package-texts.test-kit.ts`
  - `examples/FormBuilder/form-builder/generator/generate.slow.test.ts`: `test/built-modules.test-kit.ts`
  - `examples/FormBuilder/form-builder/generator/generate.slow.test.ts`: `test/project.test-kit.ts`
  - `examples/hosted-app/uikit/kit/codegen/doc-hover-every.sweep.test.ts`: `src/editor/lsp/diagnostics.test-kit.ts`
  - `examples/hosted-app/uikit/kit/codegen/doc-hover-every.sweep.test.ts`: `src/project/file-loader.test-kit.ts`
  - `examples/hosted-app/uikit/kit/codegen/doc-hover.slow.test.ts`: `src/editor/lsp/diagnostics.test-kit.ts`
  - `examples/hosted-app/uikit/kit/codegen/doc-hover.slow.test.ts`: `src/project/file-loader.test-kit.ts`
  - `examples/hosted-app/uikit/kit/phases.test.ts`: `src/project/file-loader.test-kit.ts`
  - `examples/hosted-app/uikit/kit/phases.test.ts`: `src/runtime/host/side-program.test-kit.ts`
  - `examples/orm/library/library.test-kit.ts`: `src/runtime/runtime.test-kit.ts`
  - `examples/orm/library/running/every-step.test-kit.ts`: `src/runtime/runtime.test-kit.ts`
  - `examples/orm/library/running/once.test-kit.ts`: `src/runtime/runtime.test-kit.ts`
  - `examples/orm/shop/dev-playground.slow.nightly.test.ts`: `src/cli/commands/dev/dev.test-kit.ts`
  - `examples/orm/shop/dev-playground.slow.nightly.test.ts`: `test/project.test-kit.ts`
  - `playground/build/page-outputs.slow.test.ts`: `test/built-modules.test-kit.ts`
  - `playground/kit/form/draft.test.ts`: `src/stdlib/time/iso-oracle.test-kit.ts`
  - `playground/kit/form/real-interface.test.ts`: `src/cli/json-schema-arbitrary.test-kit.ts`
  - `playground/kit/form/real-interface.test.ts`: `src/compiler/program-interface/echoing.test-kit.ts`
  - `playground/local/dev-page.slow.nightly.test.ts`: `src/cli/commands/dev/dev.test-kit.ts`
  - `playground/local/dev-page.slow.nightly.test.ts`: `src/project/packages/package-texts.test-kit.ts`
  - `playground/local/dev-page.slow.nightly.test.ts`: `test/project.test-kit.ts`
  - `playground/panels/at-the-place.test.tsx`: `src/playground/page/held/run-walked.test-kit.ts`
  - `test/examples/orm-migrate.slow.test.ts`: `examples/orm/library/library.test-kit.ts`
  - `test/examples/orm-shop.slow.test.ts`: `examples/orm/library/library.test-kit.ts`
  - `website/programs/how-to.slow.test.ts`: `test/built-modules.test-kit.ts`
  - `website/programs/how-to.slow.test.ts`: `test/project.test-kit.ts`
  - `website/programs/programs.slow.test.ts`: `test/built-modules.test-kit.ts`
  - `website/programs/programs.slow.test.ts`: `test/project.test-kit.ts`
  - `website/programs/shop/shop.slow.test.ts`: `test/project.test-kit.ts`
  - `website/programs/shop/shop.test-kit.ts`: `test/built-modules.test-kit.ts`
  - `website/programs/timer/timer.slow.test.ts`: `test/built-modules.test-kit.ts`

DEBT FILED: by the reviewer, § P2c: the shop's slow tests at about 33 s each under vitest. (Its second line, the 24 path imports, I took out: the lead's ruling keeps that list in this report, not in `debts.md`.) Deleted from § P2c: all six earlier lines (four paid, two closed with the evidence above).

VERIFIED: build, both typechecks, lint, knip, cohesion, citations clean. Quick tests of `test/`, `src/playground`, `src/cli/commands/dev`, `src/project`, `src/runtime/host`, `src/editor/lsp`, `src/foundation`, `playground`, `website/src`, `examples/orm`: 817 files, 15730 passed. The nightly tier: see NIGHTLY below.

RISK:
- `ista-playground`'s `./*.test-kit` export is a pattern, so every kit of the workspace is reachable by name, not a chosen few.
- The `sourceURL` name is a 32-bit hash of the text: two different programs on one stack with one hash would read each other's frames. Module identity is still the whole text.

REVIEW (masu, r27), first verdict on wave 4, verbatim:

> REVIEW: phase P2c, sixth recheck (e0545ec6d8 .. c6279912c1, wave 4)
> VERDICT: changes required (small)
> 
> A second witness, not an instruction: validate each point and decide yourself.
> 
> The structure is right: `realTime`, `stood` and `exampleStarted` are each one home and delete their copies, `/playground/testing/run` stays apart from the plug-in author's entry, and the shop's cost was fixed at its cause (`textModuleAddress`), not by a longer wait.
> 
> MUST FIX
> 1. Conformance: `plan.md` § P2c is done when "no test imports a kit of another package by path, and the nightly tier passes five times in a row". Neither stands yet: 24 path imports are left by your own list, and the report ends at "running as this is written". The report still says "DEVIATED: none", and "none is a playground kit that could ship" is not so by the list: `run-walked.test-kit.ts` and `dev.test-kit.ts` are playground kits (whether `dev.test-kit.ts`, which starts processes, should ship is a fair question).
>    direction: say it under DEVIATED and have the lead narrow the criterion or have the rest paid; write the five nightly results in the report.
> 2. Dead workaround carried into a shipped kit: `linkedKit` (`src/playground/testing/program-build.test-kit.ts`) writes a comment naming the modules into each manifest, because "the loader keeps a linked package's files for as long as its root's manifest reads the same (debts.md, P4a)". `debts.md` holds no such line any more, and the cause looks fixed by 9e0e0f8679 (`readings`), which came after the workaround (f6a262a5a8). I ran two kits with different modules under one identical manifest in one process with the comment stripped: both build with no diagnostics. That is one case, not the suite: remove it and run `library-lines.test.ts` and the stepping tests.
>    then `linkedKit` and `shopLinkingKit` (`src/project/packages/packages.test-kit.ts`) spell the same shop-links-kit manifest and lockfile twice; with the comment gone, one can be built from the other, beside the package texts.
> 
> DEBT, filed in docs/work/playground/debts.md § P2c (uncommitted in your worktree: commit it)
> 1. The shop's slow tests at about 33 s each under vitest. The report left it "no debt line written", while the old line was deleted.
> 2. The 24 path imports, for the lead to rule.
> 
> NITS, no action required
> - `sourceURL` uses the 32-bit `hashText`. You named the risk; the effect is limited to two programs on one stack.
> - `./*.test-kit` exports every kit of the workspace. Fine while it is private.
> 
> ARCHITECTURE DOC: accurate; `docs/reuse` has its lines.
> 
> ROOT CAUSES
> - What remains was reported to the lead and removed from the tracker in the same pass. A message is read once; the open part of a half-paid debt belongs in `debts.md`.
> - A workaround citing a debt has nothing that removes it when the debt is paid. Whoever deletes a debt line should search the sources for its citation.

REVIEW (masu, r27), after the fixes, verbatim:

> REVIEW: phase P2c, seventh recheck (dca7d57ac0). VERDICT: approve with debt. A second witness: validate and decide yourself.
> MUST 1: resolved. I read both rulings (komu #237086, #237213): the narrowed criterion and the list kept in the report are the lead ruling, now under DEVIATED, so removing my second debt line is right.
> MUST 2: resolved. The manifest comment is gone, and shopAndKitTexts is the one home for the texts linkedKit and shopLinkingKit lay. I ran library-lines, stepping, stepping-on and project-builds: 38 of 38 pass.
> STILL OPEN, not a finding: my approval covers the code, not the five nightly runs, whose results I have not seen. The done-when holds only once they are in reports/p2c.md; a failure there is a fix and a recheck, as ruled.
> DEBT: the shop slow tests under vitest, as filed.
> ROOT CAUSES: none new.

QA (tore, r31), verbatim:

> P2c wave 4 re-examined at dca7d57ac0: approve, for the code. The five nightly passes are NOT confirmed.
> 
> VIOLATIONS: none in the code.
> 
> OPEN, for you
> 1. "The nightly tier passes five times in a row" (plan.md § P2c) is not shown yet: no result in reports/p2c.md, and test:nightly was still running when I checked. I did not wait, per komu #237213. The phase meets its done-when only once those results are in; a failure is a fix and a recheck.
> 2. The list of kits still imported by path is short by 7, so the lead's tracker line would be too. I count 31 imports, not 24. Missing, all under website/programs/:
>    - how-to.slow.test.ts: test/built-modules.test-kit.ts, test/project.test-kit.ts
>    - programs.slow.test.ts: test/built-modules.test-kit.ts, test/project.test-kit.ts
>    - shop/shop.slow.test.ts: test/project.test-kit.ts
>    - shop/shop.test-kit.ts: test/built-modules.test-kit.ts
>    - timer/timer.slow.test.ts: test/built-modules.test-kit.ts
>    All are the root's test/ kits, so they fall under the ruling I read (komu #237086): not a violation, only a wrong list.
> 
> RAN, all pass
> - quick: 1086 tests (src/playground, ista dev, foundation/language, host boundary, observer, packages, playground, the site's playground)
> - 78 tests with the browser ones of playground/web, playground/page and website/src/playground
> - slow: exports, page-outputs, thread-runner (37)
> - Biome on the 75 changed TypeScript files; the playground and site-playground typechecks
> By hand:
> - textModuleAddress: frames read `text-module-<hash>.js:<line>` with the right lines in Node and in a Chromium module worker
> - @istalang/ista/playground/testing/run, imported from dist in plain Node: a program runs to its end and its log names its source line
> 
> NOT RUN: the ORM's slow and nightly tests, dev-page.slow.nightly, the site build, the full suite. I did not re-measure the shop's times or repeat the 100-run evidence for the two closed lines.
> 
> TESTS ADDED: none; the existing ones cover the change.
> ROOT CAUSES: none.

(QA's point 2 is answered: the list above is regenerated over all of `website/`, 31.)

NIGHTLY (the criterion "the nightly tier passes five times in a row" was dropped by the lead on the human's word, hcom #237392, with every nightly and slow run stopped; what ran before that):
- **One whole `test:nightly`** (on a tree I was still editing). Quick tier: 840 of 840 files, 15953 tests passed. Slow tier: 3 files failed of 219 (215 passed, 1 never finished), 11 tests failed, 28651 passed.
- **Its failures rerun once, alone, on the settled tree** (`ISTA_NIGHTLY=1`, slow project):
  - `src/editor/lsp/files-changed.test.ts`, 6 failed in the run with "shopAndKitTexts is not a function": **not reproduced**, 8 of 8 pass. Mine: the kit it imports was edited while the run was on it.
  - `src/compiler/compiled-by-use.sweep.test.ts`, 4 failed: **reproduced**, the same 4 (`06-functions/01-function-declarations/invalid-inferred-contexts`, `09-marks/02-mark-parameters/invalid-unmarked-async-heads`, `17-programs-and-the-host/02-extern-declarations/invalid-host-marks`, `18-testing/00-testing/invalid-suite-beside-mistaken-annotation.test`, each "reports a part of what a check does, or builds": the build's diagnostics are no part of the check's). In no file this phase touched; not dug into, the lead takes it.
  - `src/editor/language-service/completion/places/literal-field.test.ts`, 1 failed: **reproduced** ("in the struct literals of the corpus (piece 48)": `19-standard-library/01-prelude/invalid-type-values.ista@563: 5014`). Likewise not this phase's; the lead takes it.
  - `test/conformance/combinations/combinations-2.sweep.test.ts`, whose worker the system killed (SIGKILL) in the run: **not reproduced**, 3216 of 3216 pass. Memory, with four more runs beside it.
- **The build's nightly files** (`*.slow.nightly.test.ts`: the dev page, the ORM's dev playground), alone, four times: 3 files, 28 tests, passed 4 of 4.
- **The quick nightly files four at once, beside the whole run: no evidence either way.** All four failed, on what four runs share: the ORM's Postgres tests on one server, and browser tests timing out at 35 to 75 s on a machine fully loaded. The same files passed in the whole run's quick tier. Their runs one at a time were stopped before they started.
