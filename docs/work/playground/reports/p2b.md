---
status: done
---
PHASE p2b (reopened: merge review 1, `ista dev` and the local shell) — done

Every point held. Bug fixes went red, then green.

SHIPPED:
- **Correctness 1** (`page/local/language-link.ts`): what is yet to post and whether a post is on its way are a connection's own (`postsInOrder(fetch, connection)`), so a post that outlives its connection is nothing to the next. A connection the link cut counts as lost: a refused post (413) waits 300 ms, then 600, up to 5 s, where it reconnected with no pause. The server counts as reached once a connection ended uncut, no longer as it opens. New `language-link.test.ts`, over a scripted server.
- **Quality 5**: one loop, `followed` in `line-stream.ts`; `http-transport.ts` and `language-link.ts` give it what one stream does. `untilShown` is private to it.
- **Correctness 7** (`dev-playground.ts`): the first build, the first reading and the server are one step whose failure stops what was started. Test: a folder of tokens that can't be made, the runner killed.
- **Correctness 13** (`playground/local/disk-edits.ts`): `listing()` is taken as the disk is asked, and says nothing of a file whose save was answered since. The shell asks through it.
- **Quality 2**: `LocalShell.dispose` deleted with what only it used (`DiskEdits.stop`, the stops of `askedAsDiskMoves`).
- **Quality 1**: `dev.ts`'s banner says the page edits and saves, and that a change builds nothing.
- `playground/README.md`: breakpoints last as long as the page under `ista dev`; `editor/` listed; the frame's `source` no longer called a reader.
- Debts, ticked in debts.md:
  - path in folder: `isAtOrIn` (`dev/folder-paths.ts`) at the three sites. `watched-folders.ts`'s `relative(...)` spelling passed a folder named `..x`.
  - a failing panel: a failed bundle notes where its import looked and found nothing (`missed`: the place named and its folder, or the package's folder among each `node_modules` up), so it is current as a good one is and bundled again only once something there moved. `Bundled.failed` and the list of files read beside the reading are gone.
  - `DiskEdits` `#rebase`: the base is the disk's text as the page holds it, through a new seam `EditedTexts.asHeld` (the shell's: a document of no address); `read` compares by it too, so a file with a byte order mark another wrote as the page has it is no conflict.

DEVIATED:
- `src/cli/commands/dev` held 11 entries with `folder-paths.ts`, over the cohesion limit: `guard.ts` and `token.ts` moved to `dev/admission/` (cited in `docs/arch/playground.md`).
- `dev-playground.ts` `startedPlayground` outgrew the lint's 50 lines: `panelsListed` extracted.

PLAN IMPACT:
- `EditedTexts` has `asHeld`; whoever makes a `DiskEdits` gives it.
- A panel's bundle that fails for a cause no path tells (none known) would stand until a file it read moves: re-saving the panel's file bundles it again.

DEFERRED: none.
DEBT FILED: none.

FLOOR: typecheck (root, playground, examples), lint, depcruise, knip, cohesion, citations; quick tests of `src/playground/page`, `src/cli/commands/dev`, `playground/local`, `playground/frame` (416 passed before the last move, `src/cli/commands/dev` 73/73 after). No slow or nightly suite, by the brief: `dev.slow.nightly.test.ts` and `local/dev-page.slow.nightly.test.ts` cover the link and the shell in a browser and did not run.

QA: skipped by the lead's brief.
REVIEW: skipped by the lead's brief.

RISK:
- The link's reconnect and the shell's listing in a real browser: the nightly tests above.
- `missed` notes folders; a folder's stamp is trusted to move when an entry is made in it (the test makes `label.tsx` for `./label`).

---

# The reopening before (the favicon)

PHASE p2b (reopened: the favicon of `ista dev`'s page) — done

SHIPPED:
- Cause: the page linked no icon, so the browser asked `/favicon.ico` of the server's root, which bears no token and is refused. The server was not at fault: it serves an `.svg` beside the page.
- `playground/index.html` links `../brand/symbol.svg` as its icon; the page's build puts it beside the page (`dist/playground-page/symbol.svg`) and `ista dev` serves it below the token. The brand's source itself, the one `npm run brand` copies to the website: no second copy in the repository.
- Test: `built-page.slow.test.ts` "serves the brand's symbol as the icon the page links": the icon the served page links is answered 200 with `brand/symbol.svg`'s text. 2/2, with the quick tests of `src/cli/commands/dev`.
- `playground/README.md` says it.

DEVIATED: none.
PLAN IMPACT: the web shell is untouched: a page embedding the playground has its own icon.
DEFERRED: none.
DEBT FILED: none.
QA: skipped by the lead's brief (small change).
REVIEW: skipped by the lead's brief (small change).
RISK: not seen in a browser by me; the human's look confirms it.

---

# The reopening before (the live bundle's test)

PHASE p2b (reopened again: `src/live/browser-bundle.test.ts` failing on the merged branch) — done

SHIPPED:
- Cause: `sideEffects: false`, not P4a. With it off the test passes, with it on `ofCodegen` is `[]`: the run imports of `codegen/calling-convention.ts` only `directCallArities` (a number), which the bundler inlines, leaving of the module nothing. The bundle is right: no emitter ships in `@istalang/ista/live`.
- The test and its banner say what holds: the live bundle holds no module of codegen but the calling convention (none, or that one); the host tab's bundle is shown to hold `emit.ts`, the control that the filter tells a codegen module (reviewer's nit). `docs/arch/codegen.md` stays true as written.
- Ran: `src/live`'s quick tests, 14/14.

DEVIATED: `src/live/browser-bundle.test.ts` is outside P2b's files; the lead's brief named it.
PLAN IMPACT: none.
DEFERRED: none.
DEBT FILED: none.

QA (vume, r29), verbatim:
> P2b re-examined at 3e5b7fd451: approve (recorded). Both commits only change src/live/browser-bundle.test.ts, and neither touches my findings. The relaxation is sound: the live bundle still fails on any codegen module but calling-convention.ts, of which the run reads one number (directCallArities), and the tab test containing emit.ts shows the check can tell one. That file: 2/2 pass, biome clean. Nothing else rerun.

REVIEW (bine, r26), verbatim:
> p2b recheck 5: APPROVE. 5197e5dedd is right: the run imports only directCallArities from codegen/calling-convention.ts, so with sideEffects: false a bundler may drop that module, and the rule that matters (no emitter ships in live) is still held. I ran the file: 2 of 2 pass. One nit, not blocking, validate it yourself: expecting [] can now pass for the wrong reason. The old expectation of calling-convention.ts also proved that the codegen path filter matches anything; if the folder moved or the module ids changed shape, the new one would stay green. The banner already says a host tab ships the emitter, so asserting in the second test that the tab bundle does hold codegen/emit.ts gives that control. While there, compare the sliced path to calling-convention.ts exactly instead of endsWith. I judged this commit only, not the p4a work also on the branch since my last verdict.

> p2b recheck 6: APPROVE. 3e5b7fd451 adds the control (the host tab holds emit.ts, by the same filter) and compares the path exactly. Ran the file: 2 of 2 pass. Nothing further on these commits.

RISK: the worktree's `own-install` lacked `pathe` again (the outer checkout's install is behind the lockfile); `npm install` in the worktree fixed it.

---

# The reopening before (plan.md § P2b)

PHASE p2b (reopened: plan.md § P2b) — done

SHIPPED:
- `package.json` says `"sideEffects": false`. The local page's scripts (every `.js` of `dist/playground-page` but `library/`), release build: 1,730,363 bytes before, 625,597 after (`chunks/row.js` 1,244,736 → 117,832). `playground/build/page-outputs.slow.test.ts` holds them free of the session's, the runner's and the definition's code, and under 1,000,000 characters: the build a test run makes carries React's development build, 884,456 in all.
- Class names are found one way, `candidatesOf`, over the built page's `.js` and `.html` and a panel's sources. Gone: `PageOutputs.classes`, `classes.txt`, its writer (the `@tailwindcss/oxide` scanner, dropped from `playground/package.json` and the lockfile) and its reader. Held by `dev-playground.test.ts` (a stub page) and `built-page.slow.test.ts` (the real one).
- The flaky test. Cause: it compared the reconnect's `after` with a view taken as the build was told, while the page could hear more events in the same read before the stream was cut; no wait was too short. Reproduced by forcing that order (red: `after=…:12`, expected `…:10`), fixed by comparing the last event heard at the loss, in it and in the hidden-page test beside it. Both passed 50 runs in a row with every core busy.
- `debts.md` § P2b: its three lines paid and deleted, the heading with them.
- Docs: `docs/arch/architecture.md`, `docs/arch/playground-plugins.md`, `playground/README.md`, contracts.md §6.

DEVIATED:
- The page's HTML is read for class names too, beside its scripts: `h-dvh` is written in `index.html` alone. The plan's debt line named `page.js` only.
- Two files outside my ownership, a line each: `examples/orm/library/host/playground/panel-bundle.test.ts` (P3's; it builds the type that lost a field) and `dev/panels.ts` (P1e's; the reader of class names, as the shared-file table allows).
- `dev.slow.nightly.test.ts` asserted `files[].changed`, which another phase removed since; the assertion follows what is told now.
- `started` of `dev-playground.test.ts` moved to `dev-playground.test-kit.ts` (`startedFixture`), so the slow test over the real page shares it.

PLAN IMPACT:
- `PageOutputs` is `{ imports, sharedExports, styles }`; `new Panels(page, texts)` takes the built page's texts that may hold a class name.
- The stylesheet is compiled over about 16k candidates where `classes.txt` held 2.6k; the slow and nightly tests show no cost worth a line.
- `sideEffects: false` is true of every consumer's bundle of the package: the site and the web shell too, which I did not build.

DEFERRED: none.

DEBT FILED: none. For the lead, from the reviewer: nothing enforces that no module of `src` is imported for its effect; a lint rule against unassigned imports in `src` would (`biome.jsonc`, not mine).

QA (vume, r29, at e216568ab4), verbatim:
> P2b re-examined at e216568ab4: approve (recorded). No violations.
> - Class names read off the built page: I compared the sheet ista dev compiles over dist/playground-page with the built page.css. 16 classes are absent, none used by the local page: they are the web shell example picker, its test stubs, or words in comments.
> - sideEffects: false: in the built package, the only modules that act on import are process or thread entries (cli/main, runner-entry, side-runs supervisor and runner). The package sources import no CSS.
> - styles.css absent: my earlier reproduction is gone from the tests because contracts.md §6 now says a built page always holds it. I judged against the amended contract.
> Ran: slow/nightly dev, built-page and page-outputs tests 12/12; quick src/cli/commands/dev, src/playground/page and the ORM panel bundle 67/67. Not run: full suite, verify, the site build (which sideEffects: false also affects).
> No tests added.

REVIEW (bine, r26), verbatim:
> REVIEW: phase p2b, recheck 3 (b66cdff87d, 76f58a3f3f, 87823c6a71)
> VERDICT: approve
>
> A second witness: validate and decide yourself.
>
> - Class names: the double standard is gone. `candidatesOf` reads the built page and the panels alike; `classes.txt`, its writer, its reader and the `@tailwindcss/oxide` dependency are deleted, and `built-page.slow.test.ts` holds it on the real page. `styles.css` is required again, so that debt is paid too.
> - `sideEffects: false`: I searched `src` for bare imports and top-level effects. No bare imports; the only effects I found are in files run as entries (`cli/main.ts`, `side-runs/runner.ts`, `side-runs/supervisor.ts`). The claim holds today.
> - Lost-stream test: it compares the last event heard when the stream is cut, which is the cause, not a longer wait.
>
> I ran the quick tier of `src/cli/commands/dev` and `page-outputs.test.ts`: 37 of 37 pass. I did not run the slow or nightly tests, so the page budget, the real-page stylesheet and the changed nightly test are unverified by me.
>
> NITS, not blocking
> 1. Nothing I found enforces the no-side-effect rule. A future `import './x.ts'` in `src` would be dropped silently from a consumer's bundle. A lint rule against unassigned imports in `src` would hold it (clean-dev: enforce checkable conventions by lint, not prose).
> 2. `playground/build/page-outputs.slow.test.ts` asserts `classes.txt` is absent: a test of history, which can go.
> 3. `debts.md` keeps an empty "## P2b" heading.
>
> OPEN DEBTS: `Panels` vs `DiskReadings`, and `Workspace.filesChanged`, both still in debts.md.
> ARCHITECTURE DOC: accurate.
> ROOT CAUSES: none new.

> p2b recheck 4: APPROVE. e216568ab4 only drops the assertion about the removed classes.txt, as nit 2 suggested; nothing else changed. Read, not run (slow tier). Still open, not blocking: no lint rule holds the no-import-side-effects claim, and the empty P2b heading in debts.md.

Nit 2 applied (e216568ab4), nit 3 applied, nit 1 above for the lead.

RISK:
- A consumer's bundle the tests here don't build: the site and the web shell under `sideEffects: false`. The lead's verify ends with the site build.
- A class the page composes at run time out of parts would reach no stylesheet; none does today (QA's comparison with the built `page.css`).

---

# The first round

PHASE p2b — done

SHIPPED:
- `ista dev [entry] [--port]` (`src/cli/commands/dev/`): the session in the CLI's process on the thread runner, builds from the served workspace over the disk (rebuilt on change, alike builds skipped), panels bundled by rolldown on first ask, one Tailwind stylesheet, a server on 127.0.0.1 (token first in the path, kept per project in `~/.ista/dev/` mode 0600; `Host`, `Origin` and `Sec-Fetch-Site` checked; no CORS, no cache), port 4780 by default.
- In the package: `httpTransport` (reconnects from its last id, no stream while hidden), `localAddresses` / `panelKey` / `eventLine` / `eventsRead`, `PageOutputs.styles`, `sourceShown`, all exported by `/playground` where a page needs them.
- The event log is bounded (debt paid): latest per standing thing, every `run` event, the last 10 000 moments; a page whose last id fell out starts over.
- `BuildShown.files[].module` filled (contracts.md §3); `Session.send` refuses a command of no kind.
- rolldown 1.2.15 and tailwindcss 4.3.5 are dependencies of the package.
- Tests: `dev.slow.nightly.test.ts` covers every done-when line against the built CLI as a process (5/5); quick tests of guard, token, panels, project builds, the server over the real transport, the watch loop in-process (QA's).
- New tier pattern `*.slow.nightly.test.ts` (vitest.config.ts): a night's test that needs the build runs in `slow`.

DEVIATED: none. The five contract points were approved by komu (#221660) and are in contracts.md §6; its two commits are cherry-picked here (`bb0373a864`, `afd9f1150f`), so the merge sees them twice, identical.

PLAN IMPACT:
- P2a writes `styles.css` with the page's own `@import`s flattened: `ista dev` resolves stylesheet imports only among the toolchain's packages.
- P2a's `loadPanel` asks the panel's address first, the stylesheet after: the sheet holds a panel's classes only once that panel is bundled.
- A panel's key in an address is `panelKey`'s encoded text, never decoded.
- A path with `..` no longer bears the token: 401.
- A panel that keeps failing to bundle is told changed at every watched change (attempt+1), related or not.
- `ProjectBuilds`' `source` shows only files of the last build, by the path the build names.
- `sharedExports` (`react-exports.json`) has no reader in `ista dev`: rolldown's `esmExternalRequirePlugin` needs no export names. Dropping it from the contract removes a file and its writer.

DEFERRED:
- contracts.md §6 "absent, P2b compiles Tailwind alone" is honoured by a fallback in `readPageOutputs`; drop clause, fallback and test once P2a writes the file (debt, below).
- A panel file inside the project's `node_modules` is not watched (QA, uncovered): the plan doesn't say installed plug-ins' panels reload. Lead's call.
- `website/.../tools/cli.md` gained a `dev` section; the site was not built locally.

DEBT FILED (debts.md):
- paid: the event log unbounded within a run; the transport closed while hidden.
- open, found not made: `test/exported-names.test.ts` fails on the task branch on `report`, exported by both fixture panels.
- open, lead's call: class names reach `ista dev` two ways (`classes.txt`, `candidatesOf`).
- open: `Panels` hand-rolls what `DiskReadings` is.
- open: `Workspace.filesChanged` is invalidation by hand on a high fan-in unit.
- open, after P2a: the absent-`styles.css` fallback.

QA (vume, r29), first verdict:
> P2b QA: VERDICT fail (recorded `herd verdict p2b changes`). Two violations, both with failing tests committed in eadfd70df6.
> VIOLATIONS
> 1. contracts.md §6 ("`PageOutputs` gains `styles` ... absent, P2b compiles `@import "tailwindcss"` alone") vs: `ista dev` does not start when the built page has no `styles.css`. observed: startedPlayground throws `ENOENT ... styles.css`. expected: it starts and `page.css` is Tailwind compiled alone over the page's classes.
> 2. plan.md § P2b ("a changed one is bundled again and that panel loaded again") and contracts.md §6 ("A panel that throws is loaded again with the next `attempt`") vs: a panel whose bundle failed on an import that names no file stays failed after the file is made. `Panels.changed()` reports nothing, so no `panel` event; and a reload at the next attempt is served the cached throwing module.
> TESTS ADDED: src/cli/commands/dev/dev-playground.test.ts (new, quick tier, ~6s): `startedPlayground` in-process on the paired runner; panels.test.ts: the reproduction of 2.
> RUN: Quick tests of src/cli/commands/dev, src/playground/page and event-log: 45 passed before my additions. The nightly `dev.slow.nightly.test.ts` against the build: 5 of 5 passed, so every done-when line of § P2b holds. Full suite and verify not run.
> UNCOVERED: a stand-in's panel file inside the project's `node_modules` is never watched; the token file's mode when the file or its folder already exists with wider modes; browser behaviour of the guard and of a hidden tab (P2a's and the lead's end-to-end).
> ROOT CAUSES: A bundle is keyed by what it managed to read, not by what it asked for. `PageOutputs.styles` is declared required while its contract alone says it may be absent.

QA, final:
> P2b re-examined: approve (recorded). 22f068a987 closes both violations: absent styles.css now compiles Tailwind alone, and a failed panel bundle is tried again at every change. Quick tests of src/cli/commands/dev and src/playground/page: 41 passed, both reproductions included. Note: a panel that keeps failing is told changed (attempt+1) at every watched change, related or not; harmless, no loop.

REVIEW (bine, r26), first verdict:
> VERDICT: changes required (three small ones; the structure is sound)
> 1. Contract change made silently: `PageOutputs.styles` / `styles.css` and `BuildShown.files[].module` are not in this branch's contracts.md; the flattening duty for P2a is unwritten. fix: amend §3 and §6, tell the lead.
> 2. DRY — a listed host to its file to its address has two homes: `listedHostFiles` + `addressOf` (program-hosts.ts) and project-builds.ts, which rebuilds the place by hand and adds an `isSaid` guess.
> 3. One decision, one home — who is answered is decided twice: `refusalOf` and `handler` both call `pathBelowToken`; the URL is parsed a third way in `route`.
> Filed as debt: class names two ways; `Panels` vs `DiskReadings`; `Workspace.filesChanged`; nit: a transport closed while hidden never ends `follow`.
> CORRECTNESS: None blocking. ARCHITECTURE DOC: Accurate.
> ROOT CAUSES: P2b reached into surfaces other phases own and did it in code only. `ista dev` is a second consumer of things built for one; where the first consumer's unit didn't fit, the phase wrote beside it instead of widening it.

REVIEW, recheck 1:
> p2b recheck: APPROVE. All three must-fixes are paid (listedHosts is the one reading of a listed host; admitted() is the one decision, and a path climbing out of the token now 401s; contracts.md §3 and §6 amended), and the transport nit too. One leftover, not blocking: contracts.md §6 says of styles.css "absent, P2b compiles @import "tailwindcss" alone", but no code does that.

REVIEW, final (after QA's fixes):
> p2b recheck 2: APPROVE. A failed bundle counting as changed at every move is the simple, robust answer (no tracking of unresolved imports), and the in-process test of the watch loop is a good day-tier hold. One thing I would have done the other way, filed as debt: the "absent styles.css" fallback in readPageOutputs serves a case that cannot exist once P2a writes it; it is an interim with no stated end. Drop it, the clause in contracts.md §6 and its test after P2a merges.

RISK:
- Never run against a real browser or the real page: `Sec-Fetch-*` handling, the import map injection and the stylesheet swap are proven at header and seam level only. The lead's e2e after P2a merges is the first real run.
- `playground/page-outputs.ts` (P2a's file) is edited here to write `styles`: expect a conflict with P2a.
- `fs.watch` recursive is exercised on macOS only.
- Quick suite reds on this branch, neither mine: `test/run-path.test.ts` (P4b), `test/exported-names.test.ts` (debt above). Full verify not run.
