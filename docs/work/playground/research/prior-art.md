---
description: Prior art for a pluggable Ista playground - language playgrounds, durable-execution dev tools, component workbenches, data studios, impersonation tools and pluggable dev shells, with design axes, fitting patterns and pitfalls.
status: active
last_updated: 2026-12-29
tags: [playground, research, prior-art, devtools, durable-execution, plugins]
---

# Prior art for the Ista playground

## Evidence and confidence

- **No cited page was opened.** WebFetch refused every domain it was tried on ("unable to verify if domain is safe"), so everything here comes from WebSearch extracts of the cited pages. Before a decision hangs on an exact signature or limit, open the page.
- Unmarked statements were in a search extract of the cited URL.
- **[K]** is my background knowledge, not confirmed in this research.
- **[?]** is unconfirmed, conflicting or single-source.
- **Inference** marks my own conclusions.
- User praise and complaints were hard to find by search. Where none was found, the entry says so.

## 1. Language playgrounds

| Tool | Shows | Execution control | Discovery | Extension | Runs |
|---|---|---|---|---|---|
| Rust Playground | output, ASM, LLVM IR, MIR, Wasm | run; Miri, Clippy, rustfmt as "tools" | `main` or tests [K] | none found | server container |
| Go Playground | stdout with timed playback | run | `main`; tests [K] | none found | server sandbox |
| TypeScript Playground | JS, `.d.ts`, errors, logs [K] | run | n/a | npm plugins adding sidebar tabs | browser |
| Svelte playground | result, JS, CSS, AST | live rerun [K] | `App.svelte` [K] | none found | browser |
| Gleam tour | output beside the lesson | reruns as you type | `main` [K] | none found | browser |
| Ellie (Elm) | app plus Elm debugger | time travel over messages | `main` [K] | none found | hosted |
| Unison | value beside each `>` line | rerun on save | `>` and `test>` prefixes | none found | local UCM |
| Motoko Playground | form per public function | call each method | public actor interface | none found | hosted, 20 min |
| Val Town | files, runs, logs, SQLite | run, HTTP, cron, email | trigger attached explicitly | none found | hosted |
| marimo | reactive notebook | reactive, or lazy | AST parse of refs and defs | anywidget | local or Wasm |
| Observable | reactive cells | dependency order | cell references | imports [K] | browser |
| Livebook | notebook, process diagrams | per cell, staleness | explicit registration | Kino, smart cells | local or hosted |

### Rust Playground
- Crates are a fixed set: the 100 most downloaded, the Rust Cookbook's, and their dependencies. No network at build or run time; memory and time are capped. Sharing goes through a GitHub Gist. https://play.rust-lang.org/help , https://github.com/rust-lang/rust-playground
- Demand for more crates produced a third-party alternative with 10,000. https://users.rust-lang.org/t/rust-playground-with-the-top-10k-crates/75746

### Go Playground
- **Fake time.** When every goroutine is blocked, a patched scheduler jumps the clock to the next timer. Writes carry a timestamp header, and the front end replays the output with its original delays. https://go.dev/blog/playground
- The clock starts at a fixed 2009-11-10 23:00 UTC, so output is deterministic and cacheable (same source).
- Limits in source: 10 s build, 5 s run, 100 MB binary. https://github.com/golang/playground/blob/master/sandbox.go
- Trial before install was a stated launch goal; stdout was the only output channel. https://go.dev/blog/playground-intro
- One HN commenter rates it useful but more limited than Rust's. https://news.ycombinator.com/item?id=34424854

### TypeScript Playground (plugins)
- A plugin is an npm package whose default export is a factory `(utils) => PlaygroundPlugin`, with `id`, `displayName`, `shouldBeSelected()`, `didMount(sandbox, container)`, `modelChanged(sandbox, model, container)` and `modelChangedDebounce`. https://github.com/microsoft/TypeScript-Website/blob/v2/packages/playground/src/index.ts
- Users type a package name and it loads from unpkg at `@latest/dist/index`. Custom plugins are remembered in localStorage (same source).
- Dev loop: scaffold, `yarn start`, tick "Connect to localhost:5000/index.js", refresh. https://github.com/orta/playground-plugin-codeblock-examples/blob/main/CONTRIBUTING.md
- React and Svelte templates exist, so the DOM `container` is the framework-neutral seam. https://github.com/just214/typescript-playground-plugin-react
- Inference: plugins run in the page's own origin with full access. That is simple, but unpinned and unsandboxed.

### Svelte playground
- Rollup in a web worker bundles before the preview runs; output tabs are result (iframe), JS, CSS and AST. https://currankelleher.com/blog/in-browser-transpilation/ (dated), https://deepwiki.com/sveltejs/svelte.dev/7-application-structure
- The tutorial's Svelte half dropped WebContainers for a Rollup worker for speed and reliability, naming iOS as a trouble spot. https://github.com/sveltejs/svelte.dev/pull/207/files
- An experimental WebContainer replacement cites iOS failure and the COOP/COEP headers WebContainers force. https://github.com/sveltejs/svelte.dev/pull/2261
- Infinite loops are cut by compiler-inserted guards (`loopGuardTimeout`). They have regressed more than once, including December 2026. https://github.com/sveltejs/svelte.dev/pull/2483 , https://github.com/sveltejs/svelte/issues/4034

### Gleam tour
- The Rust compiler as Wasm, with its file layer swapped for an in-memory one; code recompiles to JS as you type; workers keep the page responsive. No server and no install. https://gleam.run/news/gleams-new-interactive-language-tour/ , https://gleam.run/news/gleam-v0.20-released/
- One HN commenter considers an afternoon with the tour enough for easy Advent of Code puzzles, given prior experience. https://news.ycombinator.com/item?id=45231852

### Elm / Ellie
- Ellie includes Elm's debugger, which steps through message history. A release fixed the debugger being hidden in Chrome and Safari; another fixed a break caused by a package-site change. https://github.com/ellie-app/ellie/releases
- HN users called the 0.18 time-travel debugger wonderful and disagreed on whether 0.19 broke it. https://news.ycombinator.com/item?id=19601513
- Current uptime and maintenance state: not found.

### Unison
- `>` prints an expression's value on save; `test>` declares a test. Results are cached by code hash, so unchanged code is not rerun. A watch needs handlers for every ability it uses, and IO needs `run`. https://www.unison-lang.org/docs/tour/_scratch-files/ , https://www.unison-lang.org/docs/usage-topics/testing/
- **The same program runs under a different handler**: `Cloud.main.local` for one-shot runs, `Cloud.main.local.serve` for interactive HTTP; going to production changes only the handler. https://www.unison.cloud/docs/local-development/
- Pitfall: a cached test result hid a failure that appeared uncached. https://github.com/unisonweb/unison/issues/4685

### Motoko Playground
- Deploys to a borrowed canister that expires after 20 minutes. https://github.com/dfinity/motoko-playground
- **Candid UI**: a form generated from the actor's public functions, with typed inputs and Query/Call buttons. https://tutorials.icdevs.org/tutorials/motoko_playground/
- The same pool is reachable from the CLI: `dfx deploy --playground`. https://forum.dfinity.org/t/dev-blog-introducing-dfx-deploy-playground/23529
- Complaint: cycle transfers are silently stripped, so official-looking examples fail. https://forum.dfinity.org/t/motoko-playground-issue-with-classes-example-and-cycles/7877

### Val Town
- A val is a multi-file project with HTTP, cron and email triggers, each with its own handler input type. Triggers are attached in the editor, not (as far as found) inferred from exports. https://docs.val.town/vals , https://docs.val.town/vals/cron
- `vt watch` pushes local saves to the hosted service; no local execution was mentioned. https://github.com/val-town/vt
- **It is shutting down**: the pricing page gives 10 January 2027. https://www.val.town/pricing , https://news.ycombinator.com/item?id=50443427
- Criticism in the shutdown thread: having to adopt Val-specific ways of building was a business obstacle.

### Observable and marimo
- Observable evaluates by dependency, not position. Its own account called this "awesome, intimidating, and confusing" and answered with a dependency minimap. https://x.com/observablehq/status/1242848308021719040
- marimo parses cells for refs and defs before running, so the graph costs nothing at run time. Deleting a cell clears its names. Lazy mode only marks downstream cells stale. https://molab.marimo.io/blog/lessons-learned
- User-facing rules: one defining cell per name, no cycles. https://pythondatabench.com/article/marimo-vs-jupyter-reactive-python-notebooks
- marimo in Wasm: no PDB; about 2 GB memory; share links embed the code. https://docs.marimo.io/guides/wasm/ , https://github.com/marimo-team/marimo/blob/main/docs/guides/wasm.md?plain=true
- **anywidget (AFM)**: one ES module exporting `initialize({model, signal})` and `render({model, el, signal, host})`, with `model.get/set/save_changes/on`. The same module runs in Jupyter, VS Code, Colab, marimo and static pages through a shim of about 150 lines. Host-specific extras such as `invoke` are not portable. https://anywidget.dev/en/afm/ , https://marimobook.org/widgets/

### Livebook
- **Smart cell**: a UI that generates source (`to_source/1`, `to_attrs/1`), registered with `Kino.SmartCell.register`; packages do it at application start. https://kino.hexdocs.pm/Kino.SmartCell.html
- Users can convert a smart cell to plain code, leaving the tool [K].
- **Kino.Process** draws supervision trees and message sequence diagrams (`render_seq_trace` wraps a function and returns its result). A cell that returns a supervisor's pid shows its tree automatically. https://hexdocs.pm/kino/Kino.Process.html
- Staleness became dependency-aware in 0.8; before that, one evaluation invalidated everything below it. https://news.livebook.dev/date/2023/1
- Notebooks deploy as apps that hide the code. https://news.livebook.dev/date/2023/4
- Confusion: `Kino.Input.read` in an event listener returns stale text. https://elixirforum.com/t/60606

## 2. Workflow and durable-execution tools

| Tool | Manual resolution | Time control | Rerun or fork | Discovery |
|---|---|---|---|---|
| Temporal | signal, update, `activity complete` | tests; experimental in the dev server | reset, replay debugger | worker registration |
| Inngest | send event, invoke | mocked in tests | rerun from step, edited input | port and path scan |
| Restate | playground call, edit state | not found | restart from journal entry | endpoint registration |
| DBOS | not found | not found | fork from step, rewind | code registration [K] |
| Trigger.dev | complete or time out token | **skip wait** | replay with edited payload | task files [K] |
| Durable Functions Monitor | raise event, set status | not found | rewind, restart | storage and project |
| Step Functions | mock per state | not found | redrive, TestState | ASL definition |
| Camunda Play | complete or throw per task | **none for timers** | rewind, scenarios | BPMN model |
| Cloudflare Workflows | `mockEvent`, `mockStepResult` | `disableSleeps` | restart | Wrangler config |
| Vercel Workflow | `resumeHook(token)` | `wakeUp()` on a sleep | not found | directives [K] |

### Temporal
- **Web UI**: history as Timeline, All, Compact or JSON; Compact groups the events of one activity, signal or timer. Tabs for pending activities, workers, relationships, queries, call stack and metadata. History can be downloaded, and imported into a local UI. https://docs.temporal.io/web-ui
- Pending events are dashed animated lines; child timelines open inline. https://temporal.io/blog/the-dark-magic-of-workflow-exploration
- The call stack is a query to a live worker, so it is unavailable without one (web-ui docs).
- A `summary` on an activity or timer labels it in both views. https://temporal.io/blog/label-your-agent-steps
- **Actions**: cancel, signal, update, reset, terminate, and "Start Workflow Like This One". Each input is one JSON value (web-ui docs). Each action has a server-side disable flag. https://docs.temporal.io/references/web-ui-configuration
- **Activity operations**: complete, pause, unpause, reset, update-options. They do not appear in event history. https://docs.temporal.io/activity-operations , https://docs.temporal.io/cli/activity
- **Time-skipping test server**: awaiting a result turns skipping on; a running activity holds the clock at normal speed; `env.sleep()` skips manually; one clock is shared by the whole environment. https://docs.temporal.io/develop/typescript/best-practices/testing-suite , https://typescript.temporal.io/api/classes/testing.TestWorkflowEnvironment
- **Time skipping in the dev server** is in experimental CLI pre-releases (`start-dev --enable-time-skipping`), controlled *per execution*. https://github.com/temporalio/cli/releases/tag/v1.10.4 A known bug: a child can outrun its parent's virtual clock. https://github.com/temporalio/temporal/issues/13339
- **Replay debugger** (VS Code, TypeScript): takes a workflow id or history file; breakpoints on code or on *history events*. https://github.com/temporalio/vscode-debugger-extension Activity breakpoints never fire and sleeps are instant, because both come from history, which confused a user. https://community.temporal.io/t/vscode-debugger-extension-wrt-activities-and-simulating-sleep-method/10083
- Sentiment: onboarding "insanely difficult and complex". https://news.ycombinator.com/item?id=40287341 A vendor-looking survey quotes an "ugly, unintuitive UI" [? secondhand]. https://superdurable.io/blog/durable-execution-is-still-early/ Another user praises the UI for inspection. https://news.ycombinator.com/item?id=48327121

### Inngest Dev Server
- `npx inngest-cli dev` on port 8288. It scans common ports and paths such as `/api/inngest`; `-u` names an app, `--no-discovery` and `--no-poll` quiet it. https://www.inngest.com/docs/local-development
- Pitfall: probing fills app logs with requests to nonexistent routes, often enough to have an FAQ entry. https://www.inngest.com/docs/faq
- Invoke a function with a JSON payload; rerun from a chosen step, with edited input for step types that support it. https://www.inngest.com/docs/platform/monitor/traces
- **The same operations are exposed over MCP and CLI**, not only the UI. https://www.inngest.com/docs/ai-dev-tools/mcp
- State is in memory by default; restart loses runs [? third party]. https://fixdevs.com/blog/inngest-not-working/
- Sleeps: tests must mock them; an unmocked one can hang. https://www.inngest.com/docs/reference/typescript/v4/testing No dev-server skip was found.

### Restate UI
- Served by the server itself on 9070. Register a deployment by URL and handlers are discovered from the endpoint. https://docs.restate.dev/quickstart
- A playground per service sends test requests; invocations show a journal timeline; K/V state is viewable and editable; everything is also queryable by SQL. https://docs.restate.dev/services/introspection
- 1.5 added a live timeline with retries and nested calls, "restart as new", and pausing after exhausted retries. https://restate.dev/blog/announcing-restate-1-5
- 1.6 added manual pause and restart from a chosen journal entry (completed invocations only). https://restate.dev/blog/announcing-restate-1-6

### DBOS
- Step view as a trace timeline including child workflows. **Fork** from a highlighted step makes a new workflow keeping earlier results; **rewind** keeps the id and discards later steps. https://docs.dbos.dev/conductor/workflow-management , https://docs.dbos.dev/typescript/tutorials/workflow-management
- The time-travel VS Code debugger ran current code against a past database snapshot, including edited code. https://www.dbos.dev/blog/database-time-travel **It is retired**; the repository has been archived since 6 January 2026. https://github.com/dbos-inc/ttdbg-extension

### Trigger.dev
- The dashboard **skips time-based waits**, and completes or times out a waitpoint token. https://trigger.dev/launchweek/2/trigger-v4-ga , https://trigger.dev/changelog/wait-for-http-callback
- UI completion equals the SDK call or a POST to the token's URL: one operation, three doors (same changelog).
- The skip action went missing in some versions and was restored in 4.8.4. https://trigger.dev/changelog/v4-8-4
- Replay opens a dialog with editable payload, metadata, options and environment; code can check `isReplay`. https://trigger.dev/docs/replaying

### Azure Durable Functions Monitor
- One history as four views: list, sequence diagram, Gantt chart, functions graph (needs the matching project open). https://marketplace.visualstudio.com/items?itemName=DurableFunctionsMonitor.durablefunctionsmonitor
- Actions: suspend, resume, restart, rewind, terminate, raise event, set custom status, purge (same source).
- **Custom tabs by convention**: a Liquid template named `[Tab].[orchestration].liquid` adds a tab for that type only; `[Tab].liquid` adds it for all. Needs a restart [? 5-year-old README]. https://github.com/scale-tone/DurableFunctionsMonitor

### AWS Step Functions
- Workflow Studio has Design, Code and Config modes; broken code locks you into Code. https://docs.aws.amazon.com/step-functions/latest/dg/workflow-studio-create.html
- Execution details keep graph and table selections in sync, with an event view below. https://docs.aws.amazon.com/step-functions/latest/dg/concepts-view-execution-details.html
- **Step Functions Local is unsupported**; AWS points to the TestState API, which tests one state with mocks validated against the real API shape. https://docs.aws.amazon.com/step-functions/latest/dg/sfn-local-test-sm-exec.html , https://aws.amazon.com/blogs/compute/testing-step-functions-workflows-a-guide-to-the-enhanced-teststate-api/
- Pitfall in Local: a missing mock means a *real call* (sfn-local docs).

### Camunda Play, Zeebe Play, Tasklist
- **Play** (now "Test mode" in the next docs) runs on a real cluster. Per element the user completes a task, supplies variables directly instead of the form, or throws an error. Example data saved on an element prefills it and is stored with the model. https://docs.camunda.io/docs/components/modeler/web-modeler/play-your-process/
- **Limits (next docs)**: timers cannot be triggered, so you wait or move the token past; rewind replays into a new instance, so changed connector results can break it; rewind does not support call activities or timer events. https://docs.camunda.io/docs/next/components/modeler/web-modeler/play-your-process/
- Sessions save as scenarios with flow-node coverage; CI is directed to test libraries (same source).
- **Zeebe Play** (community) ran the real engine, unlike token simulation; now unmaintained. https://github.com/camunda-community-hub/zeebe-play Its time-travel feature: not confirmed.
- **Tasklist**: current Camunda treats candidate users and groups as data; visibility comes from `USER_TASK` authorizations (READ, UPDATE, CLAIM, COMPLETE) scoped by `assignee`, `candidateUsers` or `candidateGroups`. https://docs.camunda.io/docs/components/tasklist/user-task-authorization/
- Forum users expected candidate groups alone to restrict access. https://forum.camunda.io/t/how-only-candidate-users-can-claim-and-complete-the-task/48288

### XState / Stately
- The inspector derives state and sequence diagrams from three event kinds: actor, event, snapshot. **Non-XState code can emit them too.** https://github.com/statelyai/inspect , https://stately.ai/docs/inspector
- That package is now legacy; the SDK replacement relays through a Stately-hosted WebSocket by default. https://stately.ai/docs/xstate/v6/migrate-inspector
- `state.can(event)` answers whether an event would be accepted, guards included. https://stately.ai/docs/states
- Editor simulation exists, but its behaviour was not documented in results.

### Motia Workbench
- Steps were discovered from `*.step.ts` / `*_step.py` files exporting a config. Plugins were functions in `motia.config.ts` returning extra `steps` globs and `workbench` tabs, and could register API routes. Logs, states, endpoints, tracing and queues were themselves plugins. https://www.motia.dev/docs/development-guide/plugins , https://github.com/honeyvig/motia
- **Motia is deprecated in favour of iii**; the newer console was itself later removed in open or merged PRs [?]. https://x.com/motiadev , https://github.com/iii-hq/iii/pull/2282

### Encore
- `encore run` serves the dashboard on 9400: service catalog, API explorer with typed forms, traces, Flow diagram, database explorer. https://encore.dev/features/local-development , https://encore.dev/blog/langfuse-tutorial
- The model is parsed from source without running it. Resources built in functions, loops or conditionals are missed. https://encore.dev/docs/understanding-encore

### Cloudflare Workflows and Vercel Workflow
- Cloudflare's test API is the most complete control vocabulary found: `disableSleeps`, `mockStepResult`, `mockEvent`, `forceEventTimeout`, and reportedly `mockStepError`, `forceStepTimeout`, `disableRetryDelays` [? third party]. Each can target one named step. https://developers.cloudflare.com/workers/testing/vitest-integration/test-apis/
- `wrangler dev` serves a Local Explorer with an **OpenAPI description of itself** for agents. https://developers.cloudflare.com/workers/development-testing/local-explorer , https://github.com/cloudflare/workers-sdk/blob/main/packages/miniflare/CHANGELOG.md
- Vercel: `npx workflow web` opens a local UI; `wakeUp({correlationIds})` ends a sleep early; `resumeHook(token, data)` resumes. UI buttons for these are unconfirmed. https://github.com/vercel-labs/workflow-workshop , https://github.com/openai/plugins/blob/main/plugins/vercel/skills/workflow/SKILL.md

## 3. Component and UI workbenches

| Tool | Unit | Discovery | Controls from |
|---|---|---|---|
| Storybook | CSF named export | file glob, static index | component types |
| Ladle | same, subset | static parse | args [K] |
| Histoire | `.story.vue`, `.story.svelte` | file suffix | props, or hand-written |
| Flutter previews | annotated function or constructor | `@Preview` | none found |
| Widgetbook | annotated use case | `@UseCase` + codegen | knobs; v4 derives from constructor |
| SwiftUI | `#Preview` block | macro | none; `@Previewable` state |
| Compose | annotated function | `@Preview` | parameter provider |
| Phoenix Storybook | `.story.exs` module | file suffix | story attributes |
| ElmBook | chapter value | explicit list | shared state |

- **Storybook discovery**: an indexer reads story files without running them, so `title` cannot be computed; without one, the path is the title. https://storybook.js.org/docs/writing-stories/csf/api Custom indexers teach it other formats. https://storybook.js.org/docs/api/main-config/main-config-indexers Dynamic stories are the known weak spot. https://github.com/storybookjs/storybook/discussions/23176
- **Storybook controls** derive from the component's types, with explicit entries winning. https://storybook.js.org/docs/api/arg-types
- **Play functions** script an interaction, listed step by step in a panel and usable as tests. https://storybook.js.org/docs/writing-tests/interaction-testing
- **Storybook addons**: `addons.register(ID, …)` then `addons.add(ID, {type: PANEL | TOOL, match, render})`; the manager UI and the preview iframe talk over an event channel (`useChannel`); presets contribute both halves. https://storybook.js.org/docs/addons/writing-addons , https://storybook.js.org/docs/addons/writing-presets The TAB type is removed in v11. https://storybook.js.org/docs/addons/addon-migration-guide
- **Ladle** was built because Uber had over 100 Storybooks with heavy output and addon-version upkeep (vendor benchmark 2022: 3 s against 25 s cached start). https://ladle.dev/blog/introducing-ladle/ It has only built-in addons, by choice. https://ladle.dev/docs/addons/ A TypeScript cast on the export once broke its parser. https://github.com/tajo/ladle/issues/56
- A late-2025 comparison calls Storybook slow and complicated and still picks it, for docs and addons. https://dev.to/saswatapal/storybook-10-why-i-chose-it-over-ladle-and-histoire-for-component-documentation-2omn
- **Histoire** plugins hook the build, but a fork's issue says they cannot render UI, blocking four features [? fork]. https://github.com/poveste-dev/poveste/issues/376
- **Flutter**: `@Preview` on public functions, static methods and argument-free constructors; `MultiPreview` packs variants into one annotation. Web-based, so no native plugins or `dart:io`. https://api.flutter.dev/flutter/widget_previews/Preview-class.html , https://github.com/flutter/skills/blob/main/skills/flutter-add-widget-preview/SKILL.md
- **Widgetbook** v3 needs a `build_runner` step; the v4 beta derives args from the constructor. https://docs.widgetbook.io/quick-start , https://www.widgetbook.io/blog/widgetbook-v4-beta-is-here
- **SwiftUI**: `PreviewModifier` shares sample data. https://icommunity.com.tr/en/blog/swiftui-preview-not-showing Crashes are a persistent complaint, with missing environment objects a cause. https://developer.apple.com/forums/thread/756681 , https://www.emergetools.com/blog/posts/unit-test-xcode-previews
- **Compose**: `PreviewParameterProvider` renders one preview per sample value; annotations can bundle others; no network or files; injected ViewModels fail, so screens are split into stateful and stateless parts. https://developer.android.com/develop/ui/compose/tooling/previews
- **Phoenix Storybook** had a remote code execution hole: playground values reached server-compiled templates. https://www.sentinelone.com/vulnerability-database/cve-2026-8467/ Whether declared `attr`s feed the playground automatically: not confirmed.
- **ElmBook**: chapters share one typed state, and `logAction` stands in for real handlers. https://elm-book-in-elm-book.netlify.app/guides/stateful-chapters

## 4. Data studios and admin

- **Prisma Studio**: local on port 5555, and embeddable as an open-source React surface; the host supplies a query endpoint. https://www.prisma.io/docs/guides/integrations/embed-studio , https://github.com/prisma/studio
- **Drizzle Studio**: a local process on 4983 with the UI hosted at local.drizzle.studio. Safari and Brave users must install mkcert certificates. https://v5.drizzle.studio/ The embeddable component is paid and closed-source. https://github.com/drizzle-team/drizzle-studio-npm
- **Django admin**: CRUD screens from model metadata. Startup scans each app for an `admin` module where registration and overrides live. https://docs.djangoproject.com/en/6.0/ref/contrib/admin/ Its docs warn against building your whole front end around it. Custom views are public unless wrapped in `admin_view()`, and hiding a module does not protect its pages (same docs).
- **Rails console** `--sandbox` wraps the session in a transaction and rolls back; rows stay locked meanwhile, and Redis, files and other databases are unprotected. https://pawelurbanek.com/rails-mistakes-downtime , https://discuss.rubyonrails.org/t/rails-console-sandbox-is-only-half-baked/63729
- **Rails mailer previews**: classes in a conventional folder appear at a dev URL. https://medium.com/bear-giraffe/rails-email-previews-e2c7b79839a0
- **ActiveAdmin**: the DSL grows until it outweighs the app code [? competitor]. https://avohq.io/avo-alternatives/rails-admin-vs-active-admin
- **Supabase Studio**: choose a role or user and Studio runs queries with a token for that user, so row policies apply. https://supabase.com/blog/studio-introducing-assistant The SQL editor otherwise bypasses policies, which misleads testers. https://blog.redhub.ai/test-supabase-rls
- **Convex dashboard**: data, functions, logs, schedules, files and history. A function runner opens from any page; queries stay live, mutations wait for Run; "act as a user" takes a mock identity. https://docs.convex.dev/dashboard/deployments/functions
- Convex installed components appear in a picker that scopes every view. https://docs.convex.dev/components/using The dashboard embeds by iframe, credentials over `postMessage`, pages chosen by `visiblePages`. https://docs.convex.dev/platform-apis/embedded-dashboard

## 5. Roles and impersonation

- **Firebase emulator**: a requests monitor lists each Firestore request as allowed, denied or errored, and marks the rule lines that decided it. https://firebase.blog/posts/2021/08/firestore-emulator-requests-monitor/ Data exports and imports as a folder (`--import`, `--export-on-exit`). https://firebase.google.com/docs/emulator-suite/connect_firestore The console's Rules Playground simulates a request as any uid. https://firebase.google.cn/support/release-notes/security-rules
- **Clerk**: an actor token signs you in as the user, and an `act` claim keeps the real actor visible to code and UI. https://clerk.com/docs/guides/users/impersonation
- **Auth0**'s original impersonation is reported deprecated, replaced by token exchange that also carries `act` [? one vendor blog]. https://devora.sh/blog/clerk-vs-auth0/
- **WordPress View Admin As**: view as a user, a role, altered capabilities or a visitor, combined, without changing the account. https://wordpress.org/plugins/view-admin-as/ User Switching needs a real account per role. https://github.com/johnbillion/user-switching
- One role switcher changes only the front end, while admin pages and REST keep real permissions. https://ploogins.com/results/626865be-b6c0-4ba8-ab7a-6a2b84fff0de
- **Discord** previews combined roles but not permissions attached to the user. https://support.discord.com/hc/en-us/articles/360055709773-View-Server-As-Role-Permission-Guide

## 6. Pluggable shells

| Shell | Contribution | UI form | Host-to-panel link |
|---|---|---|---|
| Vite DevTools | `devtools.setup(ctx)` in a Vite plugin | iframe, action, custom, launcher, **json-render**, group | typed RPC |
| Nuxt DevTools v4 | `onDevtoolsReady(ctx)` | Vite docks | scoped RPC |
| Storybook | register + preset | React panel, tool | event channel |
| TS Playground | npm factory | raw DOM node | direct calls |
| VS Code | manifest `contributes` + webview | sandboxed HTML | `postMessage` JSON |
| Chrome DevTools | `panels.create` | extension page | `inspectedWindow.eval`, messages |
| anywidget | one ES module | raw DOM node | synced model |
| NestJS DevTools | none found | hosted dashboard | local HTTP, port 8000 |
| Laravel Telescope | watchers by config | built in | stored entries |

- **Vite DevTools**: `ctx` exposes docks, RPC, views, terminals, messages and commands. `json-render` lets a plugin describe a panel as data with no front-end code. https://devtools.vite.dev/kit/devtools-plugin , https://devtools.vite.dev/kit/dock-system , https://devtools.vite.dev/kit/json-render.html
- **Nuxt DevTools v4 moved onto Vite DevTools**: `addCustomTab` and `extendServerRpc` are deprecated behind a shim, and vnode views have no equivalent. https://devtools.nuxt.com/module/migration-v4
- **VS Code**: webviews are isolated, exchange JSON-serializable messages only, and should ship a strict content security policy. https://code.visualstudio.com/api/extension-guides/webview
- **Chrome DevTools**: a `devtools_page` in the manifest creates panels. https://developer.chrome.com/docs/extensions/how-to/devtools/extend-devtools
- **NestJS**: the graph is a serializable snapshot, viewable without the app, and written even when startup fails. https://docs.nestjs.com/devtools/overview
- **Telescope**: entries are grouped in a batch, so one request shows every query and job it caused. https://laravel.com/docs/13.x/telescope

## 7. Design axes

1. **Where programs run.** Browser only (Gleam, Svelte); hosted sandbox (Go, Rust, Motoko); local server (Temporal, Restate, Inngest); one program under swappable handlers (Unison).
2. **Where the UI is served.** By the local process (Restate, Prisma, Cloudflare, Encore); hosted page talking to localhost (Drizzle, NestJS); editor webview (Durable Functions Monitor); embedded in another app (Convex, Prisma).
3. **How things are discovered.** File name (Storybook, Motia); annotation or macro (Flutter, Compose, SwiftUI); type or interface (Candid UI, Django models); static model of the whole program (Encore, marimo); runtime registration (Restate, Temporal); network scan (Inngest).
4. **When discovery happens.** Static, without running: fast and safe, but misses computed declarations. At run time: complete, but needs a program that starts.
5. **Where inputs come from.** Raw JSON (Temporal, Inngest); typed form (Candid UI, Encore, Storybook); named samples in code (Compose providers, stories); samples saved from a session (Camunda example data).
6. **Unit of execution control.** Whole run; message (Elm); step or journal entry (Restate, DBOS); one named await (Cloudflare, Trigger.dev); model element (Camunda).
7. **How an outside call resolves.** Real; automatic mock; manual value, error or timeout; recorded history. Tools rarely offer all four on one call.
8. **Time.** Real; jump when idle (Go, Temporal tests); skip one wait (Trigger.dev, Vercel); skip all (Cloudflare); manual advance (Temporal `env.sleep`). Clock per environment or per execution.
9. **Going back.** Replay read-only (Temporal debugger); rewind in place (DBOS); fork to a new run (DBOS, Restate); re-execute from the start (Camunda).
10. **What a plug-in may be.** Build hook only (Histoire); data-described panel (Vite json-render, DFM Liquid); DOM module (TS Playground, anywidget); isolated page (VS Code, Vite iframe); none, by choice (Ladle).
11. **Whether built-ins are plug-ins.** Yes (Motia); partly (Storybook); no (Temporal).
12. **Identity.** Mock identity passed to one call (Convex); a real token for a chosen user (Supabase, Clerk); role overlay (View Admin As); none.
13. **State between sessions.** Ephemeral (Inngest default); URL or gist; exportable folder (Firebase); scenario file in the repository (Camunda, stories).
14. **Who can drive it.** UI only; the same operations through CLI, API and MCP (Inngest, Trigger.dev, Cloudflare).

## 8. Patterns that fit a durable-process language

These are inferences from the evidence above.

1. **The pending-await list as the centre.** A suspended program is fully described by what it awaits. Each pending await gets a card: resolve with a typed value, fail, time out, or let the real host answer. Cloudflare has this vocabulary for tests; Camunda and Trigger.dev have parts of it interactively. No tool found combines them all interactively on every await.
2. **Forms from types.** An await's result type gives its form, as a process's parameters do for starting it. Candid UI and Encore show this works; Temporal's single JSON box is the counter-example.
3. **Virtual clock with a visible next wake.** Go's rule (jump when nothing else can run) suits newcomers; "skip this timer" and "advance by" suit developers. Per-instance clocks need care with children, as Temporal's bug shows.
4. **One history, several projections.** Timeline, grouped list, sequence diagram and source highlighting all derive from one event log. Durable Functions Monitor, Temporal and Stately do this.
5. **Fork, not only rewind.** Persisted snapshots make "go back to this await and answer differently" cheap: the newcomer's *what if* and the developer's bug reproduction. Forking keeps the original.
6. **Honest re-execution.** Say whether a step's result came from history, a mock or a real call. Temporal's replay and Camunda's rewind both surprise users here.
7. **Recorded sessions as scenarios.** The answers a user gave are a list of await resolutions: shareable by URL, committable, and usable as a test (Storybook play functions, Camunda scenarios).
8. **Environment as handlers.** Ista's host seam matches Unison's approach: the playground is a host whose externs ask the person. Website and local page can then share one core.
9. **Human tasks as typed awaits seen through a role.** The inbox is the pending-await list filtered by role, with the same resolve form. Show *why* a task is visible or hidden, as Firebase marks the deciding rule.
10. **Discovery from the compiled program.** Annotations and traits read from the compiler's own model avoid globs, network scans and a second parser. Encore's gap (computed declarations) becomes a language rule instead of a surprise.
11. **Plug-ins contribute in tiers.** (a) nothing: derived from types; (b) data describing a panel, possibly in Ista; (c) a DOM module with a small model interface; (d) an isolated page. Most libraries should stop at (a) or (b), which also work in a browser with no server.
12. **Panels keyed to a type.** DFM's `[Tab].[orchestration]` and Storybook's `match` show how a panel appears only where it applies.
13. **An API under the UI.** Every action as a described operation gives CLI, tests and agents the same powers.

## 9. Reported pitfalls

- **Hosted UI to localhost breaks.** Chrome now asks permission; Safari and Brave block. Serving the UI from the local process avoids it. https://github.com/shaderera/shaderera/issues/358 , https://v5.drizzle.studio/
- **Discovery by scanning is noisy** (Inngest FAQ).
- **Static parsers reject reasonable code**: casts, concatenation, conditionals (Ladle, Storybook, Encore).
- **Timers without a skip make a tool unusable for long processes** (Camunda's documented gap).
- **Silent mocks and silent reality**: Step Functions Local calls the real service when a mock is missing; Motoko strips transfers silently.
- **Instrumented loop guards are fragile** (Svelte). For Ista, a worker that can be terminated or a step budget is the alternative; no source found compares them.
- **WebContainers limit reach**: iOS and required headers (Svelte).
- **Playground input is an attack surface** once a server compiles or evaluates it (Phoenix Storybook).
- **"View as" that covers only the UI gives false confidence**; so does data access that bypasses policies (WordPress switcher, Discord, Supabase).
- **Hidden is not protected** (Django `has_module_permission`, Convex `visiblePages`).
- **Plug-in API churn costs the ecosystem**: Storybook TAB removal, Nuxt v4 migration, Stately inspector replaced. Keep the first contract small.
- **Addon weight** drove Uber from Storybook to Ladle; the lack of addons is then Ladle's main criticism.
- **Previews crash on missing context** (SwiftUI, Compose). Sample data and identity must be easy to supply.
- **Reactive order confuses newcomers** (Observable). Show why something ran.
- **Dedicated debuggers and workbenches get abandoned**: DBOS debugger, Zeebe Play, Step Functions Local, Motia Workbench. Those that share the production engine and protocol have less to maintain (inference).
- **Tool operations outside the history confuse later readers** (Temporal activity operations leave no event).

## 10. Not verified

- Every page in full; see the note at the top.
- Studies showing that a homepage playground raises adoption: none found.
- Direct newcomer feedback on most tools; HN and Reddit coverage was thin.
- How `trigger dev`, the Trigger.dev test page and Stately simulation behave.
- Sleep skipping in the Inngest dev server or the Restate UI: no evidence either way.
- Controls in Cloudflare's local Workflows dashboard beyond changelog mentions of pause, resume, restart and terminate.
- NestJS DevTools pricing; Zeebe Play's time travel; Ellie's current state.
- VS Code and Chrome guidance on when to choose a webview or panel.
