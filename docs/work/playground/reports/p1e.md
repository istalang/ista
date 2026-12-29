---
status: done
---
PHASE p1e — done

SHIPPED:
- The files seam `ProjectFiles { isFile, read, sourcesIn, stdModuleAt }` (`src/project/project-files.ts`), with no Node import and no disk default; `resolvedPath` and `slashedPath` are gone, `findSources` is `files.sourcesIn`.
- Its two halves: `src/project/files/disk-files.ts` (`diskFiles`, `keptDiskFiles`, `DiskReadings`) and `src/project/files/memory-files.ts` (`memoryFiles(texts)`); one rule of what a source is, `files/source-rule.ts`, held equal over both by a property.
- The server off Node: `serveLanguage(connection, projectsOf)`, `servedProjects(root, { files, sideRunner })`, plus `openedProjects(params, cwd, reading)` for an app that serves what a client opens. `{ files, sideRunner }` is the existing `PackageReading` (`project/packages/manifests.ts`), `files` now required.
- Package entry `@istalang/ista/language-server` (`src/editor/lsp/language-server.ts`): `serveLanguage`, `servedProjects`, `memoryFiles`. depcruise rule `language-server-reaches-node` and a bundle test hold it Node-free (but avsc's `buffer`, `util`).
- `releaseModule` in `src/codegen/build/release-module.ts` (swc); `built-module.ts` is swc-free (`releaseModuleWith`).
- The CLI names the disk once: `CliEnvironment.files` (`cli/main.ts`); `ista lsp` keeps its own `keptDiskFiles`. `testProgramOf(cwd, paths, reading, snapshot)` and `listedHostFiles(entry, files)` changed signature.
- `src/project` split into `files/`, `toolchain/`; `vendor/vendored-state.ts` holds the Node half of `vendored.ts`.

DEVIATED:
- plan.md § P1e "the server normalizes what `vscode-uri` writes for `@`": replaced. `vscode-uri` differs from Node in 13 characters, not one (QA). URIs are written through the platform's `URL` plus Node's extra escapes, equal to `pathToFileURL` by property; `vscode-uri` is not a dependency.
- New direct dependency `pathe` 2.0.3 for paths in `project/` and `editor/lsp`.
- Lead-approved limit: `pathe` reads `\` as a separator on every platform, so on POSIX a file or folder whose name holds one is no longer found. Stated in `project-files.ts` and `architecture.md`; QA's property excludes that character. Both examiners ask for an explicit yes and a line in contracts.md §5.
- Sync stays Full; the spike's ranged edits were not carried (P2c's).

PLAN IMPACT:
- Every reader of a project passes `files`: `loadProject`, `packageRootOf`, `findProjectSources`, `readManifest`. CLI commands read `environment.files`.
- Import paths: `ProjectFiles`/`overlaidFiles` from `project/project-files.ts`; disk from `project/files/disk-files.ts`; memory from `project/files/memory-files.ts`; `toolchain-files.ts`, `toolchain-version.ts` under `project/toolchain/`.
- One biome `noBarrelFile` override block lists every package entry; add a file to its `includes`.
- A memory's `stdModuleAt` answers undefined: a project in memory has no toolchain file on its paths.

DEFERRED: none

DEBT FILED: none

QA (goli, r14):
First verdict: "VERDICT: fail … 1. plan.md § P1e "A file's address keeps today's spelling" — today's is Node's `pathToFileURL`; the server now writes vscode-uri's spelling with only `%40` put back, so 13 characters in any folder or file name change".
Recheck, verbatim: "QA p1e recheck — VERDICT: pass (herd verdict p1e approve). 7b45b75000 fixes violation 1: URIs go through the platform URL plus Node's extra escapes; my spelling tests pass, and an independent probe of 929 folder names (all ASCII incl. control chars, unicode samples) equals pathToFileURL and reads back. LSP tests rerun: 38 pass. For you to rule, not blocking: (1) the fix narrowed my property to exclude a backslash in a name: pathe reads it as a separator, so on POSIX a file or folder named with one is no longer found, where the base (node:path) found it; now stated as a limit in project-files.ts and architecture.md, but it is a behaviour change in a structure-only phase the plan does not name. (2) Reading stays laxer than the base, which threw: file:///play/a%2Fb reads as /play/a/b, file://host/x drops the host, and on POSIX file:///c:/x reads as C:/x. (3) Windows still unrun."
Tests QA added (c30225f049): `locations.test.ts` (spelling), `memory-server.test.ts` (a project with dependencies from memory equals disk), `built-module.test.ts` (a debug build bundles without swc).

REVIEW (nemo, r13):
First verdict: changes (four stale comments; `diskFiles` named in 8 CLI modules instead of at the composition root). Fixed in 5e646933e0; approved.
Final, verbatim: "p1e recheck 2: APPROVE, two points for the lead to rule on (validate yourself).
1. Behavior narrowed, and a property test narrowed to fit: locations.test.ts folderName now excludes `\`, because pathe reads `\` as a separator everywhere, so on POSIX a file/folder whose name holds `\` is no longer found (main, on node:path, served it). It is stated in project-files.ts banner, so not silent, but the plan said "existing suites pass unchanged": this is a contract-level limit of the seam (clean-dev B.1), needs an explicit yes, and a line in contracts.md §5 if accepted.
2. uriOfFile/fileOfUri are now hand-rolled over URL (vscode-uri dropped). Acceptable under DRY only because it is quarantined in one named unit, the rejected library is noted with why, and a property holds it equal to pathToFileURL. Residual: fileOfUri calls decodeURIComponent on the pathname, which throws URIError on a malformed escape (file:///a%zz) inside a request handler; node fileURLToPath threw there too, so no regression vs main, but returning undefined (it is then an unnamed buffer) would be the robust form and costs one orNothing-style guard. UNC hosts are dropped, fine while Windows is out of scope."

RISK:
- Windows is unrun: the CLI builds paths with `node:path`, the seam expects `/`; a drive URI reads back as `C:/…`. No Windows CI exists.
- After the reports above: merged the task branch again (P1d's `browserShims` is the bundle tests' list) and `fileOfUri` answers undefined on a malformed escape, so such a URI is a buffer; rechecked by both examiners.
- The lead's "clear message if cheap" for a backslash path: none added; such a path is reported as not found.
- `package-lock.json`: npm bumped its version field to 0.1.8 and dropped about fifty `"dev": true` flags on install.
- Whole quick tier last run before the URI fix (685 files green); after it, typecheck, lint, knip, citations and `src/editor/lsp` (37 files). Full verify is the lead's.
