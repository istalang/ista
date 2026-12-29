---
description: evaluation of the playground's views-and-UI ideas (D1–D5) and plug-in model (G1–G3) against the code — what each takes here, a probe rendering one view alone, what the drawing contract needs to become a general seam, the ORM as a plug-in at each tier, the smallest first contract, open questions and page requirements; read before choosing the playground's UI seam or plug-in contract
status: active
last_updated: 2026-12-29
tags: [playground, evaluation, views, uikit, drawing, plugins, orm]
---

# Evaluation: views and UI (D), plug-in model (G1–G3)

Read at `0960a86ece`. Paths are from the repo root. **Probe** marks what I ran (in
`/private/tmp/claude-501/s/303734207638/scratchpad/views-plugins/`); the rest is read from source.
Audiences: **N** newcomer, **P** platform developer. Sizes: S about a day or two, M about a week, L more.

## 0. What decides most

1. **A view renders alone today, with no language or appkit change** (probe, §1). The host plays the
   view's parent. Props come from the wrapper start's JSON Schema, and every event arrives as a typed
   message. The only cost is one wrapper function per view.
2. **The drawing seam has three separable layers**, and only the lowest is general as it stands:
   the pure core (`mount`, `drawing()`, `input()` in `uikit/kit/mount.ista`), the session messages
   (`Input`, `Output` in `uikit/kit/screen.schema.ts`), and the transport (hosted-app's mailbox).
3. **A tier-2 panel is already expressible as an appkit `Page`**: a view plus the functions it may
   call (`serves`). So the smallest explicit plug-in contract can add no new type.
4. **Nothing outside `examples/hosted-app` may import the kit** (lint: an example imports nothing of
   another). Every D4 and tier-2 option therefore depends on D5.
5. **The kit depends on hosted-app's contract** (`/lib/contract/people.Viewer` in `action.ista` and
   `queries.ista`; `uikit/package.ista` links `/lib/contract`). That link must go before the kit is general.

## 1. Probe: one view alone

`examples/hosted-app/ista/views-test-app` copied out, plus one module:

```ista
from '/lib/appkit/views/instance' import Placement
from '/lib/appkit/views/view-instance' import viewInstance
from './app' import Props, probeView

ista async fn probePreview(props: Props):
  await viewInstance("gallery", 0, "sara", Placement.Modal, probeView, props)
```

- `ista build preview.ista --interface …` lists the start `/pkg/preview.probePreview(/pkg/app.Props)` with
  `Props`' JSON Schema, so a props form can be derived. Cold build: about 5 s.
- Run on hosted-app's own `createExecutor` (`host/executor/executor.ts`), with two listeners, `"screen"` and
  `"gallery"`, and no platform externs.
- Observed, in order: `gallery <- Started`, `Opened`, `Ask{run: "/pkg/app.doubled(…)", arg: 21}`; a drawing
  of 9 nodes; a canned `Answered`, sent as the gallery, redrew the text as `canned-42`; an edit at
  `/children/5/value` redrew; a press of "Call" gave `gallery <- Call{run: "/pkg/app.bump(…)", arg: 1}`; a
  press of "Done" gave `gallery <- Did{value: 0}`.

What this shows:

- The event log is the view's `Up` messages (`appkit/views/wire.ista`): `Did`, `Call`, `Ask`, `Dismissed`,
  `Opened`, `Started`. They are typed and already separate "what the view responded" from "what it asked".
- A query or call names a **start key**, so the gallery can answer it from a form typed by that start's
  result schema, or pass it to the real function in a running app. That is B1's "answer or pass on".
- New props are a `Down.Props` message, which remounts and keeps state. A live props form needs no restart.

Limits met:

- With `Placement.Modal` a view is done after its first response (`instance.ista` `_end`) and then draws
  nothing. A gallery must restart it, or appkit needs a preview placement that stays alive.
- `Placement.Listed` calls the extern `runAt`, which the gallery host would have to bind as a no-op.
- `showToast` (refusals) is an extern the gallery must bind, to log toasts.
- The wrapper imports two appkit internals. appkit should export one function, `preview(view, props)`.
- Not probed: a modal opened from a previewed view, a view with file uploads, the React renderer on the result.

## 2. D: views and UI

### D1 View gallery

Three ways to get the wrapper the probe needs:

| Route | Takes | Size |
| --- | --- | --- |
| (a) hand-written wrapper per view | `appkit` exports `preview(view, props)`; the developer writes 2 lines per view | S |
| (b) tool-written wrapper module | the dev server finds views and writes a module of wrappers into the project it compiles (`loadProject` takes `files`); needs checker access (A5a) or a new export, and a way to recognize a view | M |
| (c) language change | a host starts a generic function, or passes a function by key (`preview<P, E>(view, props)` as one start) | L |

- Recognizing a view for (b): by annotation (`@View`, C2) or by type through the checker (`fitOf` against
  `View<P, E>`, C4). The interface can't help: a view is no start, and its alias `Node<E>` is lost there.
- (c) would touch §17.3 (what a start is), `src/compiler/lowering/synthesized/boundary/starts/` and the
  interface format. It removes the wrapper and nothing else. I would not take it: (a) and (b) reduce to
  existing features.
- The gallery page itself: a list of previews, `DrawingView` (`uikit/drawing.tsx`, needs a drawing and two
  callbacks), a props form from the start's schema, a log of `Up` messages, and a form per `Ask` or `Call`.
- Schema limits for the props form (code-first-discovery §2, not re-run): field order is sorted, and
  `Time` and `Decimal` are plain strings. See §6, "props form in Ista", for a way round.

Gives N: little; a newcomer's snippet has no views unless D4 reaches live programs.
Gives P: each view in each state without walking the process to it; the fastest edit loop for UI.

Risks:
- A view shown alone lies about its context: queries answered by hand may not match what the process serves.
  `serves` isn't checked in a preview, so a call the real process would refuse works here.
- A rebuild changes the build hash, so a running preview can't continue; the page restarts it with the
  form's props, and the view's own state is lost on each edit.
- Each keystroke is an activation and a commit. Fine in a tab; over a socket (A2) it adds a round trip.

Requires: D5 (kit importable), A5 for (b). Enables: D2, B7 (a recorded interaction). Uses B1 for answers.

### D2 Preview declarations

A preview is the wrapper with its props written in:

```ista
ista async fn approvalWaiting():
  await preview(approval, ApprovalProps{requester: "Sara", request: sampleRequest})
```

How the tool finds them:

| Option | Takes | Note |
| --- | --- | --- |
| `@Preview{"Waiting"}` on the function | `annotations` on `InterfaceStart` (`src/definition/formats/interface.ts`, `program-interface/description.ts`); §17.3 | the same small change C2 needs for `@Process` |
| a module suffix, `*.preview.ista` | a module role like the test module's (`isTest`, `testModuleSuffix`, `useTestModules` in `src/compiler/compile.ts`); §18 or a new section | previews stay out of a release build |
| inside test modules | nothing new; `@Preview` beside `@Suite` | previews and tests share fixtures |
| a constant of sample props | works today by `--const` | can't name its view: a function that is no start is refused in an exported constant (`constant-export.ts`) |

- The function form type-checks the props against the view. The constant form doesn't, so I'd drop it.
- Previews must not ship. Today every non-generic function with JSON parameters is a start, so previews in
  ordinary modules add starts to the production build. A dev-only module role prevents that.
- uikit's tests already do `mount(view, props).drawing()` and `.input(path, value)` in `.test.ista`. A
  preview with scripted input is that test. One mechanism for both is the "one way" option.

Gives P: named states per view, kept in the repo, reviewable. Gives N: nothing directly.
Risks: previews rot unless compiled with the project (a module role makes them checked on every build).
Requires: D1. Enables: B7, H3 (a template with previews). Size: S with a suffix or test modules; S+ with the annotation.

### D3 View as a user

- hosted-app has it in small: the session is the header `x-person`, the person picker is the sign-in.
- Seats side by side: several browser executors in one page. `connectBrowser` takes its person, storage,
  fetch and session as options (`host/browser/browser.ts`), and the tests' `browserOf` already runs
  several in one process (`host/host.test-kit.ts`).
- Needed: storage per seat (the key already holds the person), people and roles from the app or a dev
  manifest (today `members` in `platform/installation/installation.ts`), and a page that lays out seats.
- In a browser-only playground (A1) the "server" executor sits in a worker and the wire is in memory, as
  the tests' `wireOf` does.

Gives P: the leave story (Sara asks, Ali approves) on one screen; this is what the landing's `LeaveCase` scripts.
Gives N: only if the newcomer track reaches multi-person programs.
Risks: one event stream per seat (a browser allows about six per origin on HTTP/1.1); a seat's state in
`localStorage` survives a reload while the server's `memoryStore()` doesn't, so seats show stale views after a
restart unless both reset together.
Requires: E4, E5, C (roles). Conflicts with nothing. Size: M.

### D4 Drawing protocol as the UI seam

What exists, by layer:

| Layer | Where | General today |
| --- | --- | --- |
| core: `mount`, `drawing() -> Json`, `input(path, value) -> Act<E>?` | `uikit/kit/mount.ista`, `component.ista`, `action.ista` | yes, pure Ista over `/std/reactives` |
| session: `Input{Opened, Dismissed, Event}`, `Output{drawing, covered}` | `uikit/kit/screen.schema.ts` | nearly; `covered` assumes named views |
| transport: `send("screen", …)`, `receive()` | `/lib/contract/mailbox`, `appkit/views/view-instance.ista` | no: durable instances and hosted-app's host only |
| renderer: `DrawingView` | `uikit/drawing.tsx`, 57 components in `UIS` | yes, but React 19 and Tailwind |

What it needs to be a general seam:

1. **Cut the kit's link to hosted-app's contract.** `calls` and `query` are typed over
   `ista async fn(Viewer, X) -> R`. Either the caller's identity becomes a type parameter, or both move to
   appkit and the kit keeps only `Act.Call(run, arg)`, which is already plain data.
2. **A second transport for live programs**, so a snippet can show UI with no mailbox and no process:
   one extern to draw and one to await input, wrapped by a kit function.

   ```ista
   live async fn main():
     const picked = await serve(chooser, ChooserProps{options: ["tea", "coffee"]})
     log.info(picked)
   ```

   `serve` mounts, calls `extern fn draw(output: Output)`, awaits `extern live async fn nextInput() -> Input`,
   and returns the first `Act.Respond`. This would replace `website/programs/expense/screen.ista`'s `Part`
   and the timer's DOM externs, two of the repo's three other UI shapes.
3. **A version in the session.** A drawing names components by `_type` with no kit version. A page's
   renderer older or newer than the program's kit fails on an unknown name. Needs a version in `Output`
   or at open, and a fallback node for unknown types.
4. **A renderer the website can host.** The site is Preact, the kit React 19. Options: a frame of its own
   (also gives style isolation, and `compiledInProcess` already wants a frame under a strict CSP),
   `preact/compat`, or a second renderer (a double implementation; I'd rule it out).
5. **A decision on the catalog's source.** Components are declared in zod and Ista is generated
   (`uikit/kit/codegen/generate.ts`). That is derived, not mirrored, but TypeScript-first. A third party
   can't add a component without a React view, and `UIS` is a closed typed table on purpose.
6. **Integers cross as `bigint`** (`@istalang/ista/json`). Over a socket the page must use the package's codec.

What it can't carry: only edits and presses exist. No hover, drag, keyboard, focus or free drawing. So
form-, list- and table-shaped panels fit (await list, inbox, table browser); an editor, a timeline scrubber
or a graph don't without new components. The whole tree is sent on every change, which is fine for forms
and a risk for a table of many rows on each keystroke.

A gain beyond rendering: `textOf(drawing)` gives any drawing as text, and events are paths. So a CLI, a
test or an agent can read and drive any panel written this way (G4) with no extra work per panel.

Gives N: UI in a snippet, drawn by the page. Gives P: one way to show UI in app, gallery and panels.
Risks: freezing a young protocol; the kit's 57 components become a compatibility surface.
Requires: D5. Enables: D1, G1 tier 2, G4. Size: M for points 1–3 and a frame; L if the catalog is opened.

### D5 UI kit placement

| Option | Takes | Consequence |
| --- | --- | --- |
| stays an example | nothing | only a playground living inside `examples/hosted-app` may use it; no tier-2 plug-ins; conflicts with D4 and F4 |
| a package | a home outside `examples/` (the ORM's D1 named `packages/`), a workspace entry, layer rules, an npm name for the renderer, a Git address for the Ista package | the playground, templates and libraries can link it; M |
| std | the kit as `/std/ui` | the renderer can't be std (std has no browser code); 57 generated components in std is a large frozen surface |
| **split** (added) | the contract to std (`Component`, `Node`, `mount`, `Action`, `Input`, `Output`: about 400 lines of Ista, beside `/std/reactives`, which is already there for views); components and renderer to a package | the seam is one std module any library can target without choosing a kit; M+ |

The split follows "contracts carry meaning": the contract says what a drawing and an event are; a kit
says which components exist. It also lets a second kit exist later without a second protocol.

## 3. G: plug-in model

### G1 Tiers, with the ORM contributing a table browser at each

| Tier | What the ORM ships | What the playground must have |
| --- | --- | --- |
| 1 derived | no UI. Its `@Table` structs and `Schema` are data; plus a function paging a table by name | a generic panel: any start's parameters as a form, an `Array<struct>` result as a table |
| 2 drawing | an Ista view, `tableBrowser`, built from the kit's `table`, `pagination`, `singleSelect`, with `query(rowsOf, …)`; and a function showing it | D4, D5, a list of contributed panels, `DrawingView` |
| 3 module | a JavaScript module `mount(element, session) -> dispose`, such as a SQL console with its own editor | a session client (A3, G4), a place to load modules from, a trust rule |
| 4 frame | its own page (a "studio") at a URL | a frame, and the session protocol over `postMessage` |

Tier 1 for the ORM is blocked by three things outside my axis (examples-and-website §2.4, code-first-discovery Q1, Q7; not re-run):
exporting `schema` fails on `TableColumn.default: Json`; no query pages a table known only at run time; and
schemas lose field order and declared types. Tier 1 is the cheapest tier for a library author and the most
expensive in toolchain fixes.

Tier 2 details, since it is the test of D4:

- The panel must run **inside the app's program**, to reach the app's `schema` constant and its `db` extern.
  So the app names it. A closure can't be registered (a registered function needs a start key), so the app
  writes a top-level function:

  ```ista
  ista async fn database(viewer: Viewer): await orm.browse(schema, viewer)
  ```

- `orm.browse` is `show(view: tableBrowser, serves: [serve(rowsOf), …])`. That is exactly an appkit page.
- The ORM then links the kit. To keep UI out of every ORM user's links, the panel can be a second package
  (`orm-dev`); unused modules aren't compiled in either way.

Tier 3 and 4 trust: a module runs in the page's origin with full access (prior-art says the TypeScript
playground works so; unverified). On a local dev server that is the developer's own code. On the public
website it must not load from a shared URL. So tiers 1 and 2 are the only ones safe to share by link.

Gives N: tier 1 only (forms for externs, tables for results), unseen as "plug-ins".
Gives P: tiers 1–2 cover data, inbox and admin panels in Ista; tier 3 covers what the kit can't draw.
Risks: four tiers are four ways to solve one problem. Each needs a reason to exist: 1 costs the author
nothing, 2 is safe and inspectable, 3 is unrestricted, 4 is isolated. I'd defer 4 until a case needs it.
Size: tier 1 M (with the fixes), tier 2 S after D4 and D5, tier 3 M (needs the session protocol), tier 4 M.

### G2 Contribution

| How a panel is declared | Works today | Limit |
| --- | --- | --- |
| a page in the app's registration (`App.pages`, or a new `App.tools`) | yes | run-time registration, so nothing is known until the app starts (the 2026-12-19 decision) |
| a typed constant, `const database = Panel{title: "Database", run: database}`, found by type | export by name works; by type needs `exportedConstants` extended (C3) | the constant's module must be compiled in |
| a manifest field, `Package.panels` in `/std/package` | no; a small addition beside `Program.hosts`, the precedent for naming a JavaScript file from a manifest | can't bind app values such as `schema`; right for tiers 3 and 4 only |
| a library rule, "for each constant of type `Schema`, offer `browse`" | no; the tool would write the shim | implicit; needs checker access |

The first two are the same idea at two discovery mechanisms, so the choice follows axis C. Tiers 3 and 4
name files or URLs, which fits the manifest. So G2 is likely two homes: Ista values for tier 2, the
manifest for tiers 3–4. That is acceptable only if each tier has exactly one.

### G3 Built-ins as plug-ins

| Option | For | Against |
| --- | --- | --- |
| every built-in is a plug-in, loaded like a third party's | proves the contract; nothing private | the contract and its loading must be right before anything shows; slowest start |
| fixed core, extension points at the edges | fastest | built-ins use what plug-ins can't: a double standard that grows |
| **middle** (added): built-ins are tier-3 modules compiled into the page, allowed to import only the session client | the contract is proven by lint (`dependency-layers.mjs`, as layers are today), with no dynamic loading yet | the session client must exist first (A3) |

Could built-in panels be tier 2, written in Ista? The await list, inbox and data panels are forms and
lists, so yes in shape. But an Ista panel needs a program to run in: a prebuilt "playground program" beside
the user's, whose externs are the session's calls. That is real dogfooding and a second moving part when
debugging. I'd try it on one panel (the inbox) before making it the rule. The editor and the timeline
can't be tier 2 (§2, D4).

## 4. How small the first plug-in contract can be

1. **Nothing.** A library's public starts appear in the generic starts panel with derived forms and tables.
   The ORM adds `tables()` and `rows(table, page)`. No title, no grouping, no layout.
2. **One existing type.** A panel is an appkit `Page`: a title and a function that shows a view. The
   contract is `Page` plus the drawing session, both already written. New code: a place the app lists dev
   pages, and the playground showing them apart from the app's own pages.
3. **One new function signature**, `mount(element, session) -> dispose`, for what a drawing can't express.

Level 2 is the smallest that is visibly a plug-in, and it costs D4 and D5 only. Level 3 should be
written down at the same time, since built-ins need it (G3 middle), but opened to third parties later.

## 5. Across axes

| Idea | Requires | Enables | Conflicts |
| --- | --- | --- | --- |
| D1 | D5; A5a for tool-written wrappers; B1 for answers | D2, B7 | none |
| D2 | D1; C2's interface change or a module role | B7, H3 | none |
| D3 | E4, E5, C | E1 (inbox per seat) | none |
| D4 | D5 | D1 in the browser page, G1 tier 2, G4, F1's panel | D5 "stays an example" |
| D5 package or split | a home outside `examples/` | D4, F4, H3 | the ORM D1 ruling "an example imports nothing of another" stays true, but its "for now" ends |
| G1 tier 1 | the `Json` export fix, schema order and types, F1's untyped paging | B1's forms | none |
| G1 tier 2 | D4, D5 | F4 as a plug-in | none |
| G1 tiers 3–4 | A3 or G4 | G3 | A1 on the public site, by trust |
| G2 | C (same mechanism as processes and views) | F4 | C5 if panels must be known before the app runs |
| G3 middle | A3 | G4 | none |

## 6. Ideas I would add

- **Host as the view's parent** (§1). It is the mechanism under D1 and should be named in the design:
  the gallery speaks `Up` and `Down`, nothing new.
- **A preview is a test.** One declaration serves the gallery and `ista test`; an interaction recorded in
  the gallery is written out as `mount` and `input` calls (B7).
- **Props form in Ista.** `formOf<S>(state)` built with `for K in keyof(S)`, as the ORM's `tableOf<R>()`
  is. It keeps field order and declared types, which the JSON Schema loses, with no interface change. The
  wrapper would mount the form beside the view. It works only for types known in the build, which the
  wrapper is. It would also give one form renderer where the repo is heading for three (kit, FormBuilder,
  a schema form in the playground).
- **A generated gallery app.** hosted-app's `kitchen` is already a gallery written as an ordinary app.
  A dev app whose pages are the previews needs no gallery page at all: the platform shell lists them. It
  has no props form and no event log. S; a first step.
- **A drawing inspector.** Pick a node in a rendered view to see its path, component, props and the
  events sent to it. Source positions aren't in a drawing; a dev-only emit option could add them.
- **A trust rule for tiers** (§3): which tiers a shared link may carry.
- **A kit version in the session** (§2, D4 point 3).

## 7. Combinations

- **Smallest useful (P first):** D1(a) + D2 by module suffix + D5 package + D4 points 1 and 3 + tier 2 as
  `Page` + G3 middle. No language change, one interface change at most.
- **Ista-first:** D5 split with the contract in std + the live transport (`serve`) + props form in Ista +
  one built-in panel in Ista. More work, one UI way for N and P, and it retires `Part` and the timer's externs.
- **Fastest to see:** the playground inside hosted-app, kit left an example, the generated gallery app.
  It defers D5 and blocks third-party panels, so it is a spike, not a base.

## 8. Questions for the human

1. **Where do previews live?** Hand-written wrappers in ordinary modules; a dev-only `*.preview.ista`
   role; inside test modules; or written by the tool with no declarations.
2. **Where does the kit go?** Stays an example; one package; contract in std with the components in a package.
3. **Is the catalog closed in the first version?** Closed (only the kit's components); or open to
   third-party components, which makes tier 3 part of tier 2.
4. **Does the catalog's source stay zod-first?** Keep the generator; or make Ista the source and derive the
   renderer's types from the interface.
5. **How does the kit lose `Viewer`?** Identity as a type parameter; or `calls` and `query` move to appkit.
6. **Should a live program show UI through the same seam** (the `serve` transport), replacing the docs'
   `Part` and DOM externs? Yes; or keep the docs' small hand-made screens for teaching.
7. **Which tiers ship first, and which may a shared link carry?** 1 and 2 only; 1–3 locally and 1–2 on the
   site; all four.
8. **Is a panel a `Page`, or its own type?** Reuse `Page` (appkit becomes part of the seam for P); a new
   `Panel` in the contract (works without appkit).
9. **How are built-ins held to the contract?** Loaded as plug-ins; free; or compiled in and limited by lint.
10. **Does the ORM link the kit, or does a second package hold its panel?**
11. **React or Preact on the website for the renderer?** A frame with React; `preact/compat`; move the site.

## 9. Requirements on the page (for the designer)

Views:
- A list of every preview, grouped by view, each with its name and where it is declared; open it in the editor.
- One preview shown alone, at a chosen width, in light and dark.
- Its props visible and editable; a change redraws without losing what was typed in the view.
- A reset that returns the view to its first state.
- A log of what the view did, in order: responded (with the value), called (function, argument), asked
  (function, argument), dismissed, toasts. Each entry can be copied.
- For each query or call the view makes: answer by hand in a typed form, fail it, leave it loading, or
  pass it to the running app. The choice is remembered per preview.
- A view that responded is visibly finished, with what it responded, and can be started again.
- A modal the view opens is shown over it, as in the app.
- When the code doesn't compile, the last good drawing stays, marked stale, with the error.
- An unknown component is shown as a named placeholder, not a blank page.

As a user:
- Who the page is acting as is always visible; switching is one action.
- Two or more people side by side, each with their own pages, To do and Following.
- For any view on screen: which process shows it and to whom.

Panels from libraries:
- A place listing panels that the app or its libraries contribute, apart from the app's own pages, each
  naming the package it comes from.
- A panel that fails shows its error in its own area; the rest of the page keeps working.
- Panels that run third-party page code are marked as such, and are never loaded from a shared link without asking.
- What every panel shows can be read as text, for copying and for tools.

## 10. Not checked

- The React renderer on the probe's drawings, and the kit inside a frame or under `preact/compat`.
- Whether a module role beside the test module's is as small as it looks; I read `compile.ts` only.
- The ORM's untyped paging and the `Json` export failure: taken from the research, not re-run.
- Seats side by side in one real browser page; only the tests' in-process browsers were read.
