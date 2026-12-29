---
description: what exists today for a playground — hosted-app's views, inboxes, roles and host, the ORM, the examples' hosting, the landing's visualizations, the docs' checked examples, init templates and earlier decisions, with evidence and the quality issues in the way; read before choosing a playground design
status: active
last_updated: 2026-12-29
tags: [playground, research, hosted-app, orm, examples, website, init]
---

# Examples and website: what exists for a playground

Read at commit `0960a86ece`. Paths are from the repo root. **Ran** marks what I executed; the rest is read from source.

## 0. Findings that decide most

1. **The landing runs no Ista.** Every visualization is a hand-written TypeScript timeline over real, build-time-coloured source.
2. **The whole pipeline does run in a browser tab** (Ran, §4.4), though an earlier design left a playground out because nobody had shown it.
3. **hosted-app already is a small platform page**: pages, services, To do, Following, a person switcher, several apps. It lacks a process list, per-role inboxes, a table browser and any discovery beyond a hard-coded app list.
4. **App discovery is by running, not by annotation.** An app's `init` registers its title, roles, pages and services through externs. The build's interface can't export them, since `App` is a local of `init`.
5. **There are two unrelated table systems**: hosted-app's `Table<R>` mock and the ORM. No example joins the ORM to a UI.
6. **`docs/product/` doesn't exist**, on any branch. Decisions are in `docs/work/done/*/decisions.md` and `design.md`.

## 1. examples/hosted-app

### 1.1 Structure

| Folder | Holds |
| --- | --- |
| `ista/contract/` | what host and platform rely on: registration, messages, people, tables |
| `ista/appkit/` | the app library: `app/`, `views/`, `pages/`, `inbox/`, `schedules/`, `tables/` |
| `ista/leave/` | the app: `request/`, `balances/`, `roles.ista`, `settings.ista` |
| `ista/kitchen/`, `ista/showcase/` | every uikit component live; the kit in product screens. Both are ordinary apps |
| `ista/test-app/`, `ista/views-test-app/` | tests' apps, the first with no appkit |
| `uikit/` | components, each a zod schema, a generated `.ista` and a React view |
| `host/` | `executor/`, `server/` (hono), `browser/` (fetch, localStorage), `build/` |
| `platform/` | mocks: `installation/`, `slots/`, `web/` (the React page) |
| `scenario/` | the leave story as tests, in process and over HTTP |

An app is one durable process on the server. It spawns a process per opened page and per started service. Each view is an instance its process spawns, which then moves to its person's browser as a snapshot.

### 1.2 How a view is written

A view is a plain function from props to a node. There is no annotation or trait to mark one; its type is an alias in `uikit/kit/mount.ista`:

```ista
type View<P, E> = sendable fn(P) using ViewSetup -> Node<E>
type ViewWithoutProps<E> = sendable fn() using ViewSetup -> Node<E>
```

- `Node<E> = any(Component<E>)` (`uikit/kit/component.ista`). `E` is what the view's buttons respond.
- State: `state(…)` and `computed { … }` from `/std/reactives`; `query(fn, arg)` gives `Computed<Fetched<R>>` (`uikit/kit/queries.ista`).
- A press is one of three (`uikit/kit/action.ista`): `responds(value)` answers the code awaiting the view, `calls(fn, arg)` has the process run a function, `runs(handler)` runs a task in the view.
- Handlers may `await call(…)`, `modal(…)` or `confirm(…)` (`appkit/views/handlers.ista`).

From `ista/leave/request/views.ista`:

```ista
fn approval(p: ApprovalProps):
  const comment = state("")
  …
      button("Approve", variant: ButtonVariant.Primary,
        press: responds(computed { Did.Decided(Decision.Approve, comment()) }))
```

(The call is shortened here; the file writes one argument per line.)

### 1.3 How it is rendered

1. `viewInstance` (`appkit/views/view-instance.ista`) mounts the view and sends `Output{drawing, covered}` to the endpoint `"screen"`.
2. `drawing` is nested JSON, each node its component's name in `_type` plus props.
3. `platform/web/screen.ts` keeps each view's latest output; `platform/web/view-drawing.tsx` draws it through `DrawingView`.
4. `uikit/drawing.tsx` maps `_type` to a React view by the typed table `UIS`. A component without a view fails to compile.
5. An edit or press goes back as `Event{node: "/children/1/value", value}`; the view's Ista code decides what it does.

The protocol (`Opened`, `Dismissed`, `Event` in; `Output` out) is declared once in `uikit/kit/screen.schema.ts`, generated as Ista and typed in TypeScript. **This is the best reusable UI seam**: a drawing is data, independent of the app, and `DrawingView` needs only a drawing and two callbacks.

### 1.4 UI apart from processes

- A view never reaches the server directly. It messages its process (`appkit/views/wire.ista`), which runs a call or query only if listed: `serves: [serve(findBalances), serve(reset)]` (`ista/leave/balances/team.ista`).
- `request/process.ista` is the workflow, `request/views.ista` what it shows. The process passes props and awaits typed responses.
- The view's state lives in the browser; its process's state on the server.

### 1.5 Roles and users

- An app's roles are its own enum: `enum Role { Employees, Approvers, Hr }` (`ista/leave/roles.ista`). Nothing marks it as roles; it becomes that by being the key of `App.roles`.
- `Page.who` and `Service.who` only filter listings. Authority is checked in code with `holds(person, role)` (`contract/people.ista`).
- People are three hard-coded TypeScript objects, `members` in `platform/installation/installation.ts`: Sara (Employees), Ali (Approvers), Hana (Hr).
- A session is the header `x-person`. The page's person picker is the sign-in.

### 1.6 Inboxes: work waiting for a person

There is no inbox entity. A human task is a view placed in To do:

```ista
case ask(
  to: Audience.AnyOf(Role.Approvers)
  title: `Leave for ${by.name}, ${request.days} days`
  view: approval
  props: ApprovalProps{requester: by.name, request}
  remind: Remind{after: settings.remindAfter, every: 1d}
) as acted: acted.value
```

(`ista/leave/request/process.ista`; `ask`, `follow`, `Audience`, `Remind` are in `appkit/inbox/inbox.ista`.)

- `ask` expands a role to its members **when asked** (`membersOf(role)`), shows each their own view, and takes the first response; releasing the `Shown` retires the others.
- `follow` shows a view under Following.
- The server keeps `MovedView{name, app, parent, person, listing}` (`host/executor/messages.ts`), where `listing` is a title and a `Place`: `Here`, `Page(name)`, `Todo(due)`, `Following`.
- **The role isn't kept.** Once shown, only the person is known, so an "inbox per role" can't be read from today's data. It would need the audience in `Listing`, or a union over a role's members.
- Someone given the role later doesn't see work already waiting (follows from the expansion above).
- `/std/inbox`'s `Inbox<T>` is a language-level message queue inside an instance, a different thing with the same name.

### 1.7 The TypeScript side

- `prepare.ts` runs `ista build app.ista` for each name in `INSTALLED`.
- `server.ts` exports `startBackend()`; `platform/backend.ts` joins `createServer`, `installationOf`, `installApps` and `slotRoutes`.
- Installing an app starts `/pkg/app.init()` in a context named after the app (`platform/slots/slots.ts`).
- `host/executor/executor.ts` wraps `Host` of `@istalang/ista/host`, the same on server and browser. Each message is a call of `/lib/contract/mailbox.deliver(…)`.
- Routes: `GET /messages` (server-sent events), `POST /messages`, `GET /me`, `POST /pages/:app/:page`, `POST /services/:app/:service`.
- `host/` may import nothing else of the example (`.dependency-cruiser.mjs`), so it is separable.
- **No route lists instances, their states, logs or rows.** The data exists: `Host.where(name)` gives the state and named waits, `store.instances()` the names, `installation.rows` the rows (read by tests only).

### 1.8 What is persisted

| Data | Where | Survives a restart |
| --- | --- | --- |
| Server instances | `memoryStore()` (`server.ts`) | no: "a restart loses every case" |
| Moved views' list, registry, notices, table rows | memory | no |
| A browser's view instances, half-filled forms included | `localStorage`, keyed by build hashes and person | yes, across a reload |

`docs/work/done/hosted-app/messaging-design.md` §0: "Persistence across a backend restart is out of scope". Known limit in `executor.ts`: a crash between a commit and its effects loses the effects.

### 1.9 Reusable or ad hoc

| Reusable as it stands | Reusable after moving out | Ad hoc |
| --- | --- | --- |
| `contract/`, `appkit/`, `uikit/` (Ista and React) | `platform/slots/` (registry, routes) | `INSTALLED`, `members`, `appData` in `installation.ts` |
| `host/` | `platform/web/` shell, chat page, view drawing | the in-memory table store |
| the screen protocol | `connect.ts`, `places.ts`, `screen.ts` | `'/hosted-app/api'` in `main.tsx`; the brand "Hosted apps" |

**Conventions an app follows today:** the entry is `app.ista` with `ista async fn init()` calling appkit's `run(App: …)`; pages, services and schedules are struct fields whose names are their keys; tables are `extern balances: Table<Balance>`; settings are an extern constant with defaults.

## 2. examples/orm

### 2.1 Declaring

Annotated structs, read at compile time (`shop/schema.ista`):

```ista
@Table{"customers"}
struct Customer:
  @PrimaryKey
  @Generated
  id: Int
  @Unique
  email: String
…
const customers = tableOf<Customer>()
const schema = Schema.of([customers, products, orders, orderLines])
```

- Annotations: `Table`, `Column`, `PrimaryKey`, `Unique`, `References`, `Generated`, `Indexes`, `DefaultValue` (`library/schema/annotations.ista`).
- A wrong table is a compile error at its constant.
- Queries are typed values, `query(from: orders, where: expr { it.state == "paid" })`, run by `db.all`, `first`, `count`. Writes are `insert`, `update`, `delete`.

### 2.2 The host side

- `library/host/driver.ts` is the seam: `Driver{dialect, connect, close}`, `Connection{execute(text, parameters), begin, commit, release}`.
- Drivers: SQLite over `node:sqlite` (a file is required; `:memory:` is refused) and Postgres over `pg`.
- `library/host/environment.ts` reads `DATABASE_URL`; a program lists it in `package.ista` under `hosts`.
- **It has no browser driver.** One needs an implementation of `Driver` over a WebAssembly SQLite.

### 2.3 Running and testing

- `ista run migrate -- generate | apply | check | sql`, then `ista run --store saved`.
- Tests run on SQLite in the quick tier and on a real Postgres nightly.
- The ORM has no `index.html`, so the examples' landing page doesn't list it.

### 2.4 For a table browser

| Need | Today |
| --- | --- |
| List tables and columns from code | `Schema.tables[].shape` is a `TableShape`: names, column types, keys, references, indexes, as plain data (`library/schema/shapes.ista`) |
| List them from the database | `describe(on: Connection)` (`library/migrations/describe.ista`) reads the catalog of either dialect |
| Page through rows of a table known only at run time | **not found**: `query` needs a static row type. Raw SQL through `externs.execute` or the driver works |
| Decode cells | `rowOf(columns, cells, dialect)` (`library/sql/cells.ista`), driven by data |
| Edit a row | **not found** untyped: `insert` and `update` are typed. It needs a builder over `TableShape`, using `primaryKey`, `generated` and each dialect's `ColumnForm` |
| Free SQL | `Connection.execute` in the driver |

**Exporting the schema fails (Ran).** `ista build main --interface … --const schema` in `shop/` gives, repeated for each column:

> `/pkg/schema:72:16: this part needs a JSON form, which a union has only as an optional or as literals.`

The likely cause is `TableColumn.default: Json`, a union; I didn't confirm it by changing the field. Until it is fixed, a tool gets the schema by running a small start that returns it, or by reading the database.

hosted-app's tables do show in the interface (Ran on `ista/leave`): the extern `/pkg/balances/balances.balances` is a constant of type `Table<Balance>`, with `Balance` described in `types`. So `Table<R>` externs are discoverable statically today.

## 3. The examples' hosting

- `examples/examples.ts` finds examples by convention: every top-level folder but hidden ones, `node_modules` and `dist`. A page is a folder with an `index.html`; its name is the page's `<title>`.
- `examples/vite.config.ts` makes one multi-page Vite root. It writes the links into `examples/index.html` at `<!-- examples -->` and mounts each `server.ts`'s `startBackend()` at `/<folder>/api/`, in dev and preview alike.
- `<folder>:prepare` scripts run before `dev` and `build`.
- **There is no common frame.** The landing page is a plain list, and each example is a document of its own, on purpose: "never a route in a shared app, so no stylesheet, `:root` variable or global state crosses".
- `<folder>/index.html`, `server.ts` and `prepare` are the only plug-in shape. It has no manifest, panels or shared services.
- Rebuilding Ista on a change: **not found**. `prepare` runs once, so editing an `.ista` file needs a restart.

### FormBuilder

- A form's JSON is generated into an Ista module, run live in the browser and drawn by a React renderer. No server and no durable process.
- `src/app.tsx` finds samples by glob, `./forms/*/*.app.ts`, each exporting `sample: Sample{title, summary, icon, program, sources}`. **This is the nearest thing to a plug-in registry in the repo.**
- `form-builder/renderer/form-session.ts` turns a live program into a subscribable state (`starting`, `serving`, `submitted`, `failed`).

## 4. The website

### 4.1 Each landing visualization

All are Preact islands. None imports `@istalang/ista/live`, `/runtime` or `/host`.

| Component (`website/src/landing/`) | Shows | Driven by | Controls |
| --- | --- | --- | --- |
| `how-it-works/snapshot-walk.tsx` `SnapshotWalk` | one run of `approve`: current line, machine, saved values, event log, calendar clock | `steps`, a constant of 8 steps, 1.9 s each | a step bar that seeks, pause |
| `hero/old-and-new.tsx` `OldAndNew` | a tangle of services against one function | static lists | a two-way choice |
| `capabilities/race-demo.tsx` `RaceDemo` | the cases of a `select` racing | `Math.random()` durations | race again |
| `capabilities/cleanup-demo.tsx` `CleanupDemo` | what a call holds, and what becomes of it | static `holdings` | an answer arrives, start again |
| `where-it-fits/leave-case.tsx` `LeaveCase` | two people's screens over one process, a week with reminders | `standing(time, given)` | Approve, Decline, pause |
| `where-it-fits/order-case.tsx` `OrderCase` | steps done, then undone in reverse | `forward` and `undoing` stage tables | pause |
| `where-it-fits/research-case.tsx` `ResearchCase` | an agent's log with long waits | `entries` | pause |
| `where-it-fits/rollout-case.tsx` `RolloutCase` | regions deployed, then rolled back | `regions` | pause |
| `testing/test-run.tsx` `TestRun` | a test passing five days | `events` over 1.7 s | run |

The one real compiler output on the landing is the refused program's report, made at build time by `checkExamples` (`capabilities/refused-program.ts`).

### 4.2 What keeps the mocks honest

- The code shown is a part of a tested file in `website/programs/` (`landing-programs.ts`).
- `marksIn(lines, words)` (`code/lines.ts`) finds each pointed-at line by its words and fails the build if none or several match.
- Nothing checks that the scripted **behaviour** matches the program's.

### 4.3 Reusable code

- Directly: `CodeLines` with a marked line and tone, `marksIn`, `coloredLines`, `weekTime` and `duration` (`motion/calendar.ts`), `Choice`, `PauseButton`, `Picture`.
- `useTimeline` suits a scripted clock only. A real run is driven by events and a controllable clock.
- The visual language is reusable: ice for saved or waiting, amber for running, red for failed; code left, instance right.
- The site uses Preact; the examples use React 19. Sharing components needs one of them, or `preact/compat`.

A real run could supply much of what `SnapshotWalk` scripts:

| Scripted | Real source |
| --- | --- |
| mode, next timer | `Inspection.state` (`src/runtime/instance-state.ts`) |
| the line it waits at | `Inspection.waitingAt[].location`, plus `waypoint` |
| events | log records, activations, extern calls |
| saved values by name | not in `Inspection`; needs the snapshot decoded |
| machine | no counterpart |

### 4.4 Can the compiler run in the browser?

`docs/work/done/language-docs/design.md`: "**Left out:** the design's Playground page and its links. Nobody has shown the compiler running in a browser."

**It does (Ran).** I bundled `src/compiler`, the std, codegen and `Host` for the browser with the repo's Rolldown, and ran it in headless Chrome:

- One snippet with an extern, an `Inbox`, a `select` with `time.delay(5d)`, `@Waypoint` and `log`: checked, compiled, started, inspected, answered.
- `where()` gave `until: 432000000n` and `waitingAt: [{waypoint: "the cfo's answer", location: "/pkg/main:14:14"}]`.
- A broken version gave "Expected String, found Int."
- Size: 2.45 MB minified, 747 KB gzipped, one chunk.
- Unshimmed Node built-ins: none, with the `buffer` and `util` ports the examples already alias.
- Times in Chrome, one run each on this machine: first check 411 ms, compile 171 ms, run 47 ms, a second full check 273 ms. That second check reused nothing.

Limits:

- `compiledInProcess` uses `new Function` (`src/runtime/run/compiled/in-process.ts`), so a content security policy needs `unsafe-eval`, or a frame of its own.
- The package exports no compiler. `docs/arch/architecture.md` plans it: "`ista/compiler` and `ista/language-service` later".
- `ManualClock.until` jumps ahead by itself, so a "wait here until I advance" clock is a small implementation of `Clock`.
- An endless loop would block the tab: use a worker, or the host's `budget.fuel`.
- Tested in one browser with one snippet.

### 4.5 Docs examples

- `src/documentation` (`@istalang/ista/documentation`): `examplesOf`, `checkExamples`, `checkDocument`, `highlight`, `describeModule`, `reportOf`.
- Every `ista` fence is compiled at site build. The words after `ista` say how: `statements`, `statements live`, `fragment`, `error <code>`, `title="…"`. Earlier examples and `<page>.setup.ista` are its ground.
- `::program{file="approval/leave.ista" part="decide"}` quotes a tested program.
- `website/src/code-blocks/` colours by the compiler's own tokens, inside Expressive Code.
- **No docs example is runnable.** "Plain Markdown only, no MDX" (`website/README.md`), since each page is also served as Markdown. A Run button would have to be added when a code block is rendered (the Expressive Code plugin `ista-plugin.ts` is the hook), not in the page's text.
- Examples used in docs often need hidden ground, so a "run this" needs the composed module, which `checking.ts` builds internally (`exampleModule`).
- Browser programs do exist as teaching material: `programs/timer/` (live, DOM through externs) and `programs/expense/` (a durable form, drawn by a hand-written `page.html`).

## 5. `ista init`

Templates are folders of `templates/init/`, read by `src/cli/commands/init.ts`. Adding a folder and a `<name>.txt` line adds a template.

| Template | For | Files |
| --- | --- | --- |
| `ista` (default) | "a first program, built into one file that Node runs by itself (Makefile)" | `package.ista`, `main.ista`, `externs.ts`, `Makefile` |
| `node` | "a first program inside a Node.js application that starts it" | the same without `Makefile`, plus `host.ts`, `package.json` |
| `blank` | "only package.ista, the manifest" | `package.ista` |

`main.ista` of both starters:

```ista
extern fn greeting(name: String) -> String
live async fn main(): log.info(greeting("world"))
```

- The manifest declares programs and their hosts: `programs: "main": Program{main: "/pkg/main", hosts: ["/pkg/externs.ts"]}`.
- **No template has a durable process, a UI, roles, tables or tests**, and none has a dev command beyond `ista run`.
- The CLI's commands are `build`, `check`, `fmt`, `init`, `lsp`, `run`, `test` and the package manager's. A `dev`, `serve` or `inspect` command: **not found**.

## 6. Earlier decisions and notes

**Playground**

- `docs/work/done/language-docs/research/design-source.md`: "Playground pages and links: out of scope."
- `docs/work/done/language-docs/design.md`: quoted in §4.4.
- `docs/work/done/side-by-side-pages/research/docs-best-practices.md`: "Runnable playground or in-browser tour | RUST docs, GO tour, GLEAM, TS | many | not found".
- `docs/work/tracker.md` has no row on a playground.

**Platform, host and discovery**

- `docs/proposals/done/26-hosted-apps.md`: "A host runs many small apps written in Ista for many tenants: a BPMS where a **case** waits days for a person".
- `docs/work/done/hosted-app/messaging-design.md` §0 (human, 2026-12-19): "**It registers through contract externs**, data only", superseding "every part below where the host or platform reads an `app` constant". **A static, annotation-based discovery would reopen this decision.**
- `src/definition/formats/interface.ts`: what a host reads "so it derives its manifest, install forms, table schemas and the reach an admin approves without a front end of its own".
- `docs/work/done/hosted-app/decisions.md`: live refresh of a page "would need the host to know when a page's data changed: a new mechanism, outside this task."
- `docs/arch/architecture.md`: "**The host checks identity only** … Roles are checked in ista; the platform reads them only to filter listings."
- `docs/work/done/orm/design.md` D1 (human, 2026-12-24): "`examples/orm` for now, rather than `packages/` or std. hosted-app doesn't move onto it: an example may import nothing of another."

**Inbox and roles in the spec**

- `docs/spec/20-examples/02-approver-side.md`: "The task-list UI shows the reviews waiting in `reviewQueue(role)`; how the host reads and claims them is up to the host." So the spec's example models role inboxes as host queues, where appkit models them as views per person.

**Open tracker rows that matter**

- F44: no host API for moving an instance; wanted "a browser projection of a build … so server-only code doesn't ship".
- Q241: "A host of a built program learns its contract by hand … Expose the program's extern keys on `LiveProgram`".
- Q239: host-side types are restated by hand; asks for a `.d.ts` from `ista build`.
- Q225: one program has two identities, a built module's and a Definition's. It matters if a playground compiles in process and also loads builds.
- Q257: hosted-app's executor doesn't call `Host.resume()`.
- B914: a view asks queries under a hidden `when`.
- P76: "35–40 s each" for a hosted-app package check, but `ista check` in `ista/leave` took 4.2 s here (Ran, once), so the row looks out of date. 4 s is still slow for an edit loop that starts cold.

**Wishes** (`examples/hosted-app/ista-wishlist.md`): a browser projection, a host runtime without the emitter, cheaper pure rules, and "a call that reads an instance without committing", which an inspector would want too.

## 7. Quality issues in the way

1. **Two table systems.** `contract/tables.ista` has `Table<R>`, `Query<R>`, `Patch<R>`; the ORM has `TableOf<R>`, `Query<R>`, `Write<R>`. A database panel needs one, or a seam over both.
2. **Three ways to do a UI**: appkit with uikit, FormBuilder's `Node` and renderer, and `website/programs/expense/screen.ista`'s `Part`. Only the first has processes, roles and inboxes. The two React stacks each have their own theme toggle, dark-mode mechanism and styles.
3. **Host wiring is written by hand each time**: `platform/backend.ts` with `main.tsx`, `form-session.ts`, `programs/expense/host.mjs`, `programs/timer/page.mjs`. No general "serve this package locally" exists.
4. **Extern keys are strings typed by hand**, such as `'/lib/contract/app.addPage(String, String, /std/prelude.Optional</std/prelude.Array<R>>)'` in `registry.ts`. A changed signature is refused only when called (`refused(key)` in `host/executor/externs.ts`). The interface could check them.
5. **The person's apps are listed in TypeScript.** `INSTALLED`, `members` and `appData` must be edited for each app, table and setting. The code-first goal needs these derived, or given by a dev manifest.
6. **`/hosted-app/api` is fixed in `main.tsx`** though the hosting derives the mount from the folder.
7. **An audience isn't recorded** (§1.6), so per-role inboxes aren't possible yet.
8. **Nothing observes the host.** `ExecutorOptions` has `failed` but no hook for logs, activations or messages, though `Host` offers `report.logs` and `ran`.
9. **Examples can't be shared.** Lint forbids importing one from another, so appkit, uikit and `host/` must move out of `examples/` before a tool or template uses them. The ORM's D1 was decided "for now".
10. **Landing behaviour is unchecked** against its programs (§4.2). A real run would remove those scripts.

## 8. What this suggests

- **For the newcomer:** a tab-only playground is feasible with what exists. It needs a public compiler entry, a worker, a stepping clock, and default answers for a snippet's externs.
- **For the developer:** start from hosted-app's `host/`, `platform/slots/` and `platform/web/`, moved to a package. Add read routes for instances, waits, logs and rows.
- **Shared by both:** a panel reading one "what is running" contract over `Host`, and `DrawingView` for UI. The landing's look can sit on that contract.
- **Discovery:** three routes work in principle. Registration at run time works today. The interface already gives starts, externs, `Table<R>` constants and annotations. Exported constants need `App` or `schema` to be exportable.

## 9. Not checked

- I didn't start `npm run examples` or open its pages.
- The probe imported `src/` directly, not the published package.
- I read the ORM's query and migration internals in part, not whole.
