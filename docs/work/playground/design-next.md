---
description: the final state of the playground page after the "Next changes" design (no right panel; icon bar and side panel; plug-in panels as main-area tabs; one top button; clock on the timeline) — read before building or examining P7a to P8c
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2027-01-01
tags: [playground, design]
---

# The next layout: what is built

The drawing is the reference: `design-next/` (its `README.md` first, then `NextSpec.dc.html`). This file says only what the drawing cannot: the shapes in the code, and what was decided where the drawing is silent. Where a board differs from the built timeline's buttons and tracks, the build is right (the spec's "Leave as built"). Icons stay the product's own.

## The page

Rows: top bar, middle, bottom panel. Middle columns: icon bar (48 px), side panel (272 px, dragged as the explorer is today; closed: gone), main area. No right panel, no `Side = 'code' | 'panels'`.

- **Icon bar:** an icon per side panel that has one: Files, Start, Debugger, Calls, then a plug-in's. One side panel open at a time; pressing the open one's icon closes it. A panel's `PanelReport` count stands on its icon (Calls: the calls to answer). It replaces the files button of the editor's tab row; `Mod+B` opens and closes Files. The human's rulings over the drawing: the open panel's icon is drawn in the blue of its left border, and the icons are an editor's activity bar's size, 24 px in a cell 48 px square.
- **Main area:** one row of tabs over one body. A tab is a file or a plug-in's panel (below).
- **Bottom panel:** one bar: the tabs Timeline and Logs, then the open tab's buttons. Its dragged height is the whole panel's.
- **Narrow widths:** the drawing has none. The icon bar stays; under 760 px the side panel is a drawer over the main area, as the explorer is today, and the bottom panel keeps its tabs. `Segmented` Code/Panels goes with the right panel.

## Where a panel stands: it says so itself

As an editor's extensions do: a panel's declaration says where it is shown, and the frame has places, not a list of panels it knows. Built-in and plug-in panels are declared the same way and drawn by the same code: drawing a panel never branches on an id. Files and Timeline are the frame's own (the explorer needs the frame's open files, and a panel may not import `frame/`), listed by the same declaration; a key or a button may open a panel by its id (`Mod+B`, Run main).

A declaration is `{ id, title, place }` with what draws it: a plug-in's `page` address (`PanelListed`, written in `PlaygroundPart.panels`), a built-in's module. `place` is a union by kind:

| `place` | What it is | Who uses it now |
|---|---|---|
| `{ at: 'side', icon }` | a side panel of its own, with its icon in the bar, after those before it | Files, Start, Debugger, Calls |
| `{ at: 'side', under: <id of a side panel> }` | a collapsing section at the foot of that side panel, titled by `title` | the database's list, under Files |
| `{ at: 'bottom' }` | a tab of the bottom panel | Logs (Timeline is the frame's, first) |
| `{ at: 'main', icon? }` | a tab of the main area, beside the file tabs, under its icon where it names one; listed nowhere, opened by a press somewhere (`open`) | a database |

- `icon` is a name of the page's icon set, not a drawing: the page keeps one look, and a panel's bundle carries no SVG. The names are typed in the package's protocol, where `standInOf` refuses an unknown one; the paths stay in the kit, which has no named set today.
- **Which main tab is in front** a panel asks its session: `isInFront(panel, item)`, the panel named as `open` names one. So a list whose rows open a main panel marks the open one (the database's row), and the explorer marks a file only while a file's tab is in front. The frame alone knows its tabs, so it gives the session the panel in front as it makes one; nothing mirrors it into the view.
- **The opening a panel was shown by** is its session's `opening`: another at each `open` of it, the same item or not, none once a new run began. What a person chose in a panel holds until the next opening (the database's tab goes back to Schema at each press of its row; Calls unfolds the section of the call it is opened at, again). A tab of the main area has it only where it was opened at that tab's item.
- **Naming a panel**, in `under`, `open` and `isInFront` alike, resolved by one function: a bare id is the plug-in's own panel, else a built-in; another plug-in's panel is its full key (`panelKey`). A plug-in may not declare an id a built-in has (refused as the stand-in is read). An `under` that names no side panel is said in the page's messages and the panel stands as a side panel of its own.
- A panel's `report` count stands where the panel does: on its icon, at its section's head, on its tab.
- **Opening:** `session.open(id)` shows a panel wherever it stands: its side panel shown, its section unfolded, its bottom tab chosen, its main tab opened. `open`'s second argument keeps its one meaning, the panel's item (`open(panel, item?)`, read as `session.item`, as Calls and the contexts tree use it): for a main panel each item is a tab of its own. A tab keeps its item itself (`viewed.opened` holds only the last opening and is dropped at a new run), and its page state is scoped by panel and item. Its title is the panel's `title`, or what the panel's module says of the item (`titleOf(item)`, beside `report`).
- The main area's tabs are a union by kind: a file, or a panel by its key and item. Nothing a file tab does (the dot, errors, the editor) is asked of a panel tab.
- A panel's body is drawn by the frame the same way at every place (boundary, `PageStateScope`); `PanelHead` is a panel's own to use and has no `about`.
- What is not built: a plug-in's own place, menus or commands contributed to the bars, a panel moved by the person from one place to another. The union is where they would be added.

Of the built-ins: To answer is no panel but the first section of Calls (the id `answer` is gone, its openers open Calls); Clock is no panel but the timeline's marks and the clock button's menu (the id `clock` is gone).

## The database plug-in

Two panels, both the plug-in's own:

- **Databases:** `{ at: 'side', under: 'files' }`, a section listing its databases, each with its tables' count ("3 tables", "empty"). Pressing one opens the panel below about it.
- **A database:** `{ at: 'main' }`, opened with the database's name as its item, which is its tab's title. It opens on Schema, then a tab per table with its rows, inside its own body; pressing a table in the schema opens its rows. Its Statements tab is gone.

`Databases` is `{ main }` today, so the list has one item; `shop` and `audit` are the drawing's sample data, and nothing more is built for several than the list and the item already give.

## A call shown as a line of Logs

No new channel. A stand-in already words each call (`describe`, `CallWords`), and `quiet` already says "Calls leaves it out": one field says where a call is listed, `listed: 'calls' | 'logs' | 'nowhere'` (`calls` the default), in place of `quiet` if pacing's reading of `quiet` means the same (P8c checks; if it does not, pacing keeps a field named for what it means). The order of the one list is a number of the run, given by the session (`RunKept`, one counter) when a call is first asked and when a line is logged, and carried in both events' bodies. Not an event's id: a call is told again, under a new id, each time its standing changes. A call listed in Logs is a line of the one list, in its order among the log lines, with its words' noun as its kind (the database plug-in's noun stays "statement": the kind column shows it and the kind select offers its plural, "Statements"; no database's name stands in the row while a program has one database, and `CallWords` gets no second word for it), its result, and its line of code, where a press leads; a failed one is red: one that crashed, or one its stand-in says failed where the program was given a value (`CallWords.failed`, a statement the database refused). A statement gives no `panel` to lead to. Calls does not list it (the one filter in `panels/calls/calls-made.ts` is P8c's line). Logs' filter by kind has it as a kind. A failed one raises Logs' attention (`logsReport`), no panel's. Logs gets the drawing's Clear: it hides the lines up to now in the view; nothing held is deleted, and its tab counts what is left.

**Logs lists every context's lines at the same time** (the human's ruling, over the drawing): the selection hides none. A column of its own, after the kind, names what ran each line (the start or the context, in the page's words; nothing of a stand-in's own words), and the filter's text finds a line by it. The context selected keeps its mark: the lines outside it are dimmed. So Logs says nothing of "this context" and counts no lines elsewhere: with nothing to list it says that nothing has run yet, or "No logs yet".

## One top button, and which build is in use

`Build`, `Run main` or `Stop`, one button in the top bar.

- **Nothing builds by itself**, in the web page and under `ista dev` alike: not an edit, not a file changed on disk, not a breakpoint pressed in the margin. A breakpoint set on edited text lands on the nearest line of the last build, as that file does today when the code has errors. A panel's own hot reload under `ista dev` stays automatic.
- **A build is made only while no run lives** (while one does, the button is Stop). So no build is ever offered beside a run: the newest good build is what Run main runs. What falls is deleted, not kept beside: the offered strip and badge, Switch and Stay, `stayedBehind`, and `takeBuild` if the example switch needs it no more.
- **One standing of the texts against the build, three variants, one word each** (the names are P7b's, written into `contracts.md` §3 as its first commit; `stale` and `behind`, which mean "the last build failed" today, are not reused for another meaning):
  - the texts are the good build's: `Run main`;
  - the texts differ and are not built: `Build`, the badge "Build N, behind your code";
  - the last attempt at these texts failed: `Build`, today's strip of errors.
  It is derived by comparing the texts with the good build's own reading of them, never with the last attempt, so text put back reads as built and a failed attempt's errors go. `ProgramBuilds` answers it with a query that changes nothing. Told per file too: a file tab whose text differs from the build has the drawing's dot ("Changed since the last build").
- **One `build` command** for both shells.
- **Errors while the texts are ahead:** the list, the red tabs and the explorer's counts are the last attempt's; the editor's squiggles are live. "No errors" is not said while the texts differ from the build.
- A program running (an endless loop included): `Stop`, also when the code is edited meanwhile; once stopped, `Build` if the texts differ, else `Run main`.
- After Stop the panels, Timeline and Logs keep what they last held, marked ended; the next start begins clean.
- The timeline has no Stop (P7b removes it as it adds the top one, so no merge leaves a loop without one).

## The run buttons, twice

Step back, play, step over, into and out, in that order wherever they are mounted (the human's ruling over the drawing, which has play first), are one module in `playground/view/pace/` (a panel may not import `frame/`), taking the session and a size. What they use moves out of `frame/` with them (`page-key`, the frame's portal, `newestPlace`), so `view/` imports nothing of `frame/`. The places they step over (`usePlaces`) move there with them and are asked once per session however many mounts read them. The keys F8 to F11 are bound once by the frame, not by a mounted button. The timeline mounts them; the Debugger's header mounts them smaller.

## Clock, on the timeline

- A waiting timer is a mark on its context's track at its due time (built already); pressing it moves the clock there.
- A live function's line is one, over every await that took no time: it breaks only where the function really waited, the run's clock moved or a person answered meanwhile (the human's ruling: dashes at each await said nothing). A context keeps a piece a stretch, since it is saved between two.
- A clock button in the toolbar opens a menu: Next due, +1 hour, +1 day, +1 week, Go to a time. They send what the Clock panel sends today; Next due is the move to the first of `timersOf` still ahead (one due and held is no move), no new command.
- A move cut by a breakpoint ends there, and the page says so (`decisions.md`).
- **Scale.** Far right of the timeline's buttons, a slider sets how wide the columns are: the width
  they have by themselves is its middle, halved twice to its left and doubled twice to its right,
  continuously: the timeline follows it as it is dragged. It is the page's own, kept by the browser
  across a reload as the page's division is; wider than its box, the tracks scroll sideways, and
  the place looked at stays in sight. Every control of the bar is in sight at every width
  the frame supports, by one rule, the bar's own (a panel's bar anywhere, `InBar`): the sentence
  gives way first, to nothing; what is still short of room goes on in a row below, what says how
  the timeline is shown (the two ticks and the slider) first and together. Nothing of the bar is
  scrolled to.
- **The ruler writes the times that fit.** Each column's time is as wide as a label; one is written
  only where it clears the one written before it, the first always, by one rule from the columns'
  marks. Each says its day only where that differs from the one written before.

## Sections, and words removed

Start, Debugger and Calls are full-width sections that collapse, no boxes: the kit's `Fold` restyled, with the debugger's `Section` wrapper (its page-state key) moved into the kit; no second component. Start: a section per function, its inputs and Start button inside. Calls: To answer, then Answered, each with its count. `PanelHead` loses `about`; the four explanations the spec lists are deleted, with no other word put in their place. The Debugger has no block of how the whole stands (the pill "Paused", "Replay, step N", "Stopped"… and the message under it): its head holds the run's buttons and Contexts is its first section. How the run stands is the timeline's to say, its pill and its line.

## A job's work

Added after wave 8, by the human's word; `research/delegate-tracks.md` has the mechanism.

- **Who ran it.** What a context delegates (`runtime.delegate`, and every library function built on it,
  a transaction's block included) runs as live code of the start serving it. The record says it is the
  job's: the runtime's observer hears a job as a run of its own, `{ kind: 'job', instance, job }` with
  its attempt, from the job's beginning to its end. No reader finds a job by a function's name.
- **One identity.** `RanBy` is a start, a context, or a context's job; steps, moments, waits, logs and
  calls all say the same one. A context made inside a job has the delegating context as parent, as today.
- **Drawn.** A job is drawn in a lane of its own under its context (indented as a context is under
  its start), in the look of live code: one line from the job's beginning to its end, its stops marks
  on it. The context's row keeps its own durable stretches and saves alone. (The human's ruling,
  looking at the Leave example; it overrules "on its context's row, between the context's saves".)
- **A lane is one function's** (the human's ruling). One rule gives a job its lane: in the order
  they began, each takes the first lane of the function it runs whose last job was over before it
  began. A function has a second lane only while two of its jobs are alive at once, never more
  lanes than the most of its jobs alive at once; jobs of different functions never share a lane,
  even one after another. A function's lanes are together, functions in the order each first began.
- **A lane's name** is the call its job runs, of the job in it where the page looks, in a
  context's words (`test("europe")`): the session tells it with the job, by the rule a context's
  is, so within a lane it changes only as what the function was given does. Where it was delegated
  (`file:line`) is in the name's title, and the name itself only until the job's record says what
  it runs. A press on it selects that job.
- **A name is the call it is** (the human's ruling), a context's and a job's by one rule:
  `test(2.4, "europe")`, the function never cut, every input in order as the page writes a value,
  in 32 characters between the brackets. An input too long whole is written by the few words the
  page has for a value in a name (a struct by its first field, `requestLeave(sara)`), `...` where
  it has none; where not even that fits, one `...` stands for it and all after it. The whole call
  is the name's title. A block, which nobody calls, is its name alone.
- **A start's line is unchanged:** one over awaits that took no time, broken where it awaited a
  context, whatever the clock did (this amends "it breaks only where the clock moved or a person
  answered"). A piece after an await is code the start really ran, a library's among it (in Leave,
  `main` going from one `await` to the next on one line: the std's lines of `runtime.once`).
- **Stacks.** A job's stack ends at its `delegate`, whose site is told; the start's frames serving it
  (`_serve`, `_runJob`) are no part of it.
- **Stepping.** Next context and Step treat a job as its context's: stepping within `purchase` walks
  its jobs' lines; `main` has none of them.

## Editing and saving

Overrules `design.md`'s "shown read only, with no editor" for `ista dev`, by the human's word.

- **One editor.** Both shells show a project file in the same editor with the same
  language-server client; the read-only viewer remains for a library's and the std's files.
  The mode no longer decides whether source is editable; the file's origin does
  (`isOfLibrary`).
- **Unsaved text is the page's.** In `ista dev` an edit lives in the page until saved, marked
  on the tab and the tree as VS Code marks it. The web shell has no unsaved state: it keeps
  each keystroke, as before.
- **Save is one frame command,** bound to Cmd/Ctrl+S, whose doing each shell gives: `ista dev`
  writes the file through the dev server; the web shell's is already done. It always prevents
  the browser's dialog.
- **The server writes only what it listed** as the project's own files, by the identity it
  listed them under, never by a path the page composes.
- **The disk stays the truth.** A watched change to a file not edited in the page replaces its
  text; to an edited one, the page keeps its text and says so, offering the disk's.
- **Build is apart.** Saving builds nothing; what is built is what is on disk, as before.

## Start from the top button

The designer's page "Run menu" (`design-run/`) overrules § The run buttons and the Start
section of § Sections: where they differ, that page is right.

- **No Start panel.** Starting a function is the top button's: an arrow joined to it opens the
  list of functions, a function opens a dialog with the form the Start section had. One form,
  moved; the list and the dialog are the frame's, fed by what the session says can be started.
- **`main` is the button itself,** so it is not in the list.
- **The arrow follows the button's state:** dimmed at Build; a new run at Run main; joining the
  running program at Stop.
- **Calls is the person's inbox:** its icon says what needs them, not "calls".

## What the timeline shows

The designer's page "Timeline filter" (`design-filter/`) overrules the checkboxes Step into
libraries and Hide returned on the timeline's bar: where they differ, that page is right.

- **One rule: a path is shown or hidden.** The person ticks paths in one tree whose roots are those
  `package.ista` and its mappings give (the compiler's reading, never a list of the page's own),
  all alike, down to the paths the program uses. Stepping and drawing both ask that one
  rule; "library" is no longer a kind of its own, only a path not ticked.
- **Hidden means absent, not blank.** A hidden path's steps take no column, its functions no
  lane, and a caller's lane runs through where it waited on them.
- **A breakpoint outranks the filter:** one set in a hidden path still stops there.
- **Hide returned is apart from the paths,** in the same dropdown.
- **The choice is the person's,** kept across reloads as the zoom is.

## Steps within a line

- **A place to stand is a span, not a line:** a statement, or a call written in it. The record
  already holds both in the order they ran; a call only has to say where it was written.
- **Step over takes a call whole,** whatever it runs inside, a lambda handed to it included.
  Step into is how one sees the lambda's body.
- **Operators are no steps:** recording built-in operations would cost every run.
- **The mark is the span** over the line's mark; a chain's call marks its own name and
  arguments, so the mark moves along the chain instead of growing.
- **Breakpoints stay by line.**
