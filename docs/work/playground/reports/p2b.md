---
status: done
---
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
