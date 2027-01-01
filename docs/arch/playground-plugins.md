---
description: what a playground plug-in is — a host module's `playground` export, the host half it connects (`Base`), the panels it lists and the `session` each gets, what a panel may import, the three surfaces a stand-in is tested on and how a panel reaches the page; read before writing or changing a plug-in, a panel, the kit's entry or how panels are loaded
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-12-31
last_updated: 2027-01-01
tags: [playground, plug-ins, host-modules, panels, kit]
---

# A playground's plug-ins

A program reaches its world only through external calls, and a host module implements them (spec
§17.3). **A plug-in is a host module that also exports a playground part:** the interface a real
backend implements, made controllable and observable by a person. Which playground a project gets
is decided by nothing but the host modules its program lists; no manifest setting names one. How
the session, the runner and the page fit around it: `docs/arch/playground.md`.

This is a public contract: its types are `PlaygroundPart` and `Base`
(`src/playground/runner/stand-ins/stand-in.ts`), `PageSession`, `PanelSession` and `PanelReport`
(`src/playground/page/panels/panel-session.ts`) and `PanelModule` (`playground/kit/panel.ts`). The repo's
real plug-in is the ORM's (`examples/orm/library/host/playground/`); the fixture every test of the
base shares is `src/playground/testing/fixture/`.

## Rules

- **One way to implement an external call:** a host module. A playground adds a face to one.
- **The base names no platform concept:** no roles, views, inboxes, tables or "app" in its
  protocols or its texts. Such features are plug-ins of the platform or library they belong to,
  and the page groups panels by the package of their host file, never by "platform".
- **Nothing is answered silently:** every call says who answered it, a stand-in, a real service or
  the person (`Answerer`, `src/playground/protocol/page-events.ts`).
- **A plug-in sees neither shell:** its host half runs in the runner, its panels in the page,
  under `ista dev` and in a web page alike.

## The export

```ts
export default { '/pkg/running/externs.execute': (connection, sql, parameters) => … };

export const playground = {
  id: 'database',
  summary: 'A scratch database, emptied at every clean start.',
  connect(base) { … },                 // the host half
  // place: where the page draws it (below); page: its module's address. Both are required.
  panels: [{ id: 'database', title: 'Database', place: { at: 'side', icon: 'database' }, page }],
};
```

- A host module with the export is a **stand-in**; one without is a **real service**. Every other
  run (`ista run`, a test, a standalone build) ignores the export: `connect` is never called.
- All but `id` is optional. A module with no external calls may export a part that only discovers
  and displays; one with no panels shows only in the calls it answers. Several panels share the
  one host half and its published state.
- A panel's `page` is its module's address, relative to the host module's and resolved against it
  (`standInOf`), so whoever shows it needs no path of the project's. A part made by a module
  shared between host files takes the page from each host file: a path is written in the file it
  is relative to.
- An extern that returns a `Result` gives one built by `successOf` or `failureOf`
  (`@istalang/ista/host`), and reads one with `isSuccess`: no module spells a variant's name.
- The package and version a panel is "from" are those of its host file, read by the base.
- A part that is no part, two stand-ins of one id and a `connect` that throws each **refuse every
  start**, worded with the host; trying again is a new runner.
- **A runner loads each host module anew,** so a stand-in keeps its state in its module and is
  clean at every clean start, with no reset of its own.

## The host half

`connect(base)` is called once, before the program starts. `Base`:

| Member | Meaning |
| --- | --- |
| `publish(state)` | its observable state, for its panels |
| `publishes(read)` | gives a function that publishes what `read` gives, awaited, each time it is called: one reading at a time, the last asking always read; `undefined` leaves what was published |
| `hears({ asked, settled })` | tells of every call of its own externs: as it is asked, and what its module gave with the milliseconds it took |
| `commands(handler)` | what a person asks of it in a panel; the handler's result, awaited, is the command's answer |
| `hold(call)` | leaves an asynchronous call pending until the person answers it: the extern returns what this gives |
| `describe(call, { title, result, answeredBy, listed, failed, noun, panel })` | how one of its calls reads, in its own words: `listed` says where it is listed (`calls`, the default; `logs`, a line among what the program logged, in the run's one order; `nowhere`, its plumbing, which is no stop either), `failed` that it failed in the stand-in's terms where the program got a value, `noun` names such a call ("statement"), `panel` is the panel of its own that Calls leads to |
| `needsPerson(open)` | something of its own waits for the person, so play holds the clock |
| `app.start`, `app.call` | start a function by its key; call into a running context, its result awaited |
| `manifest` | the build's interface |
| `scratch` | gives a folder of its own to keep files in; undefined where there is no disk, as in a page |

- **What every stand-in needs is the base's.** A host half wraps none of its externs to hear them
  (`hears`), keeps no order of its own readings (`publishes`), and names no path of the machine's
  (`scratch`). The folder is that stand-in's alone, another's files in another; it is empty at
  each clean start and removed by whoever runs the playground: a thread's runner removes its
  stand-ins' as it ends, and `ista dev` the folder they are all in as it exits.
- A call is heard by the key the program holds its extern by, around the module's own function: what
  it returned, a promise's value once it has one. One that threw is the runtime's to tell. A
  hearing only adds words: what one throws is dropped, and the call goes on as if unheard.
- Every external call and its result is recorded by the base whatever module implements it;
  `describe` only adds words.
- What a stand-in publishes or answers a command with reaches a panel as plain JSON: a whole
  number as a number, never a bigint.
- Only a call of its own that gives a future can be held; `hold` throws for another, by one rule
  for a runner's base and a test's (`holdRefusal`). An
  asynchronous extern no module implements is held by the base, for the person; a synchronous
  one refuses every start.
- A held call is answered with a value, with the failure its type expects where it returns a
  `Result`, or with a crash, which ends the run. Every answer is checked against the call's type
  before the program gets it: a person's is refused in its form, a module's is the crash.
- What a host half asks of the program is told to the session, which makes it as it makes a
  page's: one order of turns.

## A panel

The module at `page` default-exports a React component, `Panel({ session })`, and may export
`report(session)`, a pure function giving `{ count, elsewhere, attention }`, shown where the
panel is opened from (`elsewhere` counts items outside the selection), and `titleOf(item)`, what
its tab of the main area says of an item. The frame loads every listed panel's module, mounted or
not, and calls `report` itself, so a count is right with its panel closed.

`session` is a value of the view as it stands, in two parts. `PageSession` is what any panel of
the page reads and does, the frame's own included:

| Member | Meaning |
| --- | --- |
| `manifest` | the build's interface |
| `run` | none, playing, paused or ended, and its build |
| `selection`, `select` | the start or context selected |
| `starts`, `contexts`, `build` | as the page's view holds them: each start and context with its state and waits; the build in use with its files, and how the code stands against it (`texts`) |
| `item`, `open(panel, item)` | the item it was opened at; shows another panel where it stands, at one of its items |
| `start`, `call` | as the host half's, each answered |
| `openSource(line)` | goes to a source line, in the page |
| `looksBack` | whether the page looks at a place gone by: what is read is of then, what is done is done now |

`PanelSession<State>` adds one stand-in's part: `state` (what its host half last published by the
place the page looks at; `isStateLost` where that one is held no more, only its last few being),
`send(command)` (answered with what the handler gave) and `calls` (the recorded calls of the
externs its host module implements, whoever answered them). A command is answered of now: while
`looksBack`, a panel asks for nothing it would show as of then, and says why.

- After the run ended a panel has what was last published: `send` and `call` are refused and a
  start begins clean. What must show then is published, never only a command's answer.
- A panel that throws, drawing or in its `report` or its `titleOf`, is replaced by its error in
  its own place, with a way to load it again;
  the program, the frame and every other panel go on.
- What a person set in a panel is page state (`usePageState`), of which a plug-in's panel gets a
  part of its own, and each item of a main panel its own again: a panel is unmounted whenever
  another takes its place.
- The frame's own panels are panel modules too, on `PageSession`, with the whole view beside it
  where a plug-in's has one stand-in's part (`playground/view/base-session.ts`): what the
  contract names is never spelled a second way for them.

## Where a panel stands

A panel says where the page draws it, in the list its host module gives (`place`, `PanelPlace`,
`src/playground/protocol/runner/panel-place.ts`); the frame names no panel, its own included
(`playground/frame/places/`, `playground/panels/built-in.ts`).

| `place` | Drawn as |
| --- | --- |
| `{ at: 'side', icon }` | a side panel of its own, under an icon of the page's (`panelIcons`) |
| `{ at: 'side', under }` | a section at the foot of the side panel `under` names, folded by its head |
| `{ at: 'bottom' }` | a tab of the bottom panel, beside Timeline |
| `{ at: 'main', icon? }` | a tab of the main area per item it is opened at, beside the files', under its icon where it names one; listed nowhere until something opens it |

- **One rule of a panel's name** (`panelNamed`), for `open`, `isInFront` and `under` alike: a bare id is the
  plug-in's own panel if it lists one by that id, else one of the page's (`files`, `debugger`,
  `calls`, `logs`, `timeline`); another plug-in's is named by its whole key. A plug-in
  may give no panel an id of the page's own.
- A section stands under a side panel only. One naming a section, or nothing, stands as a side
  panel of its own, and the page says so: a plug-in's mistake hides no panel.
- `open(panel, item)` shows the panel wherever it stands: its side panel opened and its section
  unfolded, its tab of the bottom panel chosen, or its tab of the main area made for `item` and
  brought in front. A main tab stays in front until a person looks at a file (a tab, the
  explorer, a link): the code following the run moves under it.
- `opening` is the opening a panel was last shown by, another at each `open` of it, at the same
  item or not, and none once a new run began: what a person chose in the panel since holds until
  the next, so a panel led somewhere twice goes there twice. A tab of the main area has it only
  where it was opened at that tab's item.
- `isInFront(panel, item)` says whether that panel's tab, at that item, is the one in front in
  the main area: a list whose rows open a main panel marks the open one by it, as the explorer
  marks a file only while a file's tab is in front. Two items are one where they write as the
  same JSON (`itemName`), the rule the frame tells its tabs apart by.
- **The place names the panel**: the icon's tooltip, the section's head, the tab. `PanelHead`
  draws no title there, only what a panel says of itself (`moved`, `ended`, its buttons), and a
  side panel's title where it is the whole of one.
- What a bottom panel wants beside its tab, its own buttons or counts, it draws in `InBar`: the
  frame's bar while it is the tab shown, a row of its own anywhere else.
- The run's buttons are `RunButtons`, wherever a panel wants them: the frame binds their keys
  once and gives every mount the same actions (`RunActionsGiven`); drawn outside a frame they throw,
  so a test of a panel that draws them gives the actions itself.

## What a panel imports

**Values from `@istalang/ista/playground/kit` and React alone; of `@istalang/ista/playground`,
types.** React and the kit are shared with the page, one instance each, never bundled into a
panel, so its hooks run on the page's React. A value imported from `/playground` brings the whole
entry into the panel's bundle (the session, the runner, the build of a workspace). What a panel
needs of the package's logic is the kit's to export.

The kit (`playground/kit/kit.ts`) is what the frame's own panels are built from: the blocks, the
form for a value of any type of the interface (`Form`), how values, times and who ran something
are written (`written`, `ranWords`), the links from a row to its source line and to what ran it
(`SiteLink`, `CallLink`, `RanLink`), a call as an item of a list (`CallItem`) and a list as the
selection splits it (`scoped`, counted for the tab by `reportOf`, what it leaves out said by `Elsewhere`). The rule of
what a selection covers is the package's (`src/playground/page/panels/scope.ts`), so the fixture's panels,
which cannot import the kit, count by it too. A plug-in's rows lead, count and read as the built-in
ones do by using them.

What a plug-in's two halves share (the published state's shape, a command, a page size) sits in a
module importing nothing of the host half, so the panel's bundle holds no driver.

## Three surfaces of one stand-in

| Part | Knows | Used by |
| --- | --- | --- |
| The service itself (a database, an inbox) | nothing of Ista or the playground | all three |
| The external calls over it (the default export) | the service | a real run, a playground, a test |
| The playground part (`connect`, the panels) | the service and the base | a playground |

- A test of an Ista program uses the stand-in headless: the host module, `connect` never called.
- A test of the plug-in uses `@istalang/ista/playground/testing`, with no page and no run:
  `recordingBase` records what a host half published, held, described and asked of the program,
  and sends it commands; its `externs` are the module's as a base binds them, heard and held by
  the runner's own rules, and `recordingCall` is a call one is handed; `recordingSession` gives a
  panel and its `report` what they read and records what the panel did.
- The real backend implements the same external calls and has no playground part.

## Discovery

A plug-in finds what is its own in the build's interface (`manifest`): external calls under its
keys and constants of its library's types, each with a value or signature, a JSON Schema and a
source location. A playground's build exports every public constant that can be exported, so a
plug-in picks its own by type and nothing is named to the build. What a library exports for its
plug-in is that library's design.

## How a panel reaches the page

A panel is keyed `<stand-in>/<panel id>` (`panelKey`): what `LoadPanel(key, attempt)` takes and a
`panel` event names. `attempt` grows each time a panel is loaded again,
after it threw or its file changed, so a module the page holds is never given again.

- **Under `ista dev`** (`src/cli/commands/dev/panels.ts`) a panel is bundled by rolldown when
  first asked for, and again once a file it read changed, React and the kit left as bare imports
  that the page's import map answers with the page's own files. rolldown and Tailwind are the
  package's dependencies: a project installs nothing for its panels. A bundle that fails is a
  module throwing its error, shown in the panel's place.
- **One stylesheet** serves the page and every panel: Tailwind compiled once over the page's
  classes and those of every panel bundled so far. A sheet per panel would outrank the page's own
  rules. So the page asks for a panel's module first and the stylesheet after, and shows the
  panel once both arrived. Class names are found one way, whatever stands between spaces and
  quotes, in the page's built scripts and HTML and in a panel's sources alike; Tailwind drops what is none.
- What the page's build tells `ista dev` of its shared modules and stylesheet has its
  one home in the package (`src/playground/page/page-outputs.ts`), as have the server's addresses
  (`src/playground/page/local/local-addresses.ts`): the package cannot import the workspace.
- **In a web page** (`createPlayground`, `playground/README.md`) the page's bundler holds every
  module: the page gives a table of its panels by the address each host module lists, and the
  runner's worker holds the host modules. No file changes under a page, so `attempt` is not read.
