---
status: done
---
PHASE p1f — done
SHIPPED:      `sideRunner` is required in `ProgramOptions`, `Program` and `ProjectOptions`; the checker's `evaluatorOf` is
              required too, so nothing asks whether there is a runner (5974 and its branch gone). `dataModules`, the
              data-module rule and 5975 are gone: `package.ista` and `package-lock.ista` are ordinary modules whose
              constants' calls run. `readManifest`, `readLock`, `declaredManifest`, `declaredLock`, `packageLayoutOf` and
              `vendoredKnown` take a `PackageReading { sideRunner, files? }`; `project` imports no runtime. `fmt`, the
              package commands (`add`, `remove`, `update`, `vendor`, `verify`), `listExterns`, `describeModules` and every
              test kit give a runner (`testSideRunner` is every test program's default). A manifest reaching the clock is
              5971 at the manifest; an endless loop 5972; an array doubled without end 5970 at the size limit (12 s, slow
              tier test). §13.2, §5.1, §17.3, the site's packages page, architecture.md and the reuse index say it.
DEVIATED:     none of the plan. Shapes chosen here: `stdBase()`/`stdAlone()` return `ParsedModules` (only trees, no
              runner; `buildProgram`'s `previous` takes that, `loadModules` split out of it); tests make checkers through
              `checkerOf` (`checkProgram` is left to compile.ts and the fake-evaluator kit); `checkedApart` moved to
              `checker/checked-apart.test-kit.ts` (an import cycle); `loadedSideRunner` moved to
              `cli/commands/side-runner.ts` (cohesion). §17.3 gained a sentence: the commands computing no other constant
              run a manifest's calls on the default fuel, with no `--constant-fuel` (the reviewer's question; say if they
              should take the option instead).
PLAN IMPACT:  P3: no "no runner" mode exists to remove; `CallRefusal` is `instanceResult | openInstance`;
              `ConstantCalls` is `refused | run`. A program is built with `sideRunner` always; a std base is
              `ParsedModules`, not a `Program`. P2/P3 reading manifests pass a `PackageReading`.
DEFERRED:     none
DEBT FILED:   - [ ] A constant's call retaining memory without end crashes the toolchain (V8 heap out of memory), no
              diagnostic; on the base commit too, and since P1f reachable from a dependency's manifest, against §13.2
              (filed by QA; the reviewer asks for a phase, P3 closest, or the human's acceptance before merge).
              Not filed, seen: an array doubled without end takes 12 s to meet its size limit, as fuel counts steps, not
              elements copied (the same root as the debt above).
QA:           "p1f QA: PASS (approve). Added src/cli/commands/manifest-calls.test.ts (committed). Manifest+lock command:
              +31..58ms. All repo manifests/locks read as before. One pre-existing issue filed in debts.md: a call
              retaining memory without end OOM-crashes the toolchain, now reachable from a dependency manifest
              (contradicts §13.2 "never ends is an error")."
REVIEW:       Round 1: "VERDICT: changes required (small; the design is right and the behaviour holds)": the site's
              packages page still said a manifest calls no function; `stdBase(sideRunner)` a false dependency;
              `PackageReading` restated by the package commands; minor: the banner's budget sentence, `--constant-fuel`
              on the package commands, three badly wrapped comments. All applied.
              Round 2 (3a744ba224): "VERDICT: approve, no debt."
              Round 3 (6aaae152fa, after QA's test): "VERDICT: approve. The §17.3 wording is right now; the new tests
              cover what users meet. 1. The unbounded-memory debt: fair to file, as it predates P1f and lives in the
              runner. But it names no phase or owner, and P1f widened it: `ista add` or `vendor` of a dependency can now
              crash the toolchain, against §13.2. Give it a phase (P3 looks closest) before the task merges, or have the
              human accept it. 2. Nit: the banner of src/cli/commands/manifest-calls.test.ts says every command is
              covered, "`fmt` included", but no test there runs `fmt` (nor add, remove, update). Add `fmt`, or narrow
              the sentence." QA then fixed the nit in its test (eea5f60339: `fmt` and `remove` covered, the banner exact).
RISK:         The 100 ms criterion: measured on a machine at load 40 to 100, so by CPU time, 21 runs each, median, against
              the base commit's build: `fmt --check` +60 ms, `verify` +40 ms, `check` 0 ms; QA measured +31 to +58 ms.
              P3 measures it again by its own criterion. Checks: the quick tier whole once (662 files, 14,178 passed)
              before the review fixes, then only the touched files; typecheck, lint, cohesion, citations and the site
              clean; slow tier and verify not run (the lead's, at merge). All 36 tracked manifests and lockfiles read
              (the 37th file of that name is the std's schema module, no manifest).
