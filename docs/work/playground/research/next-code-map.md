---
description: where the left-panel layout change lands in the code, by item — read before planning or building it
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, research]
---

# Code map for the left-panel layout change

Read at branch `playground` (963d46a56e). Nothing built or run. Paths are from the repo root.
Docs: `docs/arch/playground.md` (Builds at :99), `docs/arch/playground-plugins.md`,
`docs/work/playground/design.md` §4, `contracts.md` §6, `playground/README.md`
(Page rules :53), `docs/reuse/playground.md` (units; one-way rules :124).

## 1. Build by hand

**Where an edit triggers a build**

- Web: `playground/web/web-shell.ts`
  - `const buildAfter = 300;` (:88), `pauseAfterEdits(project, paused)` (:137), wired at :346-347:
    `const build = async () => view.send({ kind: 'build', version: await code.client.changes() });`
    `const pause = pauseAfterEdits(project, build);`
  - Other callers of the same `build`: first build at load (`build();` :371); example switch
    (`replaced:` :355, ends `return build();`); `codeKept(..., { build })` →
    `playground/web/editor/breakpoints/breakpoints-in-editor.ts` ("**A press builds first** what was
    typed since, so a line just written can be stopped at.").
  - `pause.forget()` is used by the example switch (race with host modules).
  - Session side: `playground/web/session/session-host.ts` `shell.build({ version })` waits
    `changes.reached(version)`, then `program.pending(...)`, `session.building(make)`.
    `page-program.ts` `pageProgram`, `changes-synced.ts` `changesSynced`.
- Local (`ista dev`): `src/cli/commands/dev/dev-playground.ts`
  - `const settleAfter = 60;` (:55), `new WatchedFolders(builds.root, settling.touch)` (:123),
    `moved()` (:127) → `builtAgain(session, builds)` (:83) → `builds.pending()` →
    `session.building(...)`. `moved()` also reloads changed panels (`panels.changed()`,
    `session.panelChanged`) and refreshes the watch; also run once at start (`await moved()`).
  - `project-builds.ts` `ProjectBuilds.pending()`; `watched-folders.ts` `WatchedFolders`.
- Shared: `src/playground/build/program-builds.ts` `ProgramBuilds.pending()` / `none()`:
  `#unlessAlike` sets `#last = told` as it returns the thunk. So calling `pending()` to ask
  "did anything move" consumes the change: a thunk not run is not offered again.
- A build never starts a run: `Session.made` (`src/playground/session/session.ts`) takes it at once
  while `#run.life === 'none'`, else offers it (`Builds.made/take`, `session/builds.ts`).

**"Run main" and the badge**

- `playground/frame/header.tsx`: `const RUN = 'Run main';` (:23), `runMain(session)` (opens Start when
  `main` takes inputs: `session.open(builtInIds.start)`), `<Badge tone={build.tone}>{build.words}</Badge>`,
  "Switch to build N" button, `Reset…`, theme.
- Second "Run main": `playground/panels/start/start.tsx:65` `submit={isMain ? 'Run main' : `Start ${start.name}`}`.
- Third spelling in words: `playground/panels/debugger/status.ts:236-237`.
- Badge words: `playground/frame/message/strip.ts` `buildWords`, table `badges` (:135-155):
  `behind: ({ using }) => ({ words: `Build ${using}, behind your code`, tone: 'held' })`.
- Strip for a build: same file `buildStrip` (`behind`: "The code has N errors. You are still using
  build …"; `offered`: "Build N is ready. Switching starts clean…").

**State: build in use vs texts**

- `playground/view/build.ts` `buildStanding(build)`: `compiling | broken | making | behind | offered |
  current`. `behind` is `build.stale`.
- `stale` = `this.#last?.kind === 'failed' && this.#taken !== undefined` (`session/builds.ts` `shown()`):
  it means "the last build failed", **not** "texts differ from the build".
- Event: `src/playground/protocol/page-events.ts` `kind: 'build'` `{taken, offered, project, latest,
  stale, making, diagnostics}`. Command: `page-commands.ts` `build: { command: { version } }`
  ("In the web"); no build command in `ista dev` (`project-builds` shell offers `source` only).
- **Not found:** any state that says the texts have changed since the last build. Web page holds
  only the change count (`languageClient.changes()`); locally only the watcher knows.
- The editor's diagnostics list and squiggles: `code-pane.tsx` `errorsOf(build)` comes from the
  **build**; squiggles come from the language server. Without auto-build the error list, file-tab
  red, explorer counts (`errorsByFile`) show the last build's errors only.
- `code.old` / "Lines may have moved" (`code-pane.tsx`, `code/code-looked.ts`, `kit/words/sites.ts`
  `mayHaveMoved`) also read build staleness.
- Docs stating auto-build: `web-shell.ts` banner ("A build follows the edits"),
  `session-host.ts` banner, `dev-playground.ts` banner, `project-builds.ts` banner,
  `playground/README.md` (§ web shell, ~:170-180), `docs/arch/playground.md` § Builds.

## 2. Left icon bar; right panel removed

**Layout modules**

- `playground/frame/frame.tsx` (369 lines): `Frame` → `EditedPage`/`ReadPage` → `FrameBody`
  (grid `grid-rows-[auto_auto_minmax(0,1fr)_auto]`: header, strip + narrow `Segmented` Code/Panels,
  `Body`, `TimelineBar`). `Body` (:186): explorer (`ExplorerPlace`+`Explorer`), `<section
  aria-label="Code">`, `<Sized part="panels">` (:239) with `Edge`, grid
  `grid-cols-[186px_minmax(0,1fr)]` when wide, then `trust[mode]` footer (:253).
  `useAsks` (:86) opens a panel on `view.opened` and `setSide('panels')`.
  `type Side = 'code' | 'panels'` (`layout/layout.ts`); `const sides`.
- Draggable edges: `frame/layout/edge.tsx` `Edge`, `edges: Record<Part, EdgeShape>`;
  `layout/sizes.ts` `Division {explorer, panels, timeline, hasExplorer}`, `Part`, `limits`
  (explorer 140/0.4, panels 300/0.62, timeline 74/0.55), `divisionKey =
  'ista-playground-division'`, `isDivision`; `layout/sized.tsx` `Sized`, `styles`;
  `layout/browser-storage.ts`; `layout/use-width.ts`.
- Widths, spelled in three places:
  - `playground/page.css:46-60` container variants `mid` 1100, `small` 760, `tiny` 359.
  - `frame/code/explorer/explorer-open.ts:21-22` `const wide = 1100; const phone = 760;`
    ("as page.css has them").
  - `frame/layout/layout.ts:26` `const wideEnough = 760;` (width of the **panels box**, for two
    panels side by side).
- Half width: explorer closed by default under 1100 (`hasExplorer ?? isWide`); drawer under 760
  (`ExplorerPlace isDrawer`).
- Page state that remembers panels: `usePageState('open-panels', first[mode])`, `first` = web
  `[debugger]`, local `[debugger, calls]`; `most` web 1 local 2 (`layout/layout.ts`
  `useOpenPanels`, `PanelsOpen`).

**How a panel is declared and placed**

- Contract: `playground/kit/panel.ts` `PanelModule<Session> { default; report? }`,
  `LoadPanel = (id, attempt) => Promise<PanelModule<never>>`.
- Built-in ids: `playground/panels/built-in-ids.ts` `builtInIds = {start, debugger, logs, calls,
  answer, clock}`, `BuiltInId`.
- Built-in registry: `playground/panels/built-in.ts` `builtIns: readonly BuiltIn[]` (`{id, title,
  panel}`), table `satisfies Record<BuiltInId, …>`; its order is tab order.
- Plug-in: host module `export const playground = { id, summary, connect, panels: [{id, title,
  page}] }` — `src/playground/runner/stand-ins/stand-in.ts` `PlaygroundPart`, `isPanel`,
  `standInOf`; `protocol/runner/runner-told.ts:57` `PanelListed {id, title, page}`; event
  `standIn` in `page-events.ts` (`panels: readonly PanelListed[]`).
- Frame list: `frame/dock/panels-listed.ts` `panelsListed(viewed): PanelShown[]`
  (`kind: 'own' | 'plugged'`, `group` = "Playground" or package).
- **Not found:** any field by which a panel says a place. A panel has no place/slot; all are tabs
  of the right panel.
- Other key spellings: `panelKey` (`src/playground/page/local-addresses.ts`), used by
  `web-shell.ts` `panelLoader`, `local/load-panel.ts`, `cli/commands/dev/panels.ts`,
  `calls.tsx` `shownIn`.

**Tabs, counts, drawing** (`frame/dock/dock.tsx`)

- `Tabs` (nav `aria-label="Panels"`; list when `isWide`, else tab row), `Count` (`Error` | dot
  "elsewhere" | amber count on `attention`), `useStanding(panel, docked)` (module + `report`),
  `Slots` (`article aria-label={title}`), `Body`, `Plugged` (frame-drawn `PanelHead` +
  `PageStateScope name="panel:<key>"`). `panel-modules.ts` `usePanelModules` loads every plug-in
  module (for counts); `panel-boundary.tsx`.
- Counts: `PanelReport {count, elsewhere, attention}` (`src/playground/page/panels/panel-session.ts`,
  `reportOf` in `scope.ts`). Reports: `answerReport`, `callsReport`, `clockReport`, `logsReport`,
  plug-in `report`. `start`/`debugger` have none.

**Files button**: `frame/code/explorer/explorer-place.tsx` `ExplorerToggle` (passed to
`CodePane` as `explorer=`; `aria-label="Files (⌘B)"`), `explorer-open.ts` `useExplorerOpen`,
`explorerKeys = 'Mod+B'`; `Explorer` (`explorer.tsx`) has its own head "Files" with new
file/folder/fold buttons. `onOpened={give}` closes the drawer.

**Openers that assume a tab**: `session.open(builtInIds.*)` in `header.tsx:35` (start),
`timeline.tsx:151` (clock), `panels/debugger/contexts.tsx:56` (clock), `:76` (answer|calls),
`panels/calls/calls.tsx:45` (answer), `:49` (plug-in panel by key). `View.open/opened` in
`src/playground/page/view.ts`.

**Other consumers of the frame**: `playground/web/framed-shell.tsx` (`WebFrame`),
`playground/local/local-page.tsx`, `examples/orm/page/page.tsx`, `website/src/playground/page.ts`
(all pass through `Frame`; none names a panel place).

## 3. Start / Debugger / Calls as collapsing sections

**Entries and structure**

- Start: `playground/panels/start/start.tsx` `Start({session})`: `<Panel about title="Start">`,
  optional `Text`, `Empty` or `Card` of `Fold` per start, each `StartForm` (`kit/form/form.tsx`).
- Debugger: `playground/panels/debugger/debugger.tsx` `Debugger`: **no PanelHead/title**; scroll
  div → status `Pill`+`Text`, `Section "Contexts"` (`contexts.tsx`), `Selected` (error, returned,
  Variables, Call stack = `frames/frames.tsx`, Saves = `saves.tsx`), `Pause` (switch +
  `breakpoints.tsx`). Local `Section` wraps `kit/blocks/fold.tsx` `Fold` with page key
  `debugger:folded:<name>`. Status logic `status.ts` `statusOf`.
- Calls: `panels/calls/calls.tsx` `Calls`: `PlacePanel` → `ScopedList` of groups (`calls-made.ts`
  `callsMade`, `grouped`, `callsReport`).
- To answer: `panels/answer/to-answer.tsx` `ToAnswer`: `PlacePanel` → `ScopedList` (open calls with
  `answer-form.tsx` `AnswerForm`; "Answered" below). Count: `answer-report.ts` `answerReport` =
  `reportOf(openCalls(there), attention: inside.some(waitsNow))`; `openCalls`/`waitsNow` in
  `playground/view/calls.ts`. Its open-form state is `usePageState('answer:open')`;
  `session.item` marking goes by `builtInIds.answer`.
- Shared head wrappers: `panels/shared/place-panel.tsx` `PlacePanel` (head says ended/"lines moved"),
  `kit/blocks/layout.tsx` `Panel`, `PanelHead` (`about` is a **required** prop). Each panel owns its
  own `overflow-auto` scroll box (`min-h-0 flex-1`).
- Rule in the way: `docs/reuse/playground.md`: "a panel's folder imports neither another panel's nor
  the frame's, and the frame imports of `panels/` only `built-in.ts` and `built-in-ids.ts`". To answer
  inside Calls crosses `panels/answer` ↔ `panels/calls`.

**Play/step buttons**

- `playground/frame/timeline/controls/run-controls.tsx` `RunControls({session, places})`:
  Play/Pause (F8), `Steps` (back Shift+F10, over F10, into F11, out Shift+F11, Next context F9),
  "To the end", "Stop". `control.tsx` `Control`; `stepping.ts` `useStepping(session, libraries,
  places)`.
- Calls: play → `playOn(session)` (`view/pace/breakpoints.ts`) → `{kind:'play'}`; pause →
  `tell(session,{kind:'pause'})`; steps → `useStepping` → `{kind:'stepTo'}`; end →
  `session.look(newestPlace(...))` (`timeline/seek.ts`); stop → `{kind:'stop'}`.
- Dependencies that move with them: `places` comes from `usePlaces(session, libraries)`
  (`timeline/places-asked.ts`), which `TimelineBar` also gives to `timelineOf`; "Step into
  libraries" toggle is on the timeline bar (`IntoLibraries`, key `intoLibrariesKey`).
- **Obstacle:** keyboard shortcuts are registered by the mounted `Control`
  (`usePageKey`, `control.tsx:76`, `frame/browser/page-key.ts`): buttons inside a closed/collapsed
  Debugger would lose F8–F11.
- **Obstacle:** the controls live in `frame/`; `panels/debugger` may not import `frame/`.
- Play/pause is also in the debugger: `Pause` section's "At every await" row (same `playOn`/`pause`).
- Test kits read the debugger as `article` name "Debugger" with inner `section`s
  (`frame-driven.test-kit.ts:185-197`).

## 4. Databases at the foot of Files; tabs beside code; statements in Logs

**Plug-in panel today** (`examples/orm/library/host/playground/`)

- Host half `database.ts` `playgroundDatabase({opened, panel})`: `PlaygroundPart` id `database`,
  **one** panel `{ id:'database', title:'Database' }`; `base.publishes(read)` → `DatabaseState
  {dialect, tables (first page each), declared, problem}`; `base.hears` + `base.describe` words each
  `execute` call (`noun:'statement', panel:'database'`); others `quiet`; `base.commands(rowsPage)`.
  Host files: `../sqlite/playground.ts` (dev), `../sqlite-wasm/playground.ts` (page).
  The panel id `database` allows one database per host module; `Databases {main}` is the only name.
- Panel `database-panel.tsx` (default export + `report`): `Segmented` Tables / Statements N / Schema;
  `Tables` (`Segmented` per table, `Rows`, paging via `session.send({kind:'rows'})`, `usePage`),
  `Statements` (`statements-view.tsx`, data `statements.ts` `statementsShown(session)` from
  `session.calls` filtered by `isExecute`), `Schema` (`schema-diagram.tsx` `SchemaDiagram`).
  Also `shown.ts`, `tables-listed.ts` `tablesListed`, `discovered.ts`.
  `report` counts **statements** (tab count), not tables.

**Editor tab model**

- `playground/frame/code/open-files.ts`: `OpenFile {file: string; isPreview}`, `OpenFiles {get,
  subscribe, look, keep, close, gone, rename, only}`. A tab is a file path or a document address
  only. **Not found:** any tab kind other than a file.
- Consumers that assume `shown` is a file: `frame/code/tabs.tsx` `FileTabs` (`fileName`, errors by
  file); `code-pane.tsx` (`moduleShown`, `Whereabouts`, `isEdited(shown)`, `drawn(code, session)`,
  "No file is open"); web `web/editor/shown-file.ts` (`documentOf(shown)`, `editor.show(...)`,
  `project.onEdited(open.keep)`); local `code/reading/reader.ts` / `read-file.tsx`
  (`openFiles()`); `code/code-followed.ts`; `Explorer` `shown`; `web-shell.ts`
  (`openFiles(project.main)`, `open.only` on example switch); `editor-marks.ts`.

**Logs' line model**

- `panels/logs/logs.tsx` `Logs` (filters level/text, `LogRow`: time, level, text, fields, who,
  site), `lines-logged.ts` `Line = Viewed['logs'][number]`, `linesLogged`, `logsReport`
  (attention on errors), `fields-logged.ts` `fieldsWords`.
- Event `kind:'log'` (`page-events.ts:269-`): `{level, text, fields: JsonText, recorded?, by: RanBy |
  {standIn}, at, where, site}`.
- Emitted in only two places, both `src/playground/session/run/run-kept.ts`: `#logged` (program's
  `log.*`, told by the runner) and `standInSaid(standIn, text)` (level `error`, a start a stand-in
  asked for refused). A statement is a `call` event, not a `log`.
- **Not found:** `Base` has no `log` member (`stand-in.ts` `Base`: publish, publishes, hears,
  commands, hold, describe, needsPerson, app, manifest, scratch).
- Calls panel today also lists statements (they are calls with `words.noun = 'statement'`), so
  "statements become lines in Logs" touches `calls-made.ts` filtering or `CallWords`
  (`runner-told.ts`; `quiet` is the only exclusion).

**What a plug-in can contribute**

- Only `panels: [{id, title, page}]`, each a right-panel tab (`PanelSession`: state, send, calls, +
  `PageSession`: run, selection, starts, contexts, item, open, openSource, …), plus per-call words
  (`describe`) shown in Calls.
- **Not found:** any contract to contribute to the main area (code tabs), the Files explorer, or
  Logs. **Not found:** a way for a panel to open a main-area tab (`session.open` opens panels;
  `openSource` opens a file line).
- Spec of the contract: `design.md` §4, §4.1, §4.2; `docs/arch/playground-plugins.md`;
  `contracts.md` §6; kit export surface `playground/kit/kit.ts`; panel bundling refuses other
  imports (`cli/commands/dev/panels.ts`).

## 5. Bottom panel: Timeline and Logs tabs; Stop removed

- Toolbar: `playground/frame/timeline/timeline.tsx` `TimelineBar({session, code})`: `section
  aria-label="Timeline"`, `Edge part="timeline"`, bar (`RunControls`, clock button "Open Clock", mode
  `Pill`, pace words `pace-words.ts`, `IntoLibraries`, `HideReturned`), then `Tracks` (`said`, `seek`,
  `onPress: pressed`).
- Height: `tracks.tsx` `Sized part="timeline" unset="h-[158px]"` — the size is of the **tracks
  box**, not the panel (`edge.tsx` `sizeOf` comment: "the timeline's tracks, not its bar");
  `boxShape = 'overflow-auto small:h-[132px]!'`. A Logs tab has no `data-part=timeline` box.
- Placement: `frame.tsx` last grid row, with the note `Strip` over it; `inReach(now.lost)`.
- Stop button: `run-controls.tsx:146-152` (`title="Stop"`, `about="ends the program"`); icon in
  `control.tsx` `icons.stop`.
- Other callers of stop:
  - `frame/message/use-message.ts:101` Reset: `view.send({ kind: 'stop' }).finally(() => tell(session, { kind: 'tryAgain' }))`
  - `web/session/session-host.ts:86` example switch.
  - `session/session.ts` handler `stop:` ("Nothing runs."); `protocol/page-commands.ts` `stop`.
  - Test stub `web/testing/stub-frame.test-kit.tsx:18` (its own "Stop" button).
- UI text that tells the user to stop: `panels/debugger/status.ts:217` "…it may be an endless loop.
  You can stop it." With the button gone, only Reset stops.
- `ended` wording "Stopped": `view/run.ts` `ends`.

## 6. Clock on the timeline

- Clock panel: `panels/clock/clock.tsx` `Clock` (current time, `MoveForms`: amount+unit,
  `jumps` +1 hour/+1 day/+1 week, "Go to a date" with `timeTyped`/`TIME_TYPED_FORM`; `TimerRow` with
  "Move to it"; texts `LOOKING_BACK`, `movingWords(paused)`), `timers-due.ts` `timersDue`,
  `clockReport`.
- Session calls: `{kind:'clock', move: {by} | {to} | {timer: TimerNamed}}`
  (`page-commands.ts`) → `session.ts` `clock:` → `Pacing.move` (`session/pacing/index.ts:322`).
  Panel uses `session.command(...)` (keeps refusal) and `tell(...)` for a timer.
  **Not found:** a "next due" command; `{kind:'next'}` event's `step: {kind:'timer', timer}` and
  `timersOf(...)` (firing order) name the next one.
- Tracks and time: `frame/timeline/timeline-model.ts` `timelineOf`, `Track`, `Mark`, `MarkPress`
  (`lookAt | letThrough | moveTo`); `columns.ts` `laidOut`; `tracks.tsx` `TrackRow`; `ruler.tsx`;
  `seek.ts`; `dragging.ts`.
  - "**Order, not scale** … a column is a stretch … never a span of time drawn to scale." Past the
    present, one column per held answer / waiting timer (`coming()`), labelled with its time
    (`labelsOf`). No time axis.
  - **Already there:** each waiting timer is a `due` diamond mark on its context's track
    (`coming()`): words "Timer due …. Move to it", `press: {kind:'moveTo', timer:{of,at}}`; a due
    one is `held`; missed one has no press. `pressed()` in `timeline.tsx` sends the clock command.
  - A timer of a track hidden by "Hide returned" or not in `ranTree` has no row.
- Timers on the page: not stored; derived: `src/playground/page/held/timers-due.ts` `timersOf`,
  `TimerDue {of, at, timer, wait, stands: 'ahead'|'due'|'missed'}`, over `starts/contexts[].waits`
  (`history/waits-stood.ts` `timersWaiting`). Clock value: `runThere(now).clock`, event `clock`.
- Clock button today: `timeline.tsx` `aria-label="Open Clock"` → `session.open(builtInIds.clock)`;
  same from `debugger/contexts.tsx:56`.
- Existing menu component: `frame/code/explorer/row-menu.tsx`; popover portal
  `frame/frame-portal.ts` `useFramePortal` (needed for anything popped over the frame).

## 7. Text to remove

Every panel head's explanation (`about=`):

| String | File |
| --- | --- |
| "The functions of this program you may call." | `playground/panels/start/start.tsx:86` |
| "Every call to the outside, newest first, under the module that answers it." | `panels/calls/calls.tsx:60` |
| "Calls that can wait, and that nothing answers." | `panels/answer/to-answer.tsx:117` |
| "What the code wrote, oldest first." | `panels/logs/logs.tsx:141` |
| "It started at the real time. It moves when you move it, or by itself while playing." | `panels/clock/clock.tsx:248` |
| plug-in head: "From <package>. <summary>" | `frame/dock/dock.tsx:201`, built in `panels-listed.ts`; summary in `database.ts`: "A scratch database: it starts empty and holds only what the program wrote." |

`about` is required by `PanelHead`/`Panel`/`PlacePanel` (`kit/blocks/layout.tsx`, exported to
plug-ins by `kit.ts`).

The four named:

- "Press Run main. Pause first to step through it one timer at a time." —
  `panels/debugger/status.ts:237` (and :236 "Press Run main, then answer the calls that wait for you.")
- "Answers pass as they come. The clock moves to the next timer when nothing waits for you." —
  `panels/debugger/debugger.tsx:62` `PACE.playing` (with `PACE.paused` "Nothing passes until you
  step or play."). Same sentence in lower case: `run-controls.tsx:48` `PLAYS` (Play tooltip).
- "Press beside a line’s number in the code to have the run stop there." —
  `panels/debugger/breakpoints.tsx:14` `NONE`; also `RAN_ON` (:15-16), `MISSED`.
- "Runs in this tab. Nothing is sent. A reload keeps your code, not what ran." —
  `frame/frame.tsx:78` `trust.web`; `trust.local` (:79-80) is its pair.

Other explanatory lines at panel level (not named): `debugger/status.ts:~228` "The build is ready.
Start a function of the program in Start."; `clock.tsx` `movingWords`, `LOOKING_BACK`; empty-state
`why` texts in `calls.tsx`, `to-answer.tsx` `emptyWhy`, `clock.tsx`, `logs.tsx`, `start.tsx`,
`database-panel.tsx`, `statements-view.tsx`.

## 8. Tests

No screenshot or artboard comparison tests exist (**not found**: `toHaveScreenshot`, `.screenshot(`).
Artboard checks were by hand (`plan.md` § P5e, `plan-built.md`).

**Right panel, tabs, places**

- `playground/frame/dock/dock.test.tsx` — tab order, counts, plug-in head, reload, failures.
- `playground/frame/frame.test.tsx` (385) — header, Run main, build badge, strip, panels, counts.
- `playground/page.nightly.test.ts` — "Panels" nav direction by width, saved panels width, tiny.
- `playground/web/framed.nightly.test.ts` — header run into the panels; Code/Panels when narrow.
- `playground/frame/frame-driven.test-kit.ts` — `tab`, `tabTitles`, `tabCounts`, `panel(page,title)`
  (article by name), `runMain`, debugger readers; the hub most browser suites use.
- `playground/frame/both-shells.test-kit.ts` (401) — both shells' panels walk, To answer, Clock,
  breakpoints.
- `playground/frame/code-in-shells.test-kit.ts`, `frame/code/code-driven.test-kit.ts` — separators
  "Width of the files/panels", "Height of the timeline", `data-part`.
- `playground/frame/code/explorer/explorer.test.tsx` — Files toggle, drawer, width edge.
- `playground/panels/at-the-place.test.tsx` — every built-in panel by `builtInIds`, looking back.
- `playground/panels/testing/paneled.test-kit.ts`, `alone.test-kit.tsx` — a panel alone.
- `examples/orm/page/page.nightly.test.ts`, `examples/orm/shop/dev-playground.slow.nightly.test.ts`,
  `website/src/playground/page.nightly.test.ts` — real pages, by panel tabs.
- `playground/web/files.nightly.test.ts`, `end-to-end.nightly.test.ts`,
  `playground/local/dev-page.slow.nightly.test.ts` — likewise.

**Auto-build on edit**

- `playground/web/end-to-end.nightly.test.ts` — edit → "Build N, up to date"/"is ready".
- `playground/web/web-shell.nightly.test.ts` — edits, builds 1-3, squiggle vs build list, Stop.
- `playground/web/files.nightly.test.ts` — waits past the edit pause for the build.
- `playground/web/session/changes-synced.test.ts` — `changesSynced`.
- `src/cli/commands/dev/dev-playground.test.ts` — edited files → offered build.
- `src/cli/commands/dev/dev.slow.nightly.test.ts`, `playground-server.test.ts`,
  `watched-folders.test.ts`, `project-builds.test.ts` — watch and rebuild; `takeBuild`.
- `playground/local/dev-page.slow.nightly.test.ts` — disk edit → badge and strip.
- `playground/frame/frame-question.test.tsx` — badge "Build 1".

**Stop**

- `playground/web/web-shell.nightly.test.ts:106` presses "Stop" (stub frame).
- `playground/web/testing/stub-frame.test-kit.tsx` — the stub's Stop.
- `playground/frame/loop-stopped.test-kit.ts` — Stop ends an endless loop, both shells.
- `playground/web/session/worker-transport.test.ts`, `src/playground/session/{run-life,run-rules,
  app-requests,starting}.test.ts`, `session/run/{calls,calls-ran}.test.ts`,
  `runner/thread-runner.slow.test.ts`, `cli/commands/dev/playground-server.test.ts` — the command
  (unaffected while it stays).

**Panels by item**

- Start: `panels/start/start.test.tsx`.
- Debugger: `panels/debugger/{debugger,breakpoints,contexts,steps-gone}.test.tsx`,
  `{status,real-run,context-futures}.test.ts` (string asserts at `debugger.test.tsx:69,80,100`,
  `breakpoints.test.tsx:24`).
- Controls: `frame/timeline/controls/steps.test.tsx`, `out-real-run.test.ts`.
- Timeline: `frame/timeline/timeline.test.tsx`, `seek.test.ts`, `looking.test-kit.tsx`,
  `frame/{line-dragged,places-walked}.test-kit.ts`.
- Calls / To answer: `panels/calls/calls.test.tsx`, `panels/answer/to-answer.test.tsx`.
- Clock: `panels/clock/clock.test.tsx`, `src/playground/session/pacing/clock-moved.test.ts`.
- Logs: `panels/logs/logs.test.tsx`.
- Layout storage: `frame/layout/browser-storage.test.ts`.
- Tabs/files: `frame/code/{open-files,line-marks,code-followed}.test.ts`,
  `code/reading/{reader,use-margin}.test.tsx`, `code/code-looked.test.tsx`.

**DB panels**

- `examples/orm/library/host/playground/database-panel.test.tsx` — views, rows, statements, schema.
- `…/database.test.ts`, `database.test-kit.ts` — host half: published state, words, commands.
- `…/database.nightly.test.ts` — the example in the page's build.
- `…/panel-bundle.test.ts` — the panel bundles for a page.
- `…/host/sqlite/playground.test.ts` — the dev host file.
- `examples/orm/page/{page.nightly,shop-example.slow,shop-stacks.slow}.test.ts`,
  `examples/orm/shop/dev-playground.slow.nightly.test.ts`.

**Fixture panels**: `src/playground/testing/fixture/host/{outbox-panel,held-panel,mail}.ts`,
`playground/web/testing/notes-panel.test-kit.tsx`.

## Flags

- Duplication: widths 760/1100 in `page.css`, `explorer-open.ts`, `layout.ts`.
- Duplication: the play explanation in `debugger.tsx` `PACE.playing` and `run-controls.tsx` `PLAYS`;
  play/pause both in the Pause section and the timeline; "Run main" spelled in `header.tsx`,
  `start.tsx`, `status.ts`; clock moves offered by `clock.tsx` and `timeline-model.ts` marks.
- Duplication: a fold's state is wired by hand per use (`debugger.tsx` `Section`, `start.tsx`
  `start:open`, `explorer.tsx` `Library` with its own ▾/▸ button instead of kit `Fold`).
- Over 400 lines by raw `wc` (the lint counts differently): `src/playground/session/pacing/index.ts`
  456, `session/session.ts` 429, `session/run/starts-and-contexts.ts` 427,
  `record/stream-steps.ts` 401, `frame/both-shells.test-kit.ts` 401,
  `panels/testing/leave.test-kit.ts` 401, `session/run/moments.test.ts` 407. Near the limit:
  `web/web-shell.ts` 391, `frame/frame.tsx` 369, `frame/frame.test.tsx` 385.
- Scatter: panel places are implicit (no field), so ids/keys are consumed in `frame.tsx`,
  `layout.ts`, `dock.tsx`, `built-in.ts`, `panels-listed.ts`, `view.ts` `open`, and six
  `session.open` call sites.
- Scatter: browser tests find panels by nav "Panels" and `article` names through test kits **and**
  inline in several suites.
- Scatter: "Build N, …" strings are asserted literally in six suites.
- Docs to change with it: `playground/README.md`, `docs/arch/playground.md`,
  `docs/arch/playground-plugins.md`, `docs/reuse/playground.md`, `contracts.md` §6,
  `design.md` §4; module banners named in items 1–3.
- Website: `website/src/content/docs/tools/cli.md` mentions the playground (not read for this map).
