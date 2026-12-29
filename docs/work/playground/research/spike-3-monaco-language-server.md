---
description: what the Monaco and language server spike ran and found — the server in a web worker with no Node built-in, Monaco's own LSP client against it, the build made from the workspace's program, sizes, the read-only view, bundling — read before building the files seam, the editor or the session's build
owner: toolchain
status: active
applies_to: playground base
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, spike]
---

# Spike 3: Monaco on the language server

Scratch: `/private/tmp/claude-501/s/135030569812/scratchpad/spike-3/`, `$S` below. Monaco 0.58.0,
rolldown 1.6.0 and the repo's 1.2.15, Vite 8.3.5, headless Chromium (Playwright's build 1223).

## 1. Verdict per question

| # | Verdict |
| --- | --- |
| 1 Server in a worker, off Node | **Held, with a wider files seam.** One composition: `serveLanguage(connection, projectsOf)`. Node and the browser differ only in the connection, the files and the side runner handed in |
| 2 Monaco over LSP | **Held.** Use **plain `monaco-editor` with its own LSP client** (`monaco.lsp`, since 0.55), no bridge library. **Must change:** the server must accept ranged edits, and about 40 lines in the page mend two faults of that client |
| 3 Sizes | Editor 1.28 MB gzip, worker 0.82 MB gzip, first error drawn about 1.15 s after a local load |
| 4 One owner of texts | **Held.** The build comes from the workspace's program, is checked once, and is byte for byte what `ista build` writes. Missing: a way to reach the workspace, and `builtModule` free of swc |
| 5 Read-only mode | **No Monaco.** `highlight()` already runs the very function behind the server's semantic tokens |
| 6 Bundling | **rolldown bundles it, with two additions:** a CSS plugin of about 10 lines, and Monaco's editor worker as an entry of its own. Vite needs the second too |

## 2. What was run

| Command | Shows |
| --- | --- |
| `node $S/build/node-imports.mjs <repo> <entry>` | the Node built-ins an entry reaches |
| `python3 $S/build/patch.py; python3 $S/build/patch-cli.py` | the first patch (the ranged edits were added after); the result is `$S/repo` |
| `node $S/web/bundle.mjs <name> <entry>` | rolldown bundles and sizes |
| `node $S/web/t2.mjs page-public` | every editor feature, in the browser |
| `node $S/web/t3.mjs <name> [root]` | time to the first squiggle, bytes fetched |
| `node $S/web/t4.mjs` | read-only view; edit → build → run in a second worker; definition into std |
| `node $S/web/t5.mjs` | two files at once |
| `node $S/build/owner.mjs workspace` (also `check-first`, `compile-only`) | the check is shared; warm times |
| `node $S/build/stdio.mjs <ista-text-hook>` | the patched `ista lsp` in Node |

### 2.1 Node built-ins today

Under `src/editor/lsp/`: `server.ts` and `locations.ts` (`node:url`), `served-projects.ts`
(`node:path`, `node:url`), `project-loader.ts` (`node:path`). All import
`vscode-languageserver/node`, for which the package's neutral `.` entry serves as well.

What they pull in, all in `src/project/`:

| File | Built-in |
| --- | --- |
| `project-files.ts`, `sources.ts`, `vendor/package-files.ts`, `vendor/vendored.ts` | `node:fs`, `node:path` |
| `toolchain-files.ts` | `node:fs`, `node:path`, `node:url` |
| `toolchain-version.ts` | `node:fs` |
| `file-loader.ts`, `package-root.ts`, `project.ts`, `packages/manifests.ts`, `packages/package-layout.ts` | `node:path` |

The compiler, std, side runner and formatter import none of their own. After the patch the server's
graph has only avsc's `buffer` and `util`, which `src/live/browser-bundle.test.ts` already pins.

The seam exists but leaks: `= diskFiles` defaults, `findProjectSources(root)`, `manifestRootOf(dir)`
and `vendoredPathsIn` go to the disk whatever files the caller holds.

### 2.2 In the browser

`node t2.mjs page-public`, on the leave request as `/play/leaveRequest.ista` (trimmed):

```text
--- clean []
--- broken 60 ms [ '17:22 5001 Expected Int, found String.' ]
--- undone []
--- completion [ 'debug, Function', 'error, Function', 'info, Function', 'Level, Enum', ... ]
--- hover "live async fn askManager(req: LeaveRequest) -> Decision  Go to: LeaveRequest · Future · ..."
--- definition local  36:15 (finish)
--- formatted back to the original: true
--- build compiled  same program true  527 KB
```

Definition into std opened `std:log.ista` read only at `fn info(message: String):` (`t4.mjs`).
Inlay hints showed too. Signature help, rename, references, folding and quick fixes are wired by the
same client; they were not checked.

**Highlighting.** The VS Code extension has both a TextMate grammar and semantic tokens. Monaco takes
the semantic tokens from the server with `'semanticHighlighting.enabled': true` and no grammar.
Two consequences: text is uncoloured until the worker first answers, and code inside a hover is
not coloured. Monaco's stock theme has no colour for `function`, so the page's theme must name the
server's token types (`semantic-types.ts`).

### 2.3 One owner

`node owner.mjs`, a cold process each:

```text
check-first: check 594 ms, then compile 786 ms      compile-only: compile 1326 ms
```

The two add up, so the check is not repeated (`checkerOf` keeps one checker per program). Through the
workspace, after warm-up: diagnostics 21 ms, compile 115 ms, emit 24 ms per edit.
`cmp out-workspace.mjs out-cli.mjs` finds no difference from the released `ista build`.

In the browser, an edit to `6 * 8`, a build asked for at once, and the module run in a second worker:

```text
{"kind":"finished","value":"48",...,"logs":[{... "message":"hello from the worker's build"}]}
```

As written, the module failed in the worker: it imports `@istalang/ista/live` by name, which a worker
can't resolve. It ran once that name was replaced by the URL of a bundled `live.js`. Spike 1 met the
same.

### 2.4 The same server in Node

`stdio.mjs` on the patched `ista lsp`, files on disk: diagnostics, two ranged edits in one change, and
a definition into another file all answered. `check` and `run` of the patched CLI worked on the same
project. The repo's own LSP tests on the patched copy, sweeps left out, with their call sites adapted:
**11059 passed, 2 failed**. Both failures are `vscode-uri` writing `@` as `%40` in a vendored folder's
URI. The rest of the suite was not run, and about 60 other test call sites were not adapted.

## 3. What the contract must say

```ts
// project/project-files.ts: no Node import, and no default anywhere
interface ProjectFiles {
  readonly isFile: (path: string) => boolean;
  readonly read: (path: string) => string;
  /** Every source under `directory` ending in `suffix`, nested packages and vendor/ left out. */
  readonly sourcesIn: (directory: string, suffix: string) => readonly string[];
  /** The std module whose source this file is; replaces `resolvedPath`, which served only this. */
  readonly stdModuleAt: (path: string) => StdModuleName | undefined;
}
function memoryFiles(texts: ReadonlyMap<string, string>): ProjectFiles;
// project/disk-files.ts, Node's: diskFiles, and keptDiskFiles (texts kept by stat, the server's)

// editor/lsp/
type ServedOn = { readonly files: ProjectFiles; readonly sideRunner: SideProgramRunner };
function servedProjects(root: string, on: ServedOn): ServedProjects;
function serveLanguage(
  connection: Connection,
  projectsOf: (params: InitializeParams) => ServedProjects,
): void;
```

The session makes the projects itself, so it holds the workspace:

```ts
const projects = servedProjects('/play', { files: memoryFiles(texts), sideRunner });
serveLanguage(createConnection(new BrowserMessageReader(port), new BrowserMessageWriter(port)), () => projects);

const { workspace, documents } = projects.of(uri);
const compiled = compileProgram(workspace.program, documents.moduleOf(uri));
if (compiled.kind === 'compiled') builtModule(compiled.definition);
```

- **LSP has a `MessagePort` of its own,** passed to the worker in its first message, so the session's
  protocol and LSP never share a channel. `monaco.lsp.createTransportToWorker(port)` took the port.
- **A build must follow the edits it is meant to hold.** They travel on two channels, and nothing
  orders one against the other. The build command should carry the document's version, or be a
  request on the LSP channel. The spike's one edit-then-build came out right; that proves no order.
- **Sync is incremental.** Monaco's client sends ranges even to a server that announced `Full`.
- **The entry is a module, not `main`:** a package of several programs has one workspace.

**What the page mends in Monaco's client** (`$S/web/src/page-public.ts`, a wrapper around its transport):

1. It lower-cases a document's URI on open, change and close, but not in requests. A file named
   `leaveRequest.ista` would be two documents. The wrapper restores the model's own spelling.
2. It throws on a location in a document with no model. The wrapper asks `ista/source` for a `std:`
   document and makes its model first. `registerEditorOpener` then shows it, read only.
3. **Not mended:** hover text is always untrusted, so the "Go to" links (`command:ista.openLocation`)
   show as plain text. No option changes it for hovers.

## 4. Changes the toolchain needs

Patch: `$S/toolchain.patch` (`src` only, tests' call sites included). Outside tests it touches 42
files, about 420 lines added and 380 removed, most of them moved.

| Where | What | Lines |
| --- | --- | --- |
| `project/project-files.ts` → new `project/disk-files.ts` | the disk half, `DiskReadings` and the source scan moved out; `memoryFiles` added | 150 moved, 35 new |
| `project/*`, `project/packages/*` | `files` required everywhere; paths by `pathe` | 40 |
| `project/vendor/vendored.ts` → new `vendored-state.ts` | the loader's half apart from the package manager's, which hashes files | 50 moved |
| `project/toolchain-version.ts` | the version imported from `package.json` | 5 |
| `editor/lsp/*` | the neutral `vscode-languageserver` entry, `ServedOn`, `vscode-uri`, incremental sync on the existing `applyEdits` and `spanOf` | 70 |
| `codegen/build/built-module.ts` → new `release-module.ts` | swc, a native addon, kept out of a debug build | 20 |
| `cli/*` | `diskFiles` named at each command | 40 |

Decisions for the phase:

- **New dependencies:** `pathe`, and `vscode-uri` made direct. `pathe` writes `/` on Windows as well;
  the spike ran on macOS only, so Windows is untested.
- **URI spelling:** keep today's (`pathToFileURL`, `@` unescaped) or take `vscode-uri`'s and change two
  tests.
- **`import … with { type: 'json' }`** ran from source and in rolldown. The package's own `tsdown` build
  was not run with it.
- The banner of `editor/lsp/server.ts` rejects ranged edits so texts can't drift. Keeping that means
  rewriting each change in the page to the model's whole text instead. The server's way is less code
  and is what the protocol's clients expect.

## 5. Costs measured

| Part | Raw | Gzip |
| --- | --- | --- |
| Monaco with its LSP client, JS | 4096 KB | 1045 KB |
| its CSS, icon font inlined | 450 KB | 135 KB |
| its editor worker | 335 KB | 99 KB |
| **Editor, all fetched** | **4881 KB** | **1279 KB** |
| Worker: compiler, language server, std, debug build | 2731 KB | 821 KB |
| Runtime library a built module imports (`live.js`) | 838 KB | 255 KB |
| Read-only view, parser included | 126 KB | 38 KB |

| Route | Fetched for the editor, gzip | First squiggle, 5 loads |
| --- | --- | --- |
| `monaco-editor` and its client, rolldown | 1279 KB, 3 files | 1139–1197 ms |
| the same, Vite | 1248 KB, 6 files | 1177–1466 ms |
| `monaco-languageclient` 11, Vite | 2868 KB, 57 files | 1387–1411 ms |

Times are from navigation on this machine, from a local server with nothing cached, so download time is
nearly absent. Importing `monaco-editor` whole costs 7 KB more than its bare API, as each language is a
chunk loaded on use. The client imports every editor feature, so there is little left to trim.

**Why not `monaco-languageclient`:** it works, and its hovers and std documents are VS Code's own
client's. It costs 1.6 MB gzip more, 142 MB of `node_modules`, a global start allowed once per page, and
a VS Code extension host. Two mended faults don't justify that.

**Bridge libraries on npm:** `monaco-lsp-bridge` is at 0.0.5 and `monaco-lsp-adapter` dates from 2019.
Neither was run, as Monaco's own client covers them.

## 6. Failed attempts

- **Monaco's client on today's server:** after one edit the server held only the inserted line, and
  reported errors at line 1. Hence incremental sync.
- **rolldown alone:** "Bundling CSS is no longer supported". Hence the plugin in `bundle.mjs`.
- **Relying on `new URL(…, import.meta.url)` for the editor worker:** rolldown leaves it as written; Vite
  copies the file unbundled and it fails to load. Hence its own entry and `MonacoEnvironment`.
- **`monaco-languageclient` with a `MessagePort`:** its `Worker` option takes a worker, so it needed a
  hand-written connection object, found on the third try.

## 7. Reuse and quality notes

- **The read-only view needs no new code in the toolchain.** `highlight(code)` in
  `src/documentation/index.ts` and the server's provider both call `semanticTokensOf(parseSource(…))`.
  In `ista dev` the session's process can send the spans, so the page loads no parser either. The view
  still has to draw the running line and stale marks itself; the web's Monaco draws them as
  decorations, so keep one small interface for both (`reveal`, `mark`).
- `website/src/code-blocks/colored-ranges.ts` already turns `highlight()` into coloured ranges: look
  there first.
- `src/documentation/index.ts` reaches the disk through `loadProject` and `diskFiles`, so a page can't
  import `highlight` from `@istalang/ista/documentation`. It needs an entry of its own if a page ever
  highlights by itself.
- `language-configuration.json` (brackets, indentation, comments) is the extension's. The page should
  read the same file. The spike did not.
- `buffer` and `util` had to be shimmed here too, as in `examples/vite.config.ts` and the site (P1a).
- `Workspace` needed no change.
