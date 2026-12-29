---
description: evaluation of the playground's delivery ideas (A1–A5 where it runs, G4 API under every action, H1–H4 packaging) against the code — package exports and bundle, layer placement, security of user code and of a local server, what the session protocol must hold; read before choosing the playground's shells and packaging
status: active
last_updated: 2026-12-29
tags: [playground, evaluation, delivery, exports, security, protocol]
---

# Playground delivery: evaluation of A1–A5, G4, H1–H4

Read at commit `0960a86ece`. **[code]** read in the repo, **[ran]** probed here (scratchpad
`eval-delivery/probe.mjs`), **[platform]** web-platform or Node knowledge not checked in this repo,
**[research]** taken from `research/` unverified.

## 0. What decides most

1. **A worker boundary and a socket boundary have the same shape**: serializable, asynchronous,
   commands one way and events the other. A1 alone already forces the protocol A3 asks for, so A3
   costs little more than A1 done properly, and A2 then reuses it.
2. **The two shells differ in authority, not in UI.** The worker shell runs a program nobody
   trusts with no host modules; the socket shell runs the developer's own program with their real
   host modules (project JavaScript). Every difference the page must show follows from that:
   which externs can be "passed to the real host", whether sources are editable, whether a store
   outlives a reload.
3. **`ista dev` inside the `ista` executable forces the session core into `src/`.** The package's
   own code can't import a package that depends on it. A5(b) pure (everything outside, on exports)
   is only possible if the dev server is another package's executable.
4. **The built package bundles for a browser today [ran].** From `dist/`, not `src/`: compile +
   run + `Host` is 2.39 MB minified, 737 KB gzip; adding the language service's `Workspace` adds
   10 KB (2.40 MB, 740 KB); run only (`live`) is 0.80 MB, 246 KB; `Host` + store 0.91 MB, 280 KB.
   The only Node built-ins reached are avsc's (`buffer`, `util`, and `crypto`, which avsc maps
   itself). `documentation` reaches `fs`, `path`, `url` through `src/project`.
5. **A page that only runs a prebuilt program needs a third of the bytes** (finding 4), so docs
   Run buttons and the landing page need not load the compiler until the reader edits.
6. **Nothing on this axis needs a language change.** It needs toolchain changes: three exports, a
   front door, a `dev` command, two host seams (commit event, pacing). One manifest convention
   (§6.6) reduces "ask the person" to an existing feature.

## 1. Facts verified against the code

| Fact | Where |
| --- | --- |
| Exports are per module, one line of `package.json` each; tsdown entries and tests derive from it | `scripts/package-exports.ts`, `tsdown.config.ts`, `test/exports.slow.test.ts` |
| Declarations are **not** derived: `tsconfig.declarations.json` lists files by hand | `tsconfig.declarations.json` |
| The main build is unbundled, `platform: 'node'`; two bundles are built beside it (standalone, VS Code client), so "a bundle built with the package" has precedent | `tsdown.config.ts` |
| `architecture.md` already plans "`ista/compiler` and `ista/language-service` later" | `docs/arch/architecture.md:34` |
| Layers are an allow-list; `cli` may import `runtime`, `project`, `editor/lsp`, not `hosting` | `dependency-layers.mjs` |
| Node built-ins are allowed only in `cli`, `editor/lsp`, `project`, `editor/vscode-client`; `live` and `hosting` are held browser-safe by rule `live-reaches-node` | `.dependency-cruiser.mjs` |
| Only the runtime may compile a Definition in process (`new Function`) | rule `in-process-compiled-outside-runtime` |
| The site may import the toolchain only as the package; examples import no other example | `.dependency-cruiser.mjs` `allowed` |
| The VS Code client may import only `editor/lsp/client-protocol` | `dependency-layers.mjs` |
| Side programs (constants run while checking) run in a memory-limited worker thread in the CLI; "a browser … composes the in-process runner, and has fuel and its charges alone" | `src/cli/commands/side-runs/worker-runner.ts` |
| Fuel does not price a huge `Int` or a joined string, so fuel alone doesn't bound memory | same banner |
| `ista run` is the one command that loads a package's JavaScript: "Only what is listed is loaded, and only here" | `src/cli/hosts/program-hosts.ts` |
| An extern no listed module implements refuses the start | `src/runtime/run/externs.ts` (`missingNatives`) |
| `ista lsp` speaks stdio only; `editor/lsp/server.ts` imports `node:url` and `project/` | `src/cli/commands/lsp.ts`, `src/editor/lsp/server.ts` |
| The extension starts nothing in an untrusted workspace, since that runs the workspace's `ista` | `.vscode/extensions/ista/package.json` |
| The site is static files on Cloudflare, no CSP, no COOP/COEP | `website/wrangler.jsonc`, `website/public/_headers` |
| The package has no HTTP or socket dependency; hosted-app uses hono with SSE down and POST up | `package.json`, `examples/hosted-app/host/server/server.ts` |
| A `HostCall` carries `instance`, `program`, `effect`, `resolver()`; no location, no id | `src/runtime/host/boundary/host-natives.ts` |
| `Host` reports `logs`, `frozen`, `failed`, `refused`, and `ran(instance, activation, program)` after a commit | `src/hosting/host.ts` |
| A host serves a store by `main` opening a runtime **or** by activating contexts, never both | spec §17.1 |
| Site is Preact, examples React 19 | `website/package.json`, `examples/vite.config.ts` |

Research corrections: the "no public entry" gap is three export lines plus declarations, not a
bundling problem (finding 4). `crypto` is also imported by avsc; its own browser map covers it, so
the shim list stays `buffer`, `util` as `src/live/browser-bundle.test.ts` pins.

## 2. The session protocol (A3, G4): what it must contain

One protocol, three transports: `postMessage` to a worker, SSE down with POST up to `ista dev`,
and a direct in-process call (tests, a headless CLI, an MCP adapter). It is the contract of the
whole feature, so it carries meaning only: no panel names, no layout.

### 2.1 Rules

- **Nothing live crosses.** Resolvers, `Clock`, store and `HostExterns` stay in the core; the wire
  has ids. The core keeps every resolver (one collected unresolved panics the run **[research]**).
- **One value form: canonical JSON text** (`@istalang/ista/json`), on every transport. Structured
  clone could carry a `bigint` to a worker but a socket can't, and plain `JSON.parse` loses large
  `Int`s; two forms would be a converter we own on both sides. Times and `until` are decimal text.
- **The core owns the state; a client is a projection.** Events are numbered; a client subscribes
  from a number. A reloaded page, a second seat, a test and an agent all catch up the same way.
- **Capabilities, not shell names.** `hello` returns the protocol version, the toolchain version
  and a capability set; the page hides what a shell lacks instead of branching on "worker".
- **Every answer records who gave it**: the person, a preset, a scenario, or the real host
  (prior-art pitfall "silent mocks and silent reality").
- **Described once.** The messages are zod schemas (zod 4 is a dependency already); TypeScript
  types, validation of what a socket receives, and the JSON Schema that documents the API and
  lists an MCP server's tools are all derived from them.
- **It does not assume `main`.** A newcomer's program is `main` opening a runtime; a platform app
  is contexts a host activates (§17.1). Both are "starts" and "instances" on the wire.
- **It does not carry editor features.** Hover, completion and diagnostics as you type already
  have a protocol, LSP (§6.4).

### 2.2 Contents

| Group | Commands (client → core) | Events (core → client) |
| --- | --- | --- |
| Session | `hello`, `subscribe(from)`, `reset`, `export`, `import(scenario)` | `lost` (the runner died), `reset` |
| Program | `program.set(texts)` *(cap `editSources`)* | `program.checked(diagnostics)`, `program.built(hash, interface)`; the last good interface is kept |
| Runs | `start(key, arguments, name)`, `list`, `inspect(name)`, `retry`, `end` | `instance.changed(name, state, waitingAt, program)`, `log`, `panicked`, `finished` |
| Pending | `answer(id, value)`, `fail(id, value)`, `release(id)` *(cap `realHosts`)*, `policy(externKey, ask / real / preset)` | `pending.added(id, kind, instance, extern key, arguments, effect, location)`, `pending.removed(id, why)` |
| Time | `clock.mode(real / manual / jump-when-idle)`, `clock.advance(to)`, `clock.next` | `clock.changed(now, next wake)` |
| History | `snapshot.read(ref)`, `fork(ref, name)`, `step` *(cap `pauseAtCommit`)* | `committed(instance, n, ref, state)`; `trace(segment)` *(cap `statementTrace`)* |
| Seats | `seat.open(person)`, `seat.close` | `seat.changed` |
| Extensions | `<namespace>.<method>` declared in `hello` | `<namespace>.<event>` |

Capabilities seen so far: `editSources`, `realHosts`, `persistentStore`, `pauseAtCommit`,
`statementTrace`, `answerSyncExterns`, `fork`, `seats`, plus each extension namespace.

### 2.3 What the code lacks for it

- `pending.added` needs a source location and a stable id. `HostCall` has neither, and ista code
  reaches an extern through a delegated job, so one line of user code is a parked wait, a job and
  an extern call **[research §4]**. The join belongs in the runtime (a `HostCall.origin`, the
  waiting instance's frame), not in every client.
- `committed` needs a commit event (`HostReports` has none; `Host.ran` fires per activation, and a
  batch hides the commits between). `step` needs the pacing seam (B3).
- `snapshot.read` needs a decoder beside `snapshot/format.ts`, which is the format's one home;
  a decoder in the playground would mirror an internal format.
- `lost`: a browser worker has no heap limit, so the runner can die. The core must be able to
  rebuild a session from program texts plus the snapshots it reported; so `committed` carries a
  reference the client side can hand back, and the store is not the worker's private memory.
- Views (axis D) run as instances in a person's browser in hosted-app (`host/browser/browser.ts`),
  with their own `/messages` channel. A studio session therefore has several hosts: the server's
  and one per seat. Instance identity on the wire needs the place it runs in, or the protocol
  can't express D3 and E4.

## 3. A1–A5

### A1 Browser only

**Takes**

- Exports: `./compiler` (the front door below), `./language-service`
  (`src/editor/language-service/workspace.ts`), and whatever the session core becomes (§3.5).
  Each is a line in `package.json` and a line in `tsconfig.declarations.json`. The declaration
  list is a second hand-kept list of the exports; derive it from `exportSources()` while there.
- A front door, "a program from texts": `buildProgram` + `stdEnvironment` + a side runner +
  `stdBase` are assembled separately by `src/documentation/checking.ts`, the test kits and
  `src/cli/compile-entry.ts` **[research §7.1]**. One entry in `src/compiler/` or `src/stdlib/`
  that all of them call, exported as `./compiler`. Without it the playground is a fourth copy.
- `documentation`'s pure parts (`highlight`, `checkExamples`) split from its disk entry, if the
  docs Run button is to compose an example's hidden ground in the tab. Otherwise compose at site
  build and ship the result (A6).
- Two workers, not one. Checking runs constants in process with fuel only (no memory bound), and
  a run can loop or grow: the compile-and-language worker keeps the incremental checker; the run
  worker is the one that gets killed. The run worker takes a `WorldProgram` (`{tables, hash,
  code}`, which `deploy` accepts) from the compile worker, so it needs no emitter: about 280 KB
  gzip against 740 KB **[ran]**.
- Site wiring: a client island that makes the workers, `buffer` and `util` aliases and the
  `NODE_DEBUG` define in `website/astro.config.ts` (a third copy of `examples/vite.config.ts`'s
  `browserConfig`; see §6.5), a `/play/` page, and a hook in the Expressive Code plugin for Run.

**Gives.** N: nothing to install, a link to share, Run on every docs example. P: almost nothing
by itself: no host modules, no database, no project files, no packages (`src/project` is Node).

**Risks**

- First load: 740 KB gzip before the first diagnostic, 2.4 MB to parse; 0.5 s first check on a
  dev Mac **[research]**, unmeasured on a phone.
- Safari, Firefox and phones are unverified **[research]**.
- `new Function` needs `unsafe-eval` once the site has a CSP (§5.1).
- A program with packages can't load: `src/project` is Node. One-package programs only, unless
  `ProjectFiles` grows a browser implementation.
- Blocking tiers (B5, B8 by `Atomics.wait`) need cross-origin isolation, a per-document property:
  the docs pages would all need COOP and COEP for an inline Run to use them **[platform]**. So the
  blocking tier is `/play/` only, or not in A1 at all.

**Other axes.** Enables B1, B2, B6, B7 with no runtime change. Requires F2 for any data panel.
Conflicts with "pass to the real host" and with G1 tier 3 from third parties (§5.1). Fits C5 and
C7 equally.

**Size: M** for the shell (exports S, front door M, workers and site wiring M). The page's panels
are other axes.

### A2 Local dev server

**Takes**

- `src/cli/commands/dev.ts` and a line in `commands` (`cli.ts`); heavy imports inside the action,
  as every command does. `cli` gains `hosting` in `dependency-layers.mjs`.
- Reuse `compiledEntry` and `hostExternsOf` (`compile-entry.ts`, `hosts/program-hosts.ts`), and
  `directoryStore` so instances survive a restart.
- A watcher (`node:fs` recursive watch) feeding `loadProject` with the previous program, as
  `CliEnvironment.snapshot` already allows for `test`.
- An HTTP server on `node:http`: static assets, `GET /events` (SSE), `POST /call`. This is the
  shape hosted-app's `/messages` already has, and it needs no dependency. A WebSocket would add
  `ws` for nothing the protocol needs.
- The page's assets inside the npm package, built as a bundle beside `dist` like the standalone
  and VS Code bundles, its UI libraries as devDependencies bundled whole.
- **Two processes.** A host module's JavaScript can't be reloaded in place (the module cache), and
  a program's hosts hold state. The server and watcher stay up; the runner (the `Host`, the host
  modules) is a child that restarts when a host module changes, over the directory store. This
  is the same supervisor shape as `side-runs/`.
- Widen the one-way rule in `program-hosts.ts`: "`run` and `dev` load a package's JavaScript".
- Spec: a "Developing a program locally" paragraph in §17.3 beside "Running a program locally";
  `docs/reuse/runtime-and-persistence.md` for the new seams.

**Semantics to settle.** `Host` already runs "the program that began it" for each instance and
the newest for new starts (`hosting/host.ts`). So after a rebuild, running instances stay on the
old build, as in production. That teaches versioning honestly, and it confuses anyone who expects
hot reload. The page must show each instance's build, and offer "restart on the new build".

**Gives.** P: their project, packages, real host modules, a real database, their own editor with
the existing LSP. N: little beyond A1, at the cost of an install; but `ista dev` on the default
template is the natural next step after the website.

**Risks.** A local server with authority over the project (§5.2). Two processes and a watcher are
real machinery. Windows paths and watch behaviour are unverified.

**Other axes.** Enables "pass to the real host" (B1), F1 and F3 over the real driver, D3 with real
seats. B8 and B5 are cheaper here than in a browser: Node can block a worker thread with
`Atomics.wait` and no headers, and `side-runs/` already has the blocked-caller-plus-supervisor
mechanism to reuse. Needs C7's "last good interface" so a syntax error doesn't blank the page.

**Size: M–L.** The command and server are M; process supervision and rebuild semantics push it up.

### A3 One core, two shells

**Takes.** The protocol of §2 as schemas; a session core (compile results in, `Host` plus
asking externs, the manual clock, the commit log); three transports. The UI talks to a transport
and nothing else.

**Gives.** Both audiences get the same panels; N's playground is P's studio minus capabilities.
Tests drive the core in process with no browser. G4 falls out.

**Risks**

- Lowest common denominator: answered by capabilities, at the price of every panel handling
  "absent".
- An abstraction before its second user. Here both users are planned and the first (a worker)
  needs a serializable async boundary anyway, so nothing is built on speculation if the worker
  shell is built first and the protocol is cut at its `postMessage`.
- Protocol churn hurts plug-ins (prior art: Storybook, Nuxt). Keep the first version small and
  mark extension namespaces unstable.
- The research's cheaper variant, "local only serves files and the program still runs in the
  page", shares even more but can't use real host modules. It is A1 with a file source, not A2.

**Other axes.** It is what G3 and G4 stand on. B7 scenarios are a list of protocol commands, so
they replay on any shell. It forces axis B's features to be expressed as capabilities.

**Size: M** on top of A1; it makes A2 smaller than standalone.

### A4 Editor shell

**Takes.** With A2: a command in the extension that starts the workspace's `ista dev` (as
`server-command.ts` picks `ista lsp`) and shows its page in a webview frame, gated on workspace
trust like the server. The client imports nothing new if the frame just loads the local URL.
"Open at this line" from the page reuses `ista.openLocation` (`editor/lsp/client-protocol.ts`).
Bundling the UI into the extension instead would tie a published extension to one protocol
version while the workspace's toolchain is another; the workspace's own assets avoid that.

**Gives.** P: await list beside the code, jump both ways. N: nothing.

**Risks.** Remote and Codespaces need port forwarding (`asExternalUri`) **[platform]**. The web
editor can't run it (`vscode-languageclient/node`). Other editors get nothing, though the plain
browser page still works for them.

**Size: S** after A2. Not worth building before A2 is used.

### A5 Where the code lives

| Piece | (a) in `src/` | (b) outside, on exports |
| --- | --- | --- |
| Protocol schemas | a layer `playground/protocol`, importing nothing | a workspace package |
| Session core | a layer `playground/session` over `compiler/compile`, `compiler/program`, `definition`, `runtime`, `hosting`, `stdlib`, `foundation/*`; added to the `live-reaches-node` rule so it stays browser-safe | same code over `./compiler`, `./host`, `./runtime` |
| `ista dev` | `cli/commands/dev.ts`, importing `playground/session` | impossible inside `ista`; a separate executable |
| Worker shell | an entry bundled for the browser | the site's or the workspace's |
| UI | not in `src/` either way: it has no TSX, and the site and examples are the browser code's homes | a workspace |

Findings:

- **Checker access is not needed** if discovery reads the interface (C7) and forms come from its
  JSON Schemas. Everything the session core needs is in `compile.ts`, the language service and
  the host API. What looks like a need for internals (snapshot decoding, the wait-to-extern join,
  commit events) is a missing seam in `runtime/`, and belongs there whichever option is chosen.
- (b) keeps the toolchain honest: the playground is its first outside user, as the site is. Every
  export it needs is one a third party wants too (tracker Q241, Q239).
- (a) is forced for the session core by `ista dev` (finding 0.3).
- So the workable split is: **protocol and session core in `src/` as two layers, exported; UI in
  a workspace, on exports only.** The UI then obeys the site's rule ("reaches it as the package
  alone"), and one dependency-cruiser line holds it.

Allow-list entries this adds: `'playground/protocol': []`,
`'playground/session': [foundation/text, foundation/diagnostics, compiler/program,
compiler/compile, definition, runtime, hosting, stdlib, playground/protocol]`, `cli` gains
`hosting`, `playground/session`, `playground/protocol`.

**Size: S** as a decision; the front door (M) is its real cost.

## 4. G4, H1–H4

### G4 API under every action

**Takes.** Nothing beyond A3 done by the rules of §2.1, plus adapters: `ista dev` without a page
(the core in process, commands from stdin or flags), and an MCP server over stdio mapping each
command to a tool, its input schema derived from the same zod schema. Tests of the playground use
the in-process transport.

**Gives.** P: an agent can start a process, read what waits, answer it and read the result, which
is how most Ista code will be exercised by agents; CI can replay a scenario (B7). N: nothing seen,
but the shared-URL scenario is the same data.

**Risks.** A second public API beside the host API, to keep stable. An agent with `release` on
real hosts has the developer's authority; that is no more than its shell already has, but it must
not be reachable from a web page (§5.2). In the worker shell there is no agent access at all,
unless the same core runs headless in Node, which the in-process transport gives.

**Other axes.** Requires A3. Makes G3 (built-ins as plug-ins) checkable: a built-in panel that
needs something outside the protocol shows the protocol is incomplete.

**Size: S** after A3 (MCP adapter S, headless mode S).

### H1 Language playground (N)

A1 + B1 + B6, timeline optional. The docs Run button is the larger part of its value and has its
own constraints **[research §4.5]**: pages are plain Markdown, so the button is added where a code
block is rendered (`website/src/code-blocks/`), and an example often needs hidden ground, so the
build must emit the composed program per fence. Emitting it **prebuilt** (A6) lets Run load
280 KB instead of 740 KB and never show a compile error for code the build already checked.
Fences marked `fragment` or `error` get no button.

**Size: M** with A1.

### H2 Platform studio (P)

A2 + axes C–F. From this axis: appkit, uikit and `host/` of hosted-app can't be imported while
they are an example (lint), so H2 forces D5 and F4's placement decisions before any code. It also
needs the several-hosts point of §2.3.

**Size: L**, nearly all of it on other axes.

### H3 Init template

A folder in `templates/init/` and a `.txt` line **[code]**. But a template may depend only on
what is published, so an app template waits for the kit's placement (D5). Independent of that and
nearly free: the two existing starters gain a `dev` target, so `ista dev` on `main.ista` with its
one extern is a newcomer's first local session.

**Size: S** for the `dev` target; **S** for an app template once H2 and D5 exist.

### H4 Landing page

Three levels:

1. Keep the scripts. Free; behaviour stays unchecked against the programs.
2. **Recorded real runs** (A7): the site build runs each program in `website/programs/` under a
   scenario with a manual clock and writes the event log; the island replays the log. No runtime
   ships to the landing page, nothing can hang, and a program change that alters behaviour changes
   the recording or fails the build. It needs only the protocol's events and a scenario format.
3. Live runs in the page: 280 KB gzip more on the landing page, real controls ("answer it
   yourself"). Worth it for one centre piece (`SnapshotWalk`, `LeaveCase`), not for nine.

`SnapshotWalk` shows saved values by name, so levels 2 and 3 need the snapshot decoder (B2).
`LeaveCase` shows two people's screens, so it needs views (D) and seats.

**Size:** level 2 **M** after the protocol exists; level 3 **M** per piece after A1.

## 5. Security

### 5.1 Running a visitor's code in the site's origin

- **What the code can reach.** Ista has no ambient authority: compiled code reaches the page only
  through the natives and the externs the session binds. So the exposure is an emitter or native
  bug that lets text escape into JavaScript, and resource use.
- **A shared link runs someone else's program on the reader's visit.** With B7's URLs this is the
  shape of reflected XSS, held off only by the emitter's correctness. Today the origin holds
  nothing to steal (static site, no accounts); saved drafts in `localStorage` and any future
  account change that.
- **Layers, cheapest first:** (1) a worker: no DOM, killable, but still same-origin (storage,
  credentialed fetch). (2) The run worker behind a frame on another origin (a subdomain) or a
  sandboxed frame: the origin then holds nothing, and that frame alone carries `unsafe-eval` (and
  COOP/COEP if a blocking tier is wanted) while the rest of the site gets a strict CSP. A sandboxed
  frame without `allow-same-origin` may not be able to start a worker from a site URL
  **[platform, unverified]**; a subdomain is the sure form. (3) Never auto-run a shared link: show
  the code, run on a click.
- **Loops and memory.** `Budget.fuel` ends a runaway step deterministically. Memory isn't priced
  for large `Int`s and strings, and a browser worker has no heap limit, so a watchdog must
  terminate the run worker and the session must survive it (`lost`, §2.3). The same holds for
  constants run while checking, which is why checking is in a worker too.
- **What the page draws.** A drawing (D4) rendered from JSON by our renderer is safe only if the
  renderer never takes HTML and filters link schemes. G1 tier 3 (a library's JavaScript panel) on
  the hosted site is third-party script in our origin: first-party only there, or tier 4 (a frame).
- **A server that compiles for visitors** is the pitfall prior art names; A1 has none, and a
  short-link service (§8 Q5) must store text only.

### 5.2 A local server

- **Authority.** It can answer externs through real host modules, read sources and snapshots, and
  with F3 run arbitrary queries. Any page the developer has open can send requests to localhost.
- **Required:** bind `127.0.0.1` only (another address by an explicit flag); refuse a `Host` header
  that isn't the bound name and port (DNS rebinding); refuse a foreign `Origin`; a random token per
  run, printed in the URL `ista dev` shows, required on every request and on the event stream; no
  CORS headers; schema-validate every message (§2.1).
- **Serve the page from the local process.** A page on istalang.com reaching localhost is blocked
  or prompted in current browsers **[research, prior-art §9]**, and would make the public site an
  origin trusted by local servers.
- **Sources.** If the page can write files, writes stay inside the package root (the percent-encoded
  names of `directory-store.ts` show the care needed). If it can't, the risk is gone (§8 Q3).
- **Project JavaScript.** `ista dev` runs host modules, so it is `ista run`'s trust, not
  `ista check`'s. The extension must gate A4 on workspace trust as it gates the server.
- **Agents.** An MCP adapter over stdio inherits the shell's trust; over HTTP it needs the token.

## 6. Missing ideas

### 6.1 A6: Prebuilt run, compiler on first edit

The site build already compiles every docs example and landing program. Ship the built program
and load only the runtime to run it; load the compiler when the reader changes the text. One
third of the bytes for the common case, and Run can't fail to compile. **S** on top of A1.

### 6.2 A7: Recorded sessions as build artifacts

A scenario plus a manual clock gives a deterministic event log (snapshots keep seed and draws).
Record at site build; replay with no runtime. Serves H4, docs figures, and tests of the page's
panels (a panel is a function of an event log). **M**, mostly the scenario format B7 needs anyway.

### 6.3 A8: Headless shell

The session core in Node with no page: `ista dev --no-page`, the MCP adapter, vitest. It is the
third transport of §2 and the cheapest way to test everything else. **S**.

### 6.4 LSP as the page's editor protocol

The page's editor needs diagnostics, hover and completion. Two ways: a thin adapter calling the
language service in the worker (small, and a second protocol for features LSP already carries), or
the existing server in a worker (`vscode-languageserver` has a browser entry **[platform]**),
which needs `editor/lsp` to take its files and paths through `ProjectFiles` instead of Node
(`project-loader.ts`, `locations.ts`, `served-projects.ts`, `server.ts` import built-ins). The
second is one way for one problem and gives the page rename, quick fixes and formatting for free;
it is **M** and depends on a browser `ProjectFiles`, which also lifts A1's one-package limit.

### 6.5 The shims have a cause

`buffer` and `util` are wanted only by avsc, for Definition bytes. A playground that hands a
`WorldProgram` from one worker to another never encodes a Definition, yet still bundles avsc. Either
split the avro format off the path the run needs, or export one Vite/Rolldown config fragment from
the package so `examples/`, the site and the how-to stop restating the aliases. **S–M**.

### 6.6 "Ask the person" as a manifest fact, not a flag

No language change. A package may already hold several programs, each with its hosts:

```ista
programs:
  "main": Program{main: "/pkg/main", hosts: ["/pkg/externs.ts"]}
  "try":  Program{main: "/pkg/main", hosts: []}
```

`ista dev try` binds what the listed modules implement and asks the person for every other extern;
`ista dev main` asks for none unless told. Today an unimplemented extern refuses the start
(`missingNatives`); under `dev` it is a pending row. One rule ("an extern no host implements is
the person's") replaces a per-extern settings file, and the per-extern `policy` command of §2.2
remains for overriding at run time. Spec: one sentence in §17.3; code: the session core's binding.

## 7. Combinations

| Name | Made of | For |
| --- | --- | --- |
| Website first | A1 + A3's protocol at the worker + A6 + H1 | N soonest; no runtime change; P gets nothing yet |
| Studio first | A2 + A3 + A8 + G4 + H3's `dev` target | P soonest; N must install; the protocol is cut at a socket, a harder first cut |
| One core | A3 + A1 + A2 + A8, UI in a workspace, A4 later | both; the largest, and the only one where nothing is written twice |
| Honest landing | A7 + H4 level 2, then one level-3 piece | removes the unchecked scripts without loading a runtime on the landing page |

Order that wastes least under "One core": front door and exports → protocol and session core with
the in-process transport and tests → worker shell and `/play/` → docs Run with A6 → `ista dev` →
MCP → A4.

## 8. Questions for the human

1. **Which audience ships first?** (a) N, the website; (b) P, `ista dev`; (c) both from one core,
   later. It fixes where the protocol is first cut.
2. **Is `ista dev` part of the `ista` executable?** (a) yes: the session core lives in `src/` and
   the page's assets ship in `@istalang/ista`, larger package, no version skew; (b) a separate
   package with its own executable: toolchain stays small, two versions to keep in step.
3. **Does the local page edit source files?** (a) no, the developer's editor is the editor (one
   editor, no file-write risk, no editor component to ship); (b) yes, for a self-contained studio;
   (c) only a scratch buffer that is never saved.
4. **Where does a visitor's program run on the site?** (a) a worker in the site's origin;
   (b) a separate subdomain or sandboxed frame; (c) (a) now, (b) before shared links or accounts.
5. **Shared links:** (a) the program in the URL fragment, no server, long URLs; (b) a short-link
   service, which is the site's first server code; (c) none at first.
6. **Third-party JavaScript panels (G1 tier 3):** (a) local only; (b) also on the site, in a frame;
   (c) never, tiers 1–2 and 4 only.
7. **After a rebuild under `ista dev`, running instances:** (a) stay on their build, as production
   does, with a visible build mark; (b) restart on the new build; (c) the developer chooses per
   session.
8. **The page's editor features:** (a) LSP in a worker (unify, M); (b) a thin adapter over the
   language service (small, a second way).
9. **Landing page:** keep scripts, recorded runs, or live runs (§4, H4)?
10. **Is the protocol a public, versioned API from the start** (agents, plug-ins), or internal
    until the second shell exists?

## 9. Requirements on the page (for the UX designer)

Visible at all times:

- Which shell this is in plain words, and what follows: "runs in this tab, nothing is sent" or
  "runs on this computer with your project's host modules".
- Whether the session survives a reload, and a way to start it again from nothing.
- Which program and which build is loaded; when the source no longer compiles, that the page shows
  the last build that did, with the errors reachable.
- Connection state for the local shell: connected, reconnecting, the runner restarted, the runner
  died (and what was kept).

Doable:

- Run without waiting for anything not needed: a prebuilt example runs at once; the compiler loads
  on the first edit, and that load is shown.
- Stop a run that doesn't end. A run the page ended (fuel, memory, the watchdog) says so and why.
- For each waiting call: answer it, fail it, and, only where the shell has host modules, let the
  real host answer. Where that is absent it is absent, not disabled without reason.
- See for every answer in the history who gave it: you, a preset, a scenario, the real host.
- For each instance under the local shell: which build it runs, and restart it on the newest.
- Share: copy a link or export a scenario; opening a shared link shows the code and runs only on a
  click.
- From any place that names source (a wait, a log line, a panic): go to that line, in the page's
  editor or the developer's.
- Copy the command or API call that does what a button just did (G4), at least under the local shell.

Never:

- A control that reaches a real system (a real host module, a real database) looking like one that
  answers from a mock.
- A capability the shell lacks shown as broken.

## 10. Not verified

- The worker shell end to end from `dist` in a browser; only the bundle was made here **[ran]**.
- Starting a worker from a sandboxed frame, and cross-origin isolation scoped to one path.
- `vscode-languageserver`'s browser entry at the installed version (10.1.2).
- Recursive `fs.watch` and host-module reload on Windows and Linux.
- Mobile and Safari performance; memory of the compile worker on a large program.
- Whether SSE with POST is enough once statement traces are streamed (volume), or a binary
  channel is needed.
