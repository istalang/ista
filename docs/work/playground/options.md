---
description: the evaluated options for the Ista playground per design axis, the language and toolchain changes they suggest, coherent product shapes and the decisions left to the human — read before planning the playground
status: active
last_updated: 2026-12-29
tags: [playground, options, decisions]
---

# Playground: evaluated options

Input to the plan, not the plan. Ideas and their ids are in `ideas.md`; evidence is in
`research/` (four research reports, seven `eval-*.md`); the page requirements for the UX designer
are in `ui-requirements.md`. Sizes are S/M/L build cost as the evaluators judged them.
Not verified anywhere: browsers other than Chrome, the prior-art details (search extracts only).

## What the research settled

- The compiler, language service and durable host run in a browser tab today: about 740 KB
  gzipped, first check about half a second. A hosted page needs package exports and a UI, no
  compiler or runtime change.
- The build interface (`ista build --interface`) is already a manifest: starts, external calls,
  schemas, annotations on types, exported constants. Extend it; do not add a second one.
- The landing page runs no Ista; its timelines are scripted.
- hosted-app is already a small platform page, but its kit lives in `examples/`, where nothing
  else may import it, and it has no app template or dev command. A platform developer outside
  this repo has no first five minutes at all.
- A view renders alone today through a two-line wrapper start; the table browser and the query
  console work today as an extra module run against the same database.
- The ORM's refused schema export is two small defects, about six lines.

## A. Delivery

| Option | Size | Serves |
| --- | --- | --- |
| A1 browser only | M | newcomer; no packages, hosts or real database |
| A2 `ista dev` local server | M–L | platform developer; needs two processes |
| A3 one session protocol, both shells | M over A1 | both; A1 already forces the protocol |
| A4 VS Code webview | S after A2 | both |

- The shells differ in authority (untrusted code with no host modules, against the developer's
  own program with real host JavaScript), not in UI. The core and panels unify; the frame does not.
- Code placement that works: protocol and session core as layers in `src/`, exported; the UI in a
  workspace using exports only. Checker access is unnecessary if discovery reads the interface.
- Security is part of the design: a worker now and a separate origin before shared links, never
  auto-running a shared link; locally 127.0.0.1, a per-run token, the page served by the local
  process.
- Added: prebuilt run with the compiler loaded on first edit; sessions recorded at build time and
  replayed for the landing page and docs figures; a headless shell and MCP from the same schemas.

## B. Execution control

| Level | Ideas | Needs |
| --- | --- | --- |
| Await | B1 pending list (M), B6 clock (S), Stop and a fuel budget (S) | no core-loop change |
| Commit | B2 timeline (M–L), B3 pause per segment (S–M) | one host hook, a snapshot reader |
| Statement | B4 recorded trace (M), B5 live stepping (L) | debug tables, an emit option |

- A newcomer's `main` is live code and never commits, so commit-level tools show nothing for the
  simplest programs unless there is a replay log or a pace point for live stretches.
- The pending list cannot answer the flagship example as written: it waits on an inbox filled by a
  call to a start. It needs typed call forms for starts beside answer forms for external calls.
- A stepping interpreter would be a second backend: rejected by the evaluator.
- A build order that discards nothing: await level, then the hook and reader, then timeline and
  pause, then a replay log, then scenarios, then the statement trace.
- Added: open an existing test in the playground (no second scenario format); a "crash at every
  await" toggle and "kill it, run again, it goes on" (the quickstart's point, absent from the
  list); run until a named waypoint; edit and continue over the existing snapshot translation.

## C. Discovery

A manifest has two readers: the tool, and the app's own library at run time. Only C1 and C5 serve
both; C2 and C3 serve the tool only, since Ista code cannot enumerate annotated functions.

| Option | Size | Note |
| --- | --- | --- |
| C1 registration constant | S | works today; one move per app; keeps the 2026-12-19 decision |
| C5 run-time registration | S–M | free when the studio runs the app; nothing while code is broken |
| C3 typed constant per thing | S–M | best for broken code; makes view previews possible today |
| C2 annotation per thing | M–L | types no start mentions vanish silently today |
| C4 traits or markers | L | conflicts with structural conformance |
| C6 conventions | S | right for a newcomer's file (`main`, public starts), not for an app |

- Added M1: a std `@Listed` marker a library puts on its own struct; the build lists every
  constant of that type and every declaration carrying it, as build roots. It unifies C2 and C3,
  and the hard-wired `@Suite` reduces to it. M.
- Static and run-time discovery combine: static for broken code, locations, views and tables;
  run-time for what is registered now.

## D. Views

- D1 gallery: a hand-written wrapper per view (S), a tool-written wrapper module (M), or generic
  starts in the language (L, not advised).
- D2 previews: the wrapper with its props written in, found by `@Preview`, by a dev-only
  `*.preview.ista` module, or inside test modules. A preview can also be a test.
- D3 seats side by side: several browser executors in one page (M); people and roles must come
  from the app, not from TypeScript.
- D4 the drawing as the general UI seam: the core is general already; it needs its tie to
  hosted-app's people cut, a transport for live programs and a renderer the Preact site can host.
  It covers forms, lists and tables, not an editor or a timeline.
- D5 placement decides the rest: example (blocks D4 and plug-ins), package, std, or the contract
  in std with the components in a package.

## E. Tasks, roles, identity

Three mechanisms claim "work waiting for a person": host queues per role (in the spec, only a test
fake), hosted-app's `ask` (a view moved to one person's browsers; role and answer type lost), and
std's `Inbox<T>` (inside one instance, invisible to a host). Choosing the one way is the decision.

- E1 as listed does not hold: a hosted-app task is not a pending external call.
- Smallest: keep the audience in the listing, roles found at run time, seats (S, hosted-app only).
- One standard task: a std or package module where a task is one delegated job, so it is an
  answerable row for both audiences and `ask` reduces to it (M–L). Blocked by generic external
  calls reaching the interface with an empty schema.
- Spec-first: real host queues per role, the role bound when listing, so late joiners see the task.
- E3 host-visible `Inbox<T>`: L and duplicates the spec; keep only as a debug view of a snapshot.
- Identity is the seat only; "view as" must switch the person, never filter by role in the page.

## F. Data

- F1 table browser (M) reduces to F3: it is a canned query. F3 console (M, or S as a watched
  scratch file under A2).
- F2 browser database (M): needed only by A1.
- Every SQL statement is a pending await: "use the real host" must be their default.
- A fork or rewind does not rewind the database; data and run state must travel together.
- Column order is lost (field loops run in name order) and a table does not name its row type.
- F4: keep both table systems behind one contract with the ORM's panel as a plug-in; hosted-app's
  table over the ORM; the ORM replaces it; or the ORM promoted to a package or std.
- Added: a statement log, seed data written in Ista, migration status on rebuild.

## G. Plug-ins

Smallest first contract, in three levels: (1) nothing new, a library's starts show in a generic
panel; (2) a panel is a page drawn by Ista code through the drawing seam, the ORM's browser being
the test, with no JavaScript; (3) a JavaScript `mount(element, session)` written down now, opened
to third parties later. Frames, package-manifest contributions and built-ins as plug-ins are a
cost with no third-party libraries yet.

## Language, spec and toolchain changes proposed

| Change | For | Size |
| --- | --- | --- |
| Export `compiler`, `language-service`, the interface type; one "program from texts" entry | A1, A3 | S–M |
| Fix `Json` constants in constant export | C1, F1 | S |
| Function annotations in the interface | C2, D2 | S |
| A host hook on commit, serving as event and pause; a Stop signal on a start | B2, B3 | S–M |
| Call site and function name on waits and host calls | B1 | S |
| Debug info: variable names, span ends, statement starts; a "keep locals" build | B2, B4 | M |
| A test's world serves delegated jobs (spec §18) | B7 | M |
| Field order and nested types kept in interface schemas | forms, tables | M |
| Closed generic external calls listed with their schemas | E2 | M |
| `@Listed` marker in std | C2, C3 | M |
| Annotations on enum variants | roles | M |
| Field declaration position readable in Ista | F1 | S–M |
| A std task module; the drawing contract in std | E2, D4 | M–L |
| A constants-only, error-tolerant interface build | discovery in broken code | M |

## Product shapes

1. **Await playground, newcomer first.** A1, await-level control, a waiting example, a share link.
   Cheapest and the clearest difference from other durable-execution tools; its return is a
   hypothesis; the platform developer still has nothing.
2. **Runnable app, platform developer first.** An app template, `ista dev`, seats, one clock, a
   case list, surviving an edit. Fills the larger gap; largest; blocked on what leaves `examples/`.
3. **One core, thin in both.** Tests the unification early; serves neither first need first.

The first step of shape 1 followed by shape 2 shares the core without shape 3's breadth.

## Decisions for the human

1. Which audience ships first, and is the language the funnel for a sold platform?
2. What leaves `examples/` (drawing contract, UI kit, app kit, host, ORM), and to where?
3. Does the 2026-12-19 run-time registration decision stand, and is discovery one value per app,
   a declaration beside each thing, or both?
4. The one way for a human task; answered by a typed value, an app-drawn view, or either; the
   role resolved when asked or when listed.
5. What a "step" is for a newcomer: an await, a commit, a recorded statement, a live pause.
6. Does the platform give apps a document store, SQL, or both; does the website page need a
   database?
7. Is `ista dev` part of the `ista` executable, and does the local page edit source files?
8. Does the landing page stay scripted, replay recorded runs, or run live?
9. May the site send the headers live stepping needs, and how are links shared?
10. Which plug-in levels ship first, and may a shared link carry any of them?

Each evaluation lists its finer questions with options.
