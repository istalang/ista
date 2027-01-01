---
description: what the playground's workspace is (the frame, its panels, the kit and the web shell, built into the toolchain's package), which libraries it is built on and why, how it builds and how it is tested — read before adding a panel, a kit component, a folder, a dependency, a build output or a test to playground/, or putting a playground in a page
owner: tech-lead
status: active
applies_to: playground/
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, workspace, vite, testing]
---

# The playground's workspace

The playground's page: React and Tailwind, bundled by Vite. It is a workspace of the root, beside
`examples/` and `website/`, and ships inside the toolchain's package, under `dist/playground-page/`.
What a playground is: `docs/arch/playground.md`; a plug-in and its panels:
`docs/arch/playground-plugins.md`.

## What it holds

- `kit/`: what a panel is built from, the frame's own and a plug-in's alike: the blocks
  (`blocks/`), the form of a value of any type (`form/`, over `schema/`), how values, times and
  names are written (`words/`), how code's lines are marked and coloured (`source/`), the binding of a session
  to React (`session/use-playground.ts`) and the page's own state (`page-state.ts`), of which a plug-in's
  panel gets a part of its own. `kit.ts` is
  `@istalang/ista/playground/kit`.
- `panels/`: the panels the frame brings itself, one folder each, listed once in `built-in.ts`.
  Each is a panel module as a plug-in's is (a component and a `report`), on the session every
  panel gets (`PageSession`), with the whole view beside it where a plug-in's has one stand-in's
  part. A panel's folder imports the kit, `view/` and
  `panels/shared/` (what only panels share), never another panel's or the frame's.
- `view/`: what the view says, read once for the frame and the panels alike: who ran and how each
  stands, how the run and the build stand, what a selection covers, the timers and calls waiting,
  a run's stretches and the position looked at, and the session a built-in panel gets
  (`base-session.ts`).
- `frame/`: the page around a session, `Frame({ view, loadPanel, source })`: header, one message
  (`message/`), the code (`code/`: the files in the explorer, the tabs open, the file shown), the
  panels at the places they say (`places/`), the side and bottom panels as large as the person
  made them (`places/sized/`), the timeline. What it edits is what `source` is: a project the page
  makes and deletes files of (the web shell's), or the disk's (`ista dev`'s).
- `editor/`: the one editor of both shells (`page-code.ts`): the project's files as Monaco's
  documents (`project-documents.ts`), the file shown (`shown-file.ts`), the language server's
  client (`language/`), the run's marks on the lines (`marks/`), the breakpoints in the margin
  (`breakpoints/`) and the widget itself (`widget/`). A shell gives where the project lies, which
  files are its own and how its language server is reached.
- `local/`: the page `ista dev` serves: its shell over the disk's files (`local-shell.ts`), what is
  typed beside what the disk holds (`disk-edits.ts`), and how it loads a panel.
- `build/`: what the build writes for `ista dev`.

## What it may import

The toolchain by the package's exports only (`@istalang/ista/…`), never `src/`
(`.dependency-cruiser.mjs`): the page bundles what a user's page would. Tests alone reach into
`src/`, for a test kit or the fixture project, which the package does not export
(`local/dev-page.slow.nightly.test.ts`, `web/testing/stub-examples.test-kit.ts`,
`kit/form/real-interface.test.ts`). What runs a program (the
session, the runner) is the package's, under `src/playground/`; this workspace holds what needs
React or a browser. Nothing here holds run state: it reads the package's one projection of a
session's events (`viewOf`).

## Page rules

What the page says and does whatever the panel, each read once (`view/`, `kit/words/`):

- **Values are written as Ista writes them,** by one writer whatever they are read from
  (`kit/words/written.ts`): `Ok("sent")`, `Err("no address")`, a struct with its name wherever
  its type is known and its fields in the order declared, an optional as `none` or its value, a
  `Decimal` by its digits, the unit as `()`. A library's own fields (`_host`) are not the
  person's: a struct of them alone is its name, `Runtime`. A future says how it stands: `no answer
  yet`, `timer, due Thu 31 Dec, 10:00`, `context leave-sara, no answer yet`.
- **What ran is named by its function:** `main`; any other start with its number among the starts
  of that function, `requestLeave 1`; a context by the call it runs, `requestLeave(sara)`
  (what it was given as values are written, by fewer words where long), the name its program gave it beside, muted. A function is named as
  its author wrote it, a block as `block in main`; a library's frame says whose it is, `library
  orm 0.3.1`, `library std`: a package by the last part of the path the code reaches it by
  (`/lib/orm`), never its manifest's name, which is an address.
- **What is awaited is named bare:** `askManager`, `timer`, a context's name. What stands is
  `awaiting`, `running`, `returned`, `failed`; once the run is over, `awaiting, ended`, and a
  context of a run that failed is `at its last save`.
- **Stepping is a debugger's,** in the context selected, by the buttons and the keys debuggers share
  (F8 plays and pauses, F10 over, Shift+F10 back, F11 into, Shift+F11 out, Ctrl+F11 or ⌘F11
  back into), wherever
  on the page the keyboard is. Into enters the context or job a line starts, the page selecting
  it; back undoes the step that brought the page where it stands; back into, the first button,
  goes to the last line of what returned here, in its lane, and is the step back where nothing did. The timeline's one filter, a tree of the paths the program uses,
  says which are stepped into and drawn (at first the program's own); what returned is hidden from
  the same card. A step that stopped short says why in the page's one message.
- **Files open as in VS Code** (`frame/places/main/main-open.ts`): one looked at (pressed once, or a line
  of it gone to) takes the one preview tab, its name in italics; edited or pressed twice it stays.
  Each tab keeps its scroll, and its undo where it is edited. ⌘B, Ctrl+B elsewhere, opens and
  closes the explorer: the project's tree, then a section per library, the std among them, folded and read only.
- **Files are made, renamed and deleted in a web page alone,** a deletion asked first. `main.ista`,
  where the program begins, is neither renamed nor deleted; a file renamed begins its undo anew.
  Which files `ista dev`'s project has is the disk's.
- **One editor in both shells, and one save** (`docs/arch/playground.md`, Editing): ⌘S, Ctrl+S
  elsewhere, is the frame's, never the browser's. `ista dev`'s page writes the file in front to
  the disk; until then it is marked unsaved, a dot on its tab and on its row of the files' tree,
  as in VS Code. A web page keeps every edit as it is made, so nothing there is ever unsaved.
  Saving builds nothing.
- **The disk is the truth under `ista dev`:** a file changed there while unedited in the page is
  taken in; while edited, the page keeps its text, says the disk's changed, and offers to load it.
- **A breakpoint is its file's:** drawn on its line as the file's own text goes on, set again
  under a file's new name and gone with a deleted one
  (`editor/breakpoints/project-breakpoints.ts`). The web shell's browser keeps them with the files
  it keeps (`web/examples/kept-code.ts`); under `ista dev` the page keeps neither, so they last as
  long as the page is open.
- **The page has places, and a panel says which it stands at** (`frame/places/`,
  `docs/arch/playground-plugins.md`, "Where a panel stands"): the icons of the side panels, the
  side panel open with its sections, the main area's tabs of files and panels over the code, and
  the bottom panel's one bar of tabs with what the tab shown puts in it.
- **The page is divided by hand:** the side panel and the bottom panel by their edges, or by the
  arrow keys on one; a second press gives the page's own size back. The browser keeps the sizes
  (`frame/places/sized/sizes.ts`) and which side panel is open. Control+` shuts the bottom panel
  to its bar, where the run's buttons are, and opens it again; a tab pressed opens it too. Narrow,
  the side panel is shut until asked for, and under a tablet's width it is a drawer over the code.
- **The code is always the line stood on,** the present's too, the person's or a library's: a
  library's file is read only and says whose it is (`library orm 0.3.1`), as a row of a save or an
  await made there does. A link's line is marked as one, until the page or the program moves on.
  Where the program stands nowhere, the file shown before it led elsewhere is shown again.
- **A form asks once:** an optional typed as text is one field, empty for none; a struct that is
  all a form asks for is the form's own fields.
- **The selection** is one start or context with every context it started, or everything; a tab
  counts what the selection leaves out apart.
- **The header offers `main`** wherever the program has one, locally too; while the first build
  is made its Run main is there, disabled.
- **The header has one button** (`frame/top-bar/top-action.ts`): Stop while a run lives, Build while the
  code is not the build's in use, else Run main. Nothing builds by itself, in either shell.
- **Any other function starts from the arrow joined to it** (`frame/top-bar/start/`): its list
  names each with its inputs, `main` left out, and a function's dialog asks for them in the
  page's one form. It is dimmed wherever nothing can start; beside Stop the function joins the
  run, else it begins one.
- **A time is written and typed in the person's own zone** (`kit/words/times.ts`), never UTC:
  the clock starts at the real time and is read against a person's own watch.
- **The pace can be set before a first start,** in the debugger's Pause box; playing, the clock
  stays about a second before it jumps to a timer, so a run can be followed.
- **The page's fonts are the frame's** (`frame/browser/fonts.ts`): Geist and Geist Mono, added to the
  document by the frame itself, so a page of anyone's has them.
- **What the page's own source asks** (an example about to replace edited code) is the one
  message under the header while it stands, before the frame's own.
- **A `file:line` link** goes to the source in the page's editor, never to the person's own.
- **No "app" or "platform" in the page's texts:** a refused start says which stand-in failed and
  that nothing was started, and "Try again" makes a new runner. Tab groups are "Playground" and
  one per package.
- **After the run ended** a plug-in's panel is still read, over what was last published. Calls
  still lists under "To answer" what was never answered, and counts it on its icon.
- **Play lets due timers through** whatever calls are open; only the clock's jump waits for the
  person. A press on a held mark lets the next in order through, and says which went.
- **A failed context** is drawn as `main`'s failure is.
- **One position for the whole page:** the timeline's line, dragged by its handle or moved by the
  arrow keys (ten places by Page Up and Page Down), goes over every line and stop of the run,
  whatever ran it, each apart from the next; its clock, the debugger
  and the code all show that place. At the newest place it is the present: the pace says Paused.
  A mark of the past or a save pressed looks at its moment. Wherever it moves, its context is the
  one selected. Another selected by hand (the debugger's tree, the timeline's tracks; the header
  has no choice of one) is read as it stood there until the place next moves, and never moves it.
  Back at the present, what was last selected by hand is selected.
- **The timeline keeps every moment:** a mark per stop (a save, an await not saved, a return, a
  failure), each said by what it was, with where each stream ran between them.
- **Why a run is over is said on the timeline's line** (`frame/timeline/run-ended.ts`), the one place sure
  to be on the page: a stopped run told from a finished one, a failure with what failed and its
  own message. At the place a breakpoint stopped a run, what became of it since.
- **The clock is moved from the timeline alone:** a waiting timer is a mark on the track of what
  waits for it, moved to by a press, and the clock's menu in the bar moves it by an amount, to a
  time typed or to the next timer due (`frame/timeline/clock/`). No panel lists the timers a second
  time; what names the clock elsewhere opens that menu (`view/pace/clock-menu-open.ts`).

## Libraries, and why

- **Components: `react-aria-components`.** Buttons, toggle groups and text fields with the
  keyboard and screen-reader behaviour done; unstyled, so the designer's canvas is drawn with
  Tailwind over them. The examples use it already. A styled set (Radix Themes, MUI) would fight
  the canvas; headless hooks alone (`react-aria`) are the same library with more wiring.
- **Forms: hand-written** (`kit/form/`). The interface's schemas are a closed dialect of a dozen
  shapes, read in one place (`shapeOf`, the package's). `@rjsf/core` and `@jsonforms/react` were
  weighed and left: both read a whole number as a JavaScript number, where an `Int` beyond one
  must travel as typed; neither draws a tagged enum (`oneOf` over `_type`) as a choice of
  variants without a custom widget for every kind; and each brings a validator and a theme the
  page has no use for.
- **The edges between the parts: hand-written** (`frame/places/sized/edge.tsx`, `sized.tsx`).
  `react-resizable-panels` was weighed and left: it sizes every panel of a group itself, always,
  where a part here is as the page's own styles have it (the timeline as high as its bar and
  tracks) until a person drags it, and at a phone's width nothing is split at all.
- **Long lists: none.** Logs show the latest 500 lines with a way to the earlier ones; a
  virtualizer earns its place when a list must scroll through all of a long run.
- **Class names for `ista dev`: none written.** It reads them off the built scripts, the one way
  it reads a panel's off its sources; `@tailwindcss/oxide`, Tailwind's scanner, wrote a list of
  them once, a second reader of other files than the page holds.

## The web shell

`web/` is a playground in anyone's page, the site's included (`website/src/playground/`):
`createPlayground(place, { examples, frame, panels, session })` (`web/create-playground.tsx`).

- **Three threads.** The page holds the editor and the view. A worker holds the session, the
  compiler and the language server, on one workspace (`web/session/session-host.ts`); it starts a
  second worker per run for the program and its host modules (`web/runner-host.ts`), which a stop
  ends, so an endless loop freezes neither the page nor the session.
- **The page writes both workers' modules,** two lines each, so its bundler finds them and puts
  the host modules in the runner's graph: an example lists its host modules by an address, and the
  runner's worker and the page's table of panels hold each module at that address.
- **An example may be a project,** not one text: `files` gives what lies beside the editor's
  module (its package's manifest and lock, its other modules, a library it links, by paths from
  the package's folder), and `linked` the host modules of each package it links, by its mount
  (`web/examples/examples.ts`; `examples/orm/page/` is one). The package's own files are edited;
  a library's are read only.
  Its host modules are the ones the example names, never the ones a manifest among its files
  lists: a page has no disk to find those on, and may run a program with other ones.
- **Builds are made as `ista dev` makes them** (the toolchain's `ProgramBuilds`): every module of
  the project is a file of the build, one alike the last is not made, and a source is served by
  the path the build names it.
- **The editor is the one writer of the files.** Every file of the project is a document of the
  editor's from the start (`editor/project-documents.ts`), so making, renaming and deleting one
  reach the language server as an edit does, on one ordered channel. A build, made only when the
  person asks for one, is asked for by how many changes were sent and waits until the server heard
  as many: no document's own version tells of another's. A moment after each change the session is
  told how the texts now stand, so the page says whether the build in use is of them. Opening an example replaces the documents, after the session is told whose host modules
  the next build lists.
- **The browser keeps the edited files** (`web/examples/kept-code.ts`), empty folders with them, as
  each change is made.
- **Monaco with its own language-server client** (`editor/`), coloured by the server's
  semantic tokens in the design's colours, read where the editor stands in the frame, so it
  follows the frame's theme; Monaco's own worker is an entry (`editor/widget/editor.worker.ts`).
- **The frame is given** (`frame`): a page's is `Frame`; the shell's own browser tests give a
  stub, and `web/framed.nightly.test.ts` tests the two together.
- The workspace's `exports` (`package.json`) are what a page outside it imports; it stays private,
  never published.

## Building

The root's `npm run build` builds the package, then this workspace on it, straight into
`dist/playground-page/`: the page (`vite.config.ts`), then the kit as a library with its
declarations (`vite.kit.config.ts`, `tsconfig.kit.json`).

- Always for production, whatever environment builds it: the build script pins `NODE_ENV`,
  since verify's slow tier builds under vitest, whose `test` would leave a `dist` with React's
  development JSX and the builder's own paths in it.
- The page, at fixed names: `index.html`, `page.js`, `page.css`. `index.html` carries no import
  map: `ista dev` writes it in. It links its icon, the brand's symbol (`brand/symbol.svg`), which
  the build puts beside it: a browser given none asks the server's root, where nothing is served.
- What a panel shares with the page, an entry each at a fixed name (`build/shared-modules.ts`):
  React and the kit, one instance on a page.
- What tells `ista dev` of them (`build/page-outputs.ts`): the import map and its stylesheet's
  source. The page's class names it reads off the built scripts and HTML.
- `library/`: the kit for whoever imports it by name, React left to the importer: `react` and
  `react-dom` are the package's optional peer dependencies, which only the kit asks for.

`npm run dev` here serves the page from its sources.

## Tests

Beside their code, run by the root's vitest, each tier by a file's name:

- **Component tests** (`*.test.tsx`): happy-dom, by `@vitest-environment happy-dom` in the file's
  banner, with `@testing-library/react`. No layout and no stylesheet. A page's state is forced by
  telling a scripted session's events (`kit/scripted.test-kit.ts`), read through the package's
  projection as a page reads them; `panels/testing/leave.test-kit.ts` is one program's run in each state
  the design draws, and `panels/testing/paneled.test-kit.ts` renders one built-in panel alone.
- **Browser tests** (`*.nightly.test.ts`): a real Chromium on the page, opened by `openedPage`
  (`browser.test-kit.ts`), the page itself or another of the workspace's by its path: the web
  shell's is `web/testing/`, a stub frame and the fixture plug-in. A night's tier only, since each costs a browser. The browser is
  downloaded once per machine: `npx playwright install --only-shell chromium`. By hand:
  `ISTA_NIGHTLY=1 npx vitest run --project quick playground`.
- **End to end, in the real frame:** `web/end-to-end.nightly.test.ts` (the web shell) and
  `local/dev-page.slow.nightly.test.ts` (the built `ista dev` as a process, its page the build's,
  so `slow`'s: `ISTA_NIGHTLY=1 npx vitest run --project slow playground/local`). What the frame
  must do in both is said once, in `frame/both-shells.test-kit.ts`, which each registers with how
  it opens its page; `frame/frame-driven.test-kit.ts` drives and reads the page as a person does.
- **Kits from outside:** a test of the site or of an example takes a kit of this workspace by its
  name, `ista-playground` (the `*.test-kit` exports of `package.json`), and the package's kits of a real run by
  `@istalang/ista/playground/testing/run`; a test here takes the package's the same way.
- **The build's outputs** (`*.slow.test.ts`): what `dist/playground-page/` holds.

## Add a built-in panel

1. A folder under `panels/` with its component, and its reading of the view in a `.ts` beside it
   (the tab's `report` reads the same, so the two never differ).
2. Its id in `builtInIds` (`src/playground/protocol/runner/built-in-panels.ts`), its line in
   `panels/built-in.ts`, with the place it stands at.
3. A component test over `paneled`, in each state of `leave.test-kit.ts` it draws differently.
