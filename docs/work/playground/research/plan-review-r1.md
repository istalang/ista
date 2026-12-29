---
description: the plan reviewer's first verdict on the playground plan, verbatim — read before revising plan.md or design.md
status: active
last_updated: 2026-12-29
tags: [playground, review]
---

[inform #218501] lugi -> komu: REVIEW: plan (playground)
VERDICT: changes required

A second witness, not an instruction: validate each point against the code and decide yourself.
No debt filed: every finding is a plan/design revision, nothing is built yet.

QUALITY — must fix

1. No double standards / contain complexity — the session↔runner seam is missing from P1's contract.
   Web: compiler + language service in one worker, the run in a second, killable one (P2c).
   Local: the run inside the `ista dev` process (design §3).
   - The web therefore needs a second internal protocol (externs, held calls, clock, commits, and the
     plug-in host half's publish/commands/hold, which "runs where the program runs"). P1 defines only
     page↔session with an in-process transport, so P2c will invent it alone.
   - Stop gets two mechanisms: kill the worker (web) and P4's "stop signal on a start" (cooperative; it
     cannot interrupt a synchronous loop). Locally a never-ending loop freezes `ista dev` and its socket.
   Direction: one runner boundary defined in P1; locally the runner in a worker thread (precedent:
   cli/commands/side-runs/worker-runner.ts), a Worker in the web; stop = kill in both, and P4's stop
   signal probably disappears. P0 should prove this arrangement, not only "session over a worker and a socket".
   cost if unfixed: two run topologies, two stop paths, a private protocol found at merge.

2. Unspecified shared contracts between P2a/P2b/P2c/P4. "Against P1's protocol" covers the wire only.
   Unowned surfaces, each depended on by two partitions:
   - frame↔shell: the frame's props, the editor slot, and who writes the page-side transport adapters
     (worker, socket): P2a, or P2b/P2c?
   - how the built page gets into the npm package: the workspace builds on the package's exports (dist),
     and `ista dev` (in dist) serves that build: a build cycle with no owner or step.
   - panel loading: how a panel resolves `react` and the kit (one React instance) when rolldown-bundled
     locally and imported directly in the web; the import specifier and published package name for the
     kit, the `base`/`session` types and the testing entry ("kit" names both a part of src/playground and
     the UI workspace).
   - `createPlayground({ hosts })`: the host half runs in the run worker and functions don't cross, so
     what is `hosts`: module URLs? P2c and P3 both depend on it.
   - "local socket": WebSocket (a new dependency) or SSE + POST on the HTTP server that serves the page
     anyway (research eval-delivery §2)?
   - stepping and variables UI: no phase owns it. P4's done-when has no page, P2a lists neither, design §2
     puts both in the base. Either P1 freezes the step/pause/variables messages so P2a builds on stubs,
     or a phase follows P4.
   Also absent: "consumers stub, never wait"; the path for a mid-flight protocol change; one owner (P1)
   for dependency-layers.mjs, package exports, tsconfig.declarations.json and the workspace's import rules.
   cost if unfixed: each partition invents its side; they disagree at merge.

3. Clarify before implementing — design §9 items 2 and 3 ("to settle while planning") are still open and
   land inside P4.
   - Statement stepping: recorded trace (B4, M) or live pause (B5, L: blocked worker, COOP/COEP the site
     doesn't send; an interpreter was rejected as a second backend). P4's done-when fits both.
   - Variables: from the last commit only, or live too. A newcomer's `main` is live code and never commits
     (options.md B), so commit stepping and variable reads show nothing for the web shell's main audience.
   P0 probes only "a pause at a commit, one variable by name". Settle both in the plan (or make them P0
   exit criteria), and give statement stepping its own phase: "last in the phase" already admits it separates.

4. No double standards — Monaco features "by provider hooks or the language server in a worker, whichever
   is simpler". Provider hooks are a second adapter for every feature beside src/editor/lsp/providers
   (hover, completion, definition, rename, tokens, quick fixes, formatting), growing with each feature.
   Research §6.4 already names the one way: the server in a worker, which needs editor/lsp to take files
   through `ProjectFiles` instead of Node built-ins (server.ts, locations.ts, served-projects.ts,
   project-loader.ts) and `vscode-languageserver/browser`. Decide by "one adapter", not by prototype
   convenience; that refactor is structural and wants its own step. If P0 finds it infeasible, record why.

5. Change behavior or restructure, never both / unquestioned serialization — P1 is cut by narrative
   ("what the others need"), not by code surface, and is the one bottleneck for four partitions. It holds a
   structural refactor (the front door, three assemblers moved onto it), exports, protocol + core, the
   `playground` export + spec, held calls, the clock, call-site recording (runtime) and function annotations
   (lowering), plus the testing kit.
   - Split: structural first (front door, exports, lsp off Node), then protocol and core.
   - Independent and parallel: call sites on host calls; function annotations; the `Json` constant export fix,
     now in P3. That fix is a compiler bug with no dependency: front-load it, since if it isn't "six lines"
     P3 learns last.
   - Question: function annotations have no consumer in this task (the database plug-in reads a constant,
     call forms read starts). Defer to the first plug-in that needs them?

6. Fork point / process sizing — P0 re-proves what research already ran ([ran]: compile, language service
   and run in a browser, a held clock, async externs by hand, commit observation, locals in a snapshot,
   a statement trace). Scope it to what is unproven: the `playground` export and `connect`, the socket,
   rolldown + Tailwind panel bundling, Monaco + server in a worker, WebAssembly SQLite's dialect (strict,
   returning, json_object), a pause at a commit (pacing), and the runner boundary of finding 1. These
   spikes are independent: run them in parallel, not as one serial slice.

CORRECTNESS

1. P1 "an external call no module implements is held": a synchronous one cannot be held (it must answer
   within the call). Say what happens: refused as today, or a rule set beforehand. Spec §17.3 depends on it.
2. Reuse the plan should name, so nobody rebuilds it: the session clock as a `Clock` beside `ManualClock`
   (runtime/clock.ts); the pause on `Driving` (runtime/host/world-driving.ts), no second loop; a fresh
   host module per rebuild is `loadHostModule(path, instance)` already; the function name `waitingAt`
   drops is computed in entries/standing.ts; a snapshot decoder belongs beside snapshot/format.ts.
3. Tests: P2c's "browser test" has no infrastructure in the repo (no Playwright or browser runner), and
   P2b's starts a server. Name the tool and the tier (slow or nightly), or the done-when isn't checkable in verify.
4. `<Form schema>` from JSON Schema is a solved problem (rjsf and others); the plan hand-rolls it without
   saying a library was weighed. Large `Int`s as canonical JSON text may rule them out: say so.
5. `ista dev` puts rolldown (native) and possibly Tailwind into every `ista` install. P0 should report the
   cost, and whether Tailwind runs at dev time or panels are limited to the kit's classes.

ARCHITECTURE DOC
Needs updates the plan doesn't schedule: the `playground` layer(s) and the runner boundary, the UI
workspace and its import rule, the `compiler` and `language-service` exports (architecture.md already
anticipates them), dependency-layers.mjs, docs/reuse. Put them in P1's and P2a's done-when.

ROOT CAUSES
- design.md specifies the page↔session and plug-in contracts but not the process topology: which thread
  owns the session, the run and a plug-in's host half. The two modes differ exactly there, so the plan
  parallelizes on a wire protocol while the real seams (runner boundary, frame↔shell, packaging) have no owner.
- The prototype is used as a decision-maker for choices that are principle, not experiment (one editor
  adapter, one stop mechanism, trace or live stepping). "Whichever is simpler" and "to settle while
  planning" are decisions passed downstream.
- P1 is a prerequisites bucket: a boundary on the story, not on code surface.


