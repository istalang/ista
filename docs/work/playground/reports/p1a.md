---
status: done
---
PHASE p1a — done

SHIPPED:
- `programOverStd` (`src/stdlib/std-program.ts`): the one place a program is assembled over the std.
  `project/project.ts`, `project/packages/manifests.ts`, `documentation/index.ts`,
  `documentation/checking.ts`, `scripts/profile/inputs.ts` and the language service's bench kit
  are on it; it is `buildProgram`'s only caller outside the core's own tests.
- `hostsTogether` (`src/runtime/host/boundary/host-modules.ts`): addresses and held packages in;
  externs, each module's raw `playground` export and problems out. `ista run`
  (`cli/hosts/program-hosts.ts`) and the standalone runner (`live/standalone.ts`) compose through
  it; `externsTogether`, `listedExterns` and `loadHostModule` are gone.
- Exports: `/compiler` (barrel `src/compiler/entry.ts`: `programOverStd`, `sideProgramRunner`,
  `compileProgram`, `diagnose`, `builtModule`, `projectModuleId` and their types),
  `/language-service` (`workspace.ts`, one module), `/interface` (`definition/formats/interface.ts`,
  one module).
- The `playground` layer declared in `dependency-layers.mjs`, `cli` above it.
- `src/cli/commands/build-workspace.test.ts`: a workspace over texts builds byte for byte what
  `ista build` writes, also after an edit.
- Docs: `architecture.md`, `boundary.md`, `docs/reuse/` (three files).

DEVIATED: none. Under the lead's barrel ruling, `/compiler` is a barrel; the other two are one module each.

PLAN IMPACT:
- **For the lead to decide (both examiners raised it): contracts §5 "a program from texts, built
  from the language service's workspace" names an outcome, not a unit.** Production has
  `programOverStd` only; a `Workspace` over in-memory texts with a loader exists three times in
  tests (`build-workspace.test.ts`, the bench kit, QA's exports test). Either P1e's
  `servedProjects` + `memoryFiles` is that unit (then the tests move onto it after P1e merges), or
  P1c writes one. Through `/compiler` alone only a one-module program builds: `importedModuleId`
  is not exported.
- `cli/program-interface.ts` (`programInterface`) is still in `cli`; P1c's build needs it below.
  Not in P1a's scope; a pure move.
- `HostProblem` and the `playground` values are untyped data (`unknown`); P1c exports and checks them.
- The layer lists only what contracts §1 names; P1c adds what its build imports (`compiler/compile`,
  `codegen`, `definition`, `stdlib`). `tsm.json` caps `src` at 14 entries: `src/playground` makes 15.
- Shared files at merge: `biome.jsonc` (my barrel override lists `src/compiler/entry.ts`; join with
  P1e's list), `knip.jsonc` (entry line for the barrel), `tsm.json` (`src/stdlib=24`,
  `compiler/program/program.ts` a contract, the `mounted-externs.ts` contract line removed as
  unneeded), `test/exports.slow.test.ts` (**QA extended it for barrels in ed4a6f1119, against your
  note that P1e's nosa does: two versions to reconcile**).
- P1e conflicts expected, textual only: `project/project.ts`, `project/packages/manifests.ts`,
  `cli/hosts/program-hosts.ts` (it still imports `diskFiles` from today's `project-files.ts`).

DEFERRED: none.

DEBT FILED:
- `.vscode/extensions/ista/package.json` ends with no newline on main, so `biome ci` fails before
  depcruise runs in `npm run lint`; blocks verify at merge.
- Shipped declarations fail a consumer's typecheck with `skipLibCheck: false` (TS1170, a zod enum's
  `[-Infinity]` key), from `/runtime` already.
Both are main-wide: the reviewer suggests `docs/work/tracker.md` at merge.

QA (hone, r12), verbatim:
P1a QA verdict: pass (herd verdict p1a approve), examined 35728231b3..05e27f52ef, plus my test commit ed4a6f1119.

VIOLATIONS
1. plan.md § P1a, "the existing suites pass unchanged" — the existing export test failed on the new ./compiler export.
   repro:    npx vitest run --project slow test/exports.slow.test.ts   (at 05e27f52ef)
   observed: "./compiler ships its JavaScript and declarations, with every value declared" fails at
             test/exports.slow.test.ts:26: the barrel's declarations are `export { … } from`, which
             the test read as declaring nothing.
   expected: every export passes.
   status:   fixed in the test (barrels are the human's ruling, contracts.md §1): it now reads a
             barrel's re-exported values and holds each to the built JavaScript. 18/18 pass.
             No production change needed.

E2E TESTS ADDED (ed4a6f1119)
test/exports.slow.test.ts
- a barrel entry's re-exported values are checked against its JavaScript, types apart
- a program built from a Workspace through ./compiler, ./language-service and ./stdlib alone
  equals, byte for byte, what the sources build

WHAT I CHECKED, AGAINST THE DONE-WHEN
- Program entry: `programOverStd` (src/stdlib/std-program.ts) is the only non-test caller of
  `buildProgram`; project/project.ts, project/packages/manifests.ts, documentation/index.ts,
  documentation/checking.ts and scripts/profile/inputs.ts are all on it (grep over src, scripts, test).
- Hosts: `hostsTogether` (src/runtime/host/boundary/host-modules.ts) is the only composition;
  `ista run` (cli/hosts/program-hosts.ts) and the standalone build (live/standalone.ts) both go
  through it; the only other `importedHostModule` caller is the golden pipeline's test helper.
  Parity with the old code read path by path: --host, listed hosts, a missing file, a linked
  package's refusal, unfit before repeated, the standalone's messages and exit codes. The copy of
  the externs object changes nothing: the runtime reads own enumerable keys too (host-natives.ts).
- Workspace build: src/cli/commands/build-workspace.test.ts passes, byte for byte against `ista build`.
- Exports: ./compiler, ./language-service, ./interface exist in dist with declarations; a scratch
  consumer outside the repo, resolving the package by name, typechecks (skipLibCheck on) and runs
  a build through them. Their built import graphs reach no `node:` built-in (only the `buffer`
  and `path` packages, as ./live's does already).
- Layer: `playground` declared in dependency-layers.mjs below cli, above hosting, live, runtime,
  project and editor/language-service, as contracts.md §1 says; cli lists it.
- architecture.md names runtime/host/boundary/host-modules.ts `hostsTogether` as the composition's home.

WHAT I RAN
- quick: host-modules.test.ts, build-workspace.test.ts, run-host.test.ts, run-program-hosts.test.ts,
  run.test.ts, src/cli/hosts: 73 passed.
- slow: test/exports.slow.test.ts (1 failed at HEAD, 18 passed after the test fix),
  build-standalone.slow.test.ts, run-host-process.slow.test.ts: passed.
- tsc -p tsconfig.json: clean. depcruise src examples website: no violations. npm run citations: clean.
  biome ci over the touched folders and my test: clean.
- Not run (the lead's): full suite, knip, cohesion, site, typecheck of examples and website.

UNCOVERED
- Ambiguity, contracts.md §5 "A program from texts, built from the language service's workspace"
  (used by P1c, P2b, P2c) against §1 "the workspace imports the package by its exports only":
  through the exports alone only a single-module program builds. Two modules need a loader, and
  `importedModuleId` is not in ./compiler.
  repro:    Workspace + programOverStd with main and prices as roots, no loader, `from './prices' import total`
  observed: error 3000 "No module is named './prices'."
  The plan does not say whether ./compiler must suffice alone or whether P2c gets this from
  /language-server (P1e).
- Ambiguity, plan.md § P1a "a build is made from it": no production unit makes a workspace over
  texts; the only one is `workspaceOf` inside build-workspace.test.ts, so P1c writes it again or moves it.
- Parity of `ista run` with the base commit was checked by reading the code and by the existing
  run suites, not by running the base commit side by side.

DEBT FILED (docs/work/playground/debts.md, not P1a's change)
- The shipped declarations fail a consumer's typecheck with `skipLibCheck: false`: TS1170 on the
  computed key `[-Infinity]` of a zod enum in dist/definition/tables/types.d.ts, tables/index.d.ts
  and run/run-tables.d.ts, reachable from ./runtime already, and from ./compiler through
  dist/compiler/lowering/tables/folding/unfolded.d.ts too.

ROOT CAUSES
- The slow tier was not run after the barrel commit (85ff609774); the export test is slow-tier
  only, so the quick suite could not show the failure.
- The export test assumed "each export maps to a real module", a rule the barrel ruling changed
  without the test being updated in the same commit.

REVIEW (dinu, r11), verbatim:
First verdict (85ff609774): approve (two cheap items below are worth doing in this phase; neither blocks)
Checked: diff 35728231..HEAD against plan § P1a and contracts §1/§5. Ran depcruise (clean, 0 violations), the two new tests (11 pass), biome on the changed files (clean). Not run: full verify, the wider suites.
Done-when: all five listed files are on `programOverStd`; `ista run` and `live/standalone.ts` both compose through `hostsTogether`, the old `externsTogether`/`listedExterns`/`loadHostModule` are gone; the byte-for-byte test exists and passes; architecture.md and boundary.md name the home.
QUALITY — worth fixing now
1. clean-dev:dry / no-double-standards — `src/editor/language-service/bench-modules.test-kit.ts:34` still assembles `buildProgram({... ...stdEnvironment() }, previous)` itself, outside the core. [...] One call to `programOverStd`, or the rule's wording is already false on day one.
2. clean-dev:dry (question for the lead, not a defect) — contracts §5 gives P1a "a program from texts, built from the language service's workspace" for P1c, P2b, P2c. In production that is `programOverStd` only; the in-memory `ProgramLoader` (`workspaceOf`) and compile+`builtModule` (`builtFrom`) live in `build-workspace.test.ts`. If consumers get their workspace from P1e's `servedProjects`/`memoryFiles`, fine — but then the test proves a loader no consumer uses, and should move onto that path once P1e merges. If they don't, three phases will each write `workspaceOf`. Say which in contracts §5.
QUALITY — nits, no action required
- `hostModuleUrl` (`cli/hosts/host-module.ts`) is a one-line wrapper over `pathToFileURL(path).href`; `test/golden/pipeline/index.ts` now imports `cli/` for it. (deep modules)
- `src/compiler/entry.ts` sits in `compiler/` but imports stdlib, runtime and codegen, all above it; the file-level layer makes it legal. Fine under the barrel ruling, noting it as a question of home only.
- `programOverStd`'s `previous: undefined` means "the std base", so "none" is spelled `stdAlone()` (scripts/profile/inputs.ts). Documented; acceptable.
CORRECTNESS
1. Tiny ordering change in `hostExternsOf` ("no behaviour changes"): a missing file is now reported before an earlier-listed module's unfit problem [...]. No test covers it; likely nobody cares — decide and move on.
DEBT
- debts.md's entry (`.vscode/extensions/ista/package.json` newline makes `biome ci` fail before depcruise in `npm run lint`) means lint never reached the layer check on this branch. I ran depcruise directly: clean. It must be fixed before verify at merge; it belongs in `docs/work/tracker.md` if it outlives this task.
ARCHITECTURE DOC
Accurate for this phase.
ROOT CAUSES
The one pattern: the contract's "program built from the workspace" names an outcome, not a unit, so the phase satisfied it with a test-local composition. Naming the unit (and its module) in contracts §5 closes both item 1 and item 2.

Recheck (aebba99037, 05e27f52ef): approve. Both items closed: the bench kit is on programOverStd, and host problems are back in list order. Ran: biome on the changed files (clean), run-host.test.ts (16 pass). Nit, your call: the unfit branch re-finds the address by host name and re-probes the disk to reword the message; an index on the unfit problem (as `repeated` already has) would drop the lookup. Side effect to know: the bench workspace now shares stdBase on its first build where it used to parse the std itself — fine unless a bench times that first build. Open for the lead, unchanged: name in contracts §5 the unit P1c/P2b/P2c build a program from the workspace with.

Recheck (ed4a6f1119): approve. Test-only plus one debt line; I read it, did not run it (slow tier, needs a build). Notes, none blocking: (1) this is now the third hand-written in-memory Workspace loader in tests (build-workspace.test.ts workspaceOf, bench kit, exports test) — more weight on the open item for the lead: name the one unit in contracts §5, and these collapse onto it. (2) reExportsOf parses .d.ts with regexes beside the existing declaredValue regex; consistent with what was there, but if it grows a third shape, read exports through the TypeScript API instead of adding another pattern. (3) both debts.md entries are main-wide, not this task: move them to docs/work/tracker.md at merge or they die with the task folder.

RISK:
- Run by me: build, typecheck (root, examples, website), knip, cohesion, citations, depcruise, the
  whole quick tier (684 files), and the slow tests of what moved. Not run: the whole slow tier,
  site, and `biome ci` to a clean end (the debt above stops it; my files are clean).
- The standalone bundle now holds `mounted-externs.ts`, which it never calls.
- `ista run` now loads every listed module even when one's file is missing (before, too: loads
  ran in parallel), then names the first problem in list order.
