---
description: evaluation of the playground's code-first discovery ideas (axis C, C1–C7 of ideas.md) — each mechanism rewritten on slices of examples/hosted-app and examples/orm, what the build interface must carry, computed, private, library and non-compiling cases, and what reopening the 2026-12-19 self-registration decision would mean; read before choosing how the playground learns what a process, view, role or table is
status: active
last_updated: 2026-12-29
tags: [playground, evaluation, discovery, interface, annotations, registration]
---

# Evaluation: code-first discovery (axis C)

Paths are from the repo root. **Probe** marks what I ran at HEAD `0960a86ece` with the built CLI
(`dist/cli/main.js build … --interface … --const …`) on small programs in a scratch folder and on
`examples/orm/shop`. Where `research/code-first-discovery.md` and the code differ, the code is
given. Ista excerpts marked *proposed* do not compile today.

## 0. Findings that decide most of the axis

1. **A manifest has two readers, and only C1 and C5 serve both.** The tool reads it to list things;
   the app library reads it at run time to do things (`appkit.run` spawns the page it holds,
   `Schema.of` checks references, migrations walk the tables). Annotations on functions (C2) and
   scattered constants (C3) are readable by the tool only: Ista code cannot enumerate "every
   function carrying `@Page`" or "every constant of type `Page`" (§5.5: "There is no other
   reflection"). So C2 and C3 either add a second list for the run time (two homes for one rule),
   or move starting to the host, by key from the manifest, which reverses messaging-design.md §0,
   or need a new compile-time enumeration in the language (section 9, M1).
2. **The ORM already uses three styles at once, each for its own reader**: `@Table` on the row
   struct (the declaration), `const customers = tableOf<Customer>()` (what statements name),
   `const schema = Schema.of([...])` (what the database and migrations need whole). Nothing needs
   to change there except a bug: the schema cannot be exported.
3. **A platform studio that runs the whole app is already a host of the app's contract**, so it
   receives the run-time registration (C5) for free. Static discovery is then needed only for what
   must be known before or without a run: the list while the code is broken, navigation to source,
   views (never registered), tables.
4. **Views are in no mechanism today.** A view is `sendable fn(P) using ViewSetup -> Node<E>`
   (`examples/hosted-app/uikit/kit/mount.ista:19`): it needs a context no host gives and returns a
   value with no JSON form, so it is no start, and an exported constant holding it is refused.
   Every mechanism needs a startable wrapper or a checker-side reading for views.
5. **Computed registration works statically** as long as it is computed at compile time (probe).
   Registration that depends on a host value cannot be a constant at all (error 5971); only C5
   sees it.

### Probes run

| Probe | Result |
| --- | --- |
| `const app = App{title, pages: pagesOf(beta)}`, `pagesOf` a function with an `if` on a constant | exported; both pages present with start keys; every computed part's location is the call site, not where the page is written |
| `const services = many()` (a comprehension), `const picked = services.filter {…}` | both exported, filtered correctly |
| `const pages = if beta: […] else: []`, `beta` an `extern` | error 5971, "the build runs no … host's extern" |
| `@Process{"…"}` on a startable `ista async fn` | absent from the interface; `InterfaceStart` has no `annotations` |
| `@Label{…}` on an exported constant | present in `constants[k].annotations` |
| `enum Role { Employees, @Label{"HR"} Hr }` | error 5903 from `ista check`; `ista build` of a program not using the enum says nothing |
| `--const _private` (underscore-named constant holding `_hidden`) | exported, `_hidden` listed as a start |
| constant holding a function whose result has no JSON form | "a function in an exported constant needs a start key" |
| `const direct = Preview{title, sample: Props{…}, show: ista async fn(p: Props) -> String: card(p).text}` | exported; the lambda is the start `/pkg/main.direct.show(/pkg/main.Props)`, the sample its JSON |
| the same built by a helper `previewOf(title, view, sample)` returning the lambda | error 5973, "A value the build computes can't hold a lambda its run made" |
| a type error in a function, whole build with `--const a` | no module, no interface |
| the same with `--start home --const a` (the broken function unused) | interface written |
| `examples/orm/shop`, `--const schema --const customers` | refused: "this part needs a JSON form, which a union has only as an optional or as literals" (research Q1 confirmed) |

## 1. The slices, as they are today

hosted-app `leave` (`examples/hosted-app/ista/leave/app.ista`): one value, built inside `init`,
handed to `appkit.run`, which registers it through four contract externs and then serves it.

```ista
ista async fn init():
  const app = App:
    title: "Leave"
    roles: [Role.Employees: "Employees", Role.Approvers: "Approvers", Role.Hr: "HR"]
    pages:
      leave: Page{title: "Leave", who: Roles([Role.Employees]), run: home}
    services:
      requestLeave: Service{title: "Request leave", description: "…", who: Roles([Role.Employees]), run: requestLeave}
    schedules:
      yearlyReset: Schedule{when: yearlyResetWhen, run: yearlyReset}
  await run(app)
```

ORM shop (`examples/orm/shop/schema.ista`):

```ista
@Table{"customers"}
struct Customer:
  @PrimaryKey
  @Generated
  id: Int
  @Unique
  email: String

const customers = tableOf<Customer>()
const schema = Schema.of([customers, products, orders, orderLines])
```

## 2. C1 Central registration constant

### In code

```ista
# leave/app.ista — the literal moves out of `init`, unchanged otherwise
const app = App:
  title: "Leave"
  roles: [Role.Employees: "Employees", Role.Approvers: "Approvers", Role.Hr: "HR"]
  pages:
    leave: Page{title: "Leave", who: Roles([Role.Employees]), run: home}
  …

ista async fn init():
  await run(app)
```

The ORM needs no rewrite: `schema` is this constant already.

### What it takes

- Toolchain: nothing for hosted-app. `--const app` exists (`src/cli/commands/build.ts`,
  `exportedConstants` in `src/compiler/lowering/synthesized/boundary/program-interface/description.ts`).
- hosted-app: one move per app (`leave`, `kitchen`, `showcase`, the two test apps). `roles:
  Map<Role, String>` needs a text key to cross as JSON: either `toString` for `Role`, or `roles`
  becomes an array of `{role, title}` (simpler, and keeps the declared order, which a map of JSON
  keys loses).
- ORM: fix Q1 in `constant-export.ts` (the `member` case asks whether a union tells its members
  apart before looking for a codec, so a `Json`-typed part is refused though `Json` has one).
  Without it neither `schema` nor any `tableOf` constant can be exported.
- The constant's name must be known to the tool. Options: a convention (`app`, `schema` in the
  entry module); a name given by the library's plug-in manifest (G2); or by type (C3's mechanism).
- Views: not in `App` (they are shown by processes, `ask(view: approval, …)`), so C1 lists none.

### Each audience

- N: nothing. A newcomer's snippet has no `App`; requiring one is ceremony.
- P: complete and typed by the library: titles, roles, audience, schedules, callable keys, a
  source location per part, and the same value the run time uses, so the list cannot drift from
  the app.

### Cases

- Computed or conditional: works when compile-time (probe). Locations of computed parts collapse
  to the call site, so "open in editor" lands on `pagesOf(beta)`, not on the page. Host-dependent
  registration is impossible (5971).
- Private: a `_`-named constant is exported if named (probe). The functions it holds are starts
  whatever their names.
- Library: `ownItems` covers linked packages, so `--const /lib/…` names a library's constant too.
- Not compiling: no interface on any error in used code. With no `--start`, every start is kept,
  so all code is "used" and any error anywhere blocks the manifest. A discovery build that keeps
  only what the constants hold would tolerate errors elsewhere (probe with `--start`); today there
  is no way to say "no starts but the constants'" (`starts: undefined` means all). A small option.

### Risks

- Central file: every new page touches `app.ista`. That is already so.
- A second registration constant in a library (tables in one, pages in another) needs one name
  each; the tool must be told all of them.

### Relations

- Requires C7. Enables E5 (roles in the constant), F1 (schema), D2 if previews join the constant.
- Compatible with C5 kept as is: the same value is read statically and registered at run time.

### Size

S. One move per app, the roles shape, Q1, a "constants only" start option, exporting the interface
type.

## 3. C2 Annotation per thing

### In code (*proposed* where marked)

```ista
# leave/request/home.ista
@Page{title: "Leave", who: Roles([Role.Employees])}
ista async fn home(viewer: Viewer):
  await requestPage(viewer, homeView)

# leave/request/request-card.ista
@Service{title: "Request leave", description: "…", who: Roles([Role.Employees])}
ista async fn requestLeave(viewer: Viewer): …

# leave/balances/balances.ista
@Scheduled{yearlyResetWhen}
ista async fn yearlyReset(at: Time): …

# leave/roles.ista — proposed: annotations on variants (refused today, 5903)
enum Role:
  @Title{"Employees"} Employees
  @Title{"Approvers"} Approvers
  @Title{"HR"} Hr

# leave/request/views.ista — declarable today, readable by nothing
@View{"Approval"}
fn approval(p: ApprovalProps): …
```

The ORM's tables are this style today and stay as they are.

### What it takes

- **Starts' annotations** (toolchain, no language change): `annotations` on `start` in
  `src/definition/formats/interface.ts` (format version 1 → 2); `describedStart` in
  `description.ts` describes them as `hostExternOf` does an extern's
  (`checker.annotations.of(module, declaration, functionPlace(declaration))` through
  `describedAnnotations`); a lambda start has none. Spec §17.3; tests in
  `src/cli/program-interface-annotations.test.ts`.
- **Variants** (language change): a `variant` place in `placements.any`
  (`src/compiler/checker/rules/annotations/placements.ts`) and `AnnotationPlace`; the interface's
  `variants` record gains each variant's own annotations beside its fields'; spec §5.5 and §5.3.
  Reading them in Ista (`annotation<A, E, V>`) needs a variant loop, which the language lacks; the
  tool-only half is enough for discovery.
- **Unreferenced declarations** (Q6): the interface describes annotations only of types a start,
  extern or exported constant mentions, so `@Table` on a struct no start takes, and the annotated
  `Role` enum (no start of `leave` mentions `Role`), vanish silently. Needs a rule that lists a
  declaration because of its annotation (section 9, M1).
- **Views**: not starts, so they need the same rule plus a way to run one (D1).
- **The run time**: `appkit.run` cannot find `@Page` functions. See finding 1. Either the platform
  starts pages by key from the interface (reverses §0: `ToApp`, `_register`, `addPage`,
  `addService`, `addRole` go; the host reads the interface per app), or `init` keeps a list beside
  the annotations (a double standard), or the language gains enumeration (M1).

### Each audience

- N: good for one thing: a doc snippet marks its entry `@Process{"Order"}` and the page shows it by
  title. But `main` and "every public start" need no marker.
- P: local (title beside the code, a rename moves it), one edit per new page. Loses the single
  place where the app is read as a whole, and schedule or page order.

### Cases

- Computed or conditional: an annotation's value is a constant expression, so a title can be
  computed; whether a function is a page cannot be conditional at all.
- Private and library: every annotated function of every linked package would be listed
  (`ownItems`); the tool filters by key prefix (`/pkg` or `/lib`) and by `_`. A library's own
  annotated helpers showing up in an app's list is the default failure.
- Not compiling: as C1, but worse: with no named root, the discovery build must keep every start
  to find the annotated ones, so any error blocks it, unless annotated functions become the build's
  roots (M1).

### Risks

- A page added and forgotten in `init`'s list (if a list is kept) runs nowhere, silently.
- Two annotations on one function, or `@Page` on a function of the wrong shape: the library can't
  check it (an annotation doesn't see its target's type); only the tool can, late.

### Relations

- Requires C7, and M1 to be sound. E5 by annotated enum needs the variant change. Pulls toward the
  platform starting by key, so it conflicts with §0 as it stands.

### Size

M for tool-only reading (starts' annotations S, variants M, listing unreferenced declarations M).
L if the run time must enumerate them (a reflection feature).

## 4. C3 Typed constant per thing

### In code

```ista
# leave/request/home.ista — works today when named by --const
const leavePage = Page{title: "Leave", who: Roles([Role.Employees]), run: home}

# leave/request/request-card.ista
const requestLeaveService = Service:
  title: "Request leave"
  description: "…"
  who: Roles([Role.Employees])
  run: requestLeave

# leave/request/views.ista — a view's preview; the literal lambda is a start (probe)
const approvalPreview = Preview:
  title: "Approval"
  sample: ApprovalProps{requester: "Ada", request: sampleRequest}
  show: ista async fn(p: ApprovalProps): await preview(approval, p)

# leave/app.ista — the run time still needs them together
ista async fn init():
  await run(App{title: "Leave", roles: …, pages: struct{leave: leavePage, team: teamPage}, …})
```

ORM: `const customers = tableOf<Customer>()` is this style already; a tool listing constants of
type `TableOf<_>` finds every table without `schema`.

### What it takes

- **Constants by type**: `exportedConstants` matches by name. Add a second selector: by the
  constant's declared type (`describe: { constants, constantsOf: ['/lib/appkit/app/app.Page'] }`,
  `--const-of <type>`), or, better, by a marker on the type (M1), so the tool needs no list of
  type names. Same file, small.
- **Q1**, for `TableOf`.
- **Views**: `Preview` and `preview` in the kit (D1, D2). A helper cannot build the wrapper (5973),
  so each preview writes its lambda; one line, but boilerplate the kit can't remove without a
  language change (a compile-time-made closure over top-level functions being a start).
- The run time: as C2. `App{pages: struct{leave: leavePage}}` is a central list again, shorter but
  still a second home for "what is a page".

### Each audience

- N: little. Typed constants are more to learn than an annotation.
- P: local like an annotation, but typed and checked by the library (wrong function shape is a
  type error at the constant), computed like any value, and usable by Ista code that imports it.
  The only style that gives views a sample and a runnable wrapper today.

### Cases

- Computed or conditional: a constant is any compile-time value (`if beta: Page{…} else: none`
  works as an optional). A list computed by a function is one constant holding many.
- Private: a tool listing by type must decide on `_` constants (suggest: skipped, as `_` means
  module-private everywhere else).
- Library: a library's own constants of the type are found too; filter by package.
- Not compiling: constants by type become the roots, so only code they reach must compile. The
  best of the static mechanisms here.

### Risks

- A constant nobody passes to `run` is listed by the tool and served by nobody (the mirror of C2's
  risk). Avoided only if the platform starts by key.

### Relations

- Requires C7. Enables D2 directly (a preview is a typed constant), F1 without `schema`.
- Same pull as C2 toward the platform starting by key.

### Size

S–M. By-type selection S, Q1 S, the kit's `Preview` M (it is D1's work).

## 5. C4 Traits or marker types

### In code

```ista
# a marker type in the signature: works today, pages and services already take `Viewer`
ista async fn home(viewer: Viewer): …

# a trait: the thing must become a type (*what it would force*)
struct LeavePage implements PageOf:
  fn title(self) -> String: "Leave"
  ista async fn run(self, viewer: Viewer): …

# ORM, today, inside the registration: tables of different row types held as one
fn Schema.of(tables: Array<any(AnyTable)>) -> Schema
```

### What it takes

- Marker types: nothing. A host filters `starts` by a parameter's `KeyType`. It cannot tell a page
  from a service (both are `ista async fn(Viewer)`), carries no title, and catches helpers of the
  same shape (15 of `leave`'s 41 starts are the app's own; many take `Viewer`).
- Traits: conformance is structural (§8.2, "removing [`implements`] changes no program's
  meaning"), so a tool reading `implements` gives it a meaning the language denies, and a trait
  speaks of types, never functions. Sound use needs nominal traits (a change at the root of §8) or
  an `implementors` section in the interface computed by `fitOf` over every own type (accidental
  matches included).

### Each audience

- N: none. P: a familiar look from other languages, at the price of turning functions into
  structs.

### Cases

- Computed: no. Private, library: every conforming type is found, wanted or not.
- Not compiling: as C2.

### Relations

- Useful under C1 and C3 only: `any(AnyTable)` in a registration, where the interface's `held`
  already names each part's type.

### Size

L as a discovery mechanism, and it fights §8.2. S (nothing) as a helper inside C1.

## 6. C5 Run-time self-registration (the decision in force)

### In code

Today's code, section 1. Registration is `appkit`'s `_register`:

```ista
fn _register<…>(app: App<R, P, S, D>):
  setAppMetadata(app.title, app.summary)
  for (role, title) in app.roles: addRole(role, title)
  for name, page in ...app.pages: addPage(name, page.title, _listedTo(page.who))
```

The ORM has no registration: nothing tells a host its tables. In this style it would gain an
extern (`extern fn hasTable(shape: TableShape)`) called where the database is opened.

### What it takes

- The playground starts `init` with the contract's externs bound to a recorder, and reads what was
  called. The four externs are synchronous and return nothing, so B8 doesn't apply.
- The recorder is contract-specific TypeScript: one per platform library (a tier-3 plug-in, G1).
  A generic one is possible with no language change: extern annotations are already in the
  interface, so a contract marks its registration externs (section 9, M2) and any call to one is
  a manifest row typed by the extern's parameter schemas.
- If the studio runs the whole app (D3) it binds the full contract anyway (`send`, `runAt`,
  `receive`, people, tables), and this costs nothing more.
- Views and tables are not registered, so they need something else in any case.

### Each audience

- N: nothing to learn, and nothing to see: a snippet registers nothing.
- P: exactly what the platform will see, including registration that depends on host values.

### Cases

- Computed or conditional: everything, host-dependent too. The only mechanism that does.
- Private and library: irrelevant; only what is registered is listed.
- Not compiling: nothing until the whole program builds and `init` runs. No list while typing an
  error; no source locations (a call has an argument, not a position; the interface's `locations`
  are lost).
- `init` may do other work before registering (open a database, run migrations), which the
  recorder must answer or stub.

### Risks

- The list is a side effect of a run: it is stale after an edit until the app restarts, and "an
  `init` keeps the code it started with" (§0), so every edit means a wipe and a re-run.

### Relations

- Fits D3 and E1 (tasks are dynamic and come by extern calls whatever else is chosen).
- Conflicts with nothing; adds nothing to F1, D1.

### Size

S if the studio is a contract host already; M for a recorder alone, per contract; S–M for M2.

## 7. C6 Conventions

### In code

```
leave/pages/home.ista        ista async fn home(viewer: Viewer)      # a page, by its folder
leave/services/request.ista  ista async fn requestLeave(…)           # a service
leave/views/approval.ista    fn approval(p: ApprovalProps)           # a view
shop/tables/customer.ista    struct Customer                         # a table
```

### What it takes

- Nothing in the toolchain: a start's key holds its module path. Views are not starts, so the view
  folder is read from the file tree only.
- hosted-app would be re-foldered by kind, against the repo's own rule ("folders are by feature").

### Each audience

- N: this is the right default, in its smallest form: `main`, then every start of the open file
  whose name has no `_`, each with a form from its parameter schemas. No marker to learn.
- P: no titles, audiences or roles; unchecked; a move or a rename changes what a thing is.

### Cases

- Computed: no. Private: `_` is the convention. Library: by key prefix.
- Not compiling: file names survive anything, which is the one advantage.

### Size

S. Worth keeping only as N's default tier and as the private and library filter.

## 8. C7 Interface as the single manifest

### What it takes

- Export the type and the reader: a `./interface` entry in `package.json` `exports` for
  `ProgramInterface`, `InterfaceStart`, `interfaceFormat` (research Q3; today each host retypes the
  JSON).
- The dev server keeps the process: `compileProgram(program, root, { starts, describe })`
  in-process recheck for `leave` is about 1.5 s against 7 s for a cold CLI (research §5, not
  re-measured).
- Keep the last good interface, shown as stale with the diagnostics beside it.

### What the interface must carry, by mechanism

| Needed | For | Today |
| --- | --- | --- |
| exported constant's value, locations, held types | C1, C3 | yes |
| a `Json`-typed part in a constant | C1, C3 for the ORM | bug Q1 |
| constants selected by type or marker | C3 | no |
| "no starts but the constants'" | C1, C3 while code is broken | no |
| annotations of a start | C2 | no |
| annotations of a variant | C2 for roles | no, and refused by the checker |
| annotated declarations nothing mentions | C2 for tables, roles, views | no (Q6) |
| a non-startable function named as a thing | views, any style | refused |
| declared field order | forms and tables from any style | no, properties sorted (Q7) |
| a nested field's declared type (`Time`, `Decimal`) | forms | no, both `string` (Q7) |
| docstrings of starts | N's start list | no |
| package and privacy of a start | filtering | derivable from the key; add nothing |

Field order and nested types are needed whichever mechanism wins, since every list ends in a form
or a table.

### A project that does not compile

- Verified: any error in used code writes nothing. Three ways out, which combine:
  1. Last good interface, marked stale (S).
  2. Narrow roots: discovery builds keep only the registration constants' reach, so an error in
     unrelated code does not blank the list (S, the option above).
  3. A tolerant description: a listed thing whose own code is mistaken is written with its
     diagnostics instead of failing the whole document (`exportedConstants` throws
     `LoweredMistake` today). M–L, since lowering assumes checked code.
- The checker still answers while code is broken, so a second, checker-side manifest is possible
  (A5a). It would be a second home for "what is listed"; I would not build it unless 1 and 2 prove
  too coarse.

### Each audience

- N: invisible. P: one file a host, the CLI, tests and agents read alike (G4).

### Relations

- Required by C1–C4; optional under C5. Decides A5: with C7 the playground can live outside
  `src/` on exports only.

### Size

S for exports and last-good; M with field order and nested types; L with tolerant description.

## 9. Ideas missing from the list

- **M1 Listed by marker.** One well-known annotation in std, put on a struct by its library, says
  "tools list whatever carries or is this":

  ```ista
  # appkit, proposed
  @Listed
  struct Page<R> { title: String, who: Who<R> = Everyone, run: sendable ista async fn(Viewer) }

  # the ORM, proposed
  @Listed
  struct Table { name: String }
  ```

  The build then describes, with no `--const`: every top-level constant whose type is a `@Listed`
  struct (C3), and every declaration annotated with one (C2), unreferenced ones included, as a new
  `listed` section of the interface: per marker type, the items' kind, key, value and location.
  These items become the build's roots. It removes the name the tool must be told (C1), the
  by-type option (C3), Q6 (C2), and makes "constants only" the natural discovery build. `@Suite`
  is the same query hard-wired (`suitesOf`, `src/compiler/compile.ts`); it would reduce to this.
  Changes: `known` in `checked-annotation.ts`, `placements.ts`, a checker query "own items
  carrying or typed by a listed struct", `description.ts`, the interface format, spec §5.5 and
  §17.3. Size M. It does not give the run time an enumeration; a compile-time
  `listed<Page<Role>>() -> Array<…>` over the same query would, and is the one addition that makes
  C2 and C3 single-homed (L, and it widens "there is no other reflection").
- **M2 Marked registration externs.** For C5 without TypeScript per contract: the contract writes
  `@Registers{"page"}` on `addPage`; extern annotations are in the interface today, so a generic
  recorder turns each call into a manifest row. No language or format change. Size S–M.
- **M3 Docstrings and titles for N.** The start list of a newcomer's file shows each function's
  docstring; the interface carries it per start, or the page reads `describeModule`
  (`@istalang/ista/documentation`), which is exported already. Size S.
- **M4 Views by preview constant.** Not a new mechanism, but the only way a view is discoverable
  and runnable today is C3's `Preview{…, show: <literal lambda>}`. If views should be listed
  without one, the interface needs a section for non-startable functions by key and signature, and
  the kit a generic preview start taking the view's key (D1). The human should know the two are
  separate decisions.

## 10. The 2026-12-19 decision, and reopening it

`docs/work/done/hosted-app/messaging-design.md` §0 (amendment by the human): an app is one durable
process; its `init` runs `appkit.run(App{…})`; it registers through contract externs, data only;
the platform starts a page or service by a message (`ToApp`), never by key; "the build is a plain
whole build: no `--const`, no interface file". It superseded a design where the host read an `app`
constant. Costs it accepted: `init` keeps the code it started with, so stores are wiped on a new
build.

What it gives that static discovery does not: several apps installed side by side with no build
step between them and the platform; registration that can depend on the installation; no host code
that starts app functions.

Options:

- **R0 Keep it whole.** Discovery is C5. The playground is a contract host; the list appears when
  `init` has run. Nothing static: no list while broken, no locations, views and tables found some
  other way.
- **R1 Keep it, and lift the value.** `const app = App{…}` at top level, `init` runs `run(app)`.
  The platform is untouched and still learns by externs; the playground reads the same value from
  the interface. One home (the constant), two readings that cannot disagree. Departs from §0 only
  in that a dev build uses `--const` and an interface file. One line per app plus the roles shape.
- **R2 Reverse it.** The platform reads the interface; `addPage`, `addService`, `addRole`,
  `setAppMetadata` and `_register` go (about 4 externs and 10 lines of Ista, and their host side in
  `examples/hosted-app/platform/slots/registry.ts`); every app build needs `--interface`; dynamic
  registration is given up. Starting may stay a message. Needed if C2 or C3 is chosen without a
  central list, since only the host can then enumerate.

R1 is the smallest step that makes static discovery possible, and it does not close R2.

## 11. Combinations worth considering

- **Smallest sound set.** N: C6's default tier (starts of the file, `_` hidden, docstrings).
  P: C1 through R1, C7 with last-good and narrow roots, Q1 fixed, `schema` read for tables,
  previews as C3 constants for views. No language change. Sizes: S + S + M (the kit's preview).
- **Marker set.** M1 as the one rule; C1's constant is then just the largest `@Listed` value, C3's
  previews and the ORM's tables are found with no names told. The platform and §0 stay (R1). One
  toolchain change, M.
- **Local-first set.** C2 or C3 per thing, M1, R2. Reads best per file, costs the §0 reversal and
  either a host that enumerates or the `listed<T>()` reflection.
- **Static plus live.** Any static set for "what the code declares", C5 (through M2) for "what is
  registered now"; the page shows the first before a run and the second during one. Worth it only
  if dynamic registration is kept as a feature.

Not worth combining: C4 as a mechanism with anything; C6 for P.

## 12. Questions only the human can answer

1. **Is registration that depends on the installation a feature to keep?** Yes: C5 stays the
   truth, static discovery is a preview of it (R0 or R1). No: R2 becomes possible and the
   interface can be the only manifest.
2. **One place or beside the code?** One registration value per app (C1); a declaration beside
   each thing (C2 annotation, or C3 constant); both allowed (M1 lists either).
3. **If beside the code, who enumerates at run time?** The host, by key (R2); a list kept in
   `init` (a second home, not advised); a new compile-time `listed<T>()`.
4. **How does the tool know what to read?** A name convention (`app`, `schema`); names from the
   library's plug-in manifest (G2); a marker in the language (M1).
5. **Roles:** part of the registration value, as an ordered array (no language change); or
   annotations on enum variants (language change, §5.5).
6. **Views:** listed only when they have a preview constant (works today, one lambda each); or
   every view function listed (needs non-startable functions in the interface and a generic
   preview start).
7. **A newcomer's file:** every public start is offered with a form (no marker); or only `main`
   and what is marked.
8. **Libraries' and private things:** hidden by default with a switch, or always shown. This
   decides whether Q4 (private functions are starts) is fixed in the build or filtered in the page.
9. **While the code does not compile:** the last good list marked stale is enough; or a tolerant
   interface is wanted (M–L).

## 13. What the page must make visible and doable (for the UX designer)

- A list of what the app declares, grouped by kind (processes or services, pages, schedules,
  views, roles, tables), each with its title, its description where it has one, who it is listed
  to, and a way to open where it is written.
- Each kind comes from a library, not from the playground: a kind the page has never heard of
  still appears, with a name and its fields shown generically.
- Start a process or open a page from the list, with a form made from its parameters, choosing who
  does it.
- For a newcomer's file with no registration: the startable functions of the file, `main` first,
  with their documentation; no empty "app" panel.
- Private and library things hidden by default, with a way to show them and a mark saying which
  they are.
- When the code does not compile: the last list stays, visibly stale, with the errors and what
  could not be read; a thing whose own code is broken is marked, not removed.
- When the list is known only by running (C5): say that it shows what the running app registered,
  when, and that it needs a restart to change.
- If static and live lists both exist: a thing declared but not registered, or registered but not
  declared, is told apart.
- A computed entry (made by a function or a condition) is shown like any other; opening its source
  goes to where it is computed, and the page must not promise a precise position there.
- A view appears with its samples, each openable alone; a view without a sample is either absent
  or shown as "no preview", by the answer to question 6.
- A table appears with its columns in declared order, keys, references to other tables as links.
- A role appears with its title and what is listed to it; choosing a role filters the list.
- Why something is missing must be answerable: not marked, private, in a library, broken, or not
  yet registered.

## 14. Not checked

- The research's probe of hosted-app `leave` with `App` as a top-level constant was not re-run; I
  ran the same shapes on small programs.
- Timings are the research's.
- Whether `@Listed` items as build roots interact badly with `UsedCode` and unused-code warnings.
- M2's generic recorder against generic externs (`addRole<R: Encodable>`), whose keys are per
  instance.
