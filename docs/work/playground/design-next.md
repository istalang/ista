---
description: the final state of the playground page after the "Next changes" design (no right panel; icon bar and side panel; plug-in panels as main-area tabs; one top button; clock on the timeline) — read before building or examining P7a to P8c
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, design]
---

# The next layout: what is built

The drawing is the reference: `design-next/` (its `README.md` first, then `NextSpec.dc.html`). This file says only what the drawing cannot: the shapes in the code, and what was decided where the drawing is silent. Where a board differs from the built timeline's buttons and tracks, the build is right (the spec's "Leave as built"). Icons stay the product's own.

## The page

Rows: top bar, middle, bottom panel. Middle columns: icon bar (48 px), side panel (272 px, dragged as the explorer is today; closed: gone), main area. No right panel, no `Side = 'code' | 'panels'`.

- **Icon bar:** Files, Start, Debugger, Calls, in that order. One side panel open at a time; pressing the open one's icon closes it. A panel's `PanelReport` count stands on its icon (Calls: the calls to answer). It replaces the files button of the editor's tab row; `Mod+B` opens and closes Files.
- **Main area:** one row of tabs over one body. A tab is a file or a plug-in's panel (below).
- **Bottom panel:** one bar: the tabs Timeline and Logs, then the open tab's buttons. Its dragged height is the whole panel's.
- **Narrow widths:** the drawing has none. The icon bar stays; under 760 px the side panel is a drawer over the main area, as the explorer is today, and the bottom panel keeps its tabs. `Segmented` Code/Panels goes with the right panel.

## Where a panel stands

One field, on the frame's own list of panels, never on a panel module: `place: 'side' | 'bottom' | 'main'`.

| Panel | Place |
|---|---|
| Start, Debugger, Calls | `side`, an icon each |
| To answer | no panel: the first section of Calls; the id `answer` is gone, its openers open Calls |
| Logs | `bottom`, beside the frame's Timeline |
| Clock | no panel: the timeline's marks and the clock button's menu; the id `clock` is gone |
| a plug-in's panel | `main` |

`session.open(id)` opens a panel wherever it stands: a side panel shows, the bottom's tab is chosen, a main one gets its tab.

## A plug-in's panels

The contract a plug-in writes is unchanged but for one word: `PlaygroundPart` gains `section` (a plural noun, "Databases"), under which its panels are listed at the foot of the Files panel, one item per panel, each `{id, title, page}` as today. Left out, the section is the package's name. Pressing an item opens the panel as a tab of the main area, beside the file tabs, titled by the panel's `title`; its count (`report`) stands at the item's right.

- The main area's tabs are a union by kind: a file, or a panel by its key (`panelKey`). Nothing a file tab does (edited dot, errors, the editor) is asked of a panel tab.
- A panel's body in the main area is drawn by the frame exactly as a plugged panel is drawn today (boundary, `PageStateScope`), without `PanelHead`.
- The database plug-in: one panel per database (`shop`), not one for all; it opens on Schema, then a tab per table with its rows, inside the panel's own body; pressing a table in the schema opens its rows. Its Statements tab is gone.

## A call shown as a line of Logs

No new channel. A stand-in already words each call (`describe`, `CallWords`); the words gain where the call is listed: in Calls (as today, the default) or in Logs. A call listed in Logs is a line of the one list, in its order among the log lines, with its noun as its kind, its panel's title (the database), its result, and its line of code; a failed one is red. Calls does not list it. Logs' filter by kind has it as a kind.

## One top button

`Build`, `Run main` or `Stop`, one button in the top bar.

- An edit builds nothing, in the web page and under `ista dev` alike (a file changed on disk included).
- The page holds one fact: whether the texts differ from the build in use. Derived from the texts and the build's own reading of them, not a flag set at each edit.
- Texts differ, nothing running: `Build`; the badge reads "Build N, behind your code". A good build: `Run main`. Building runs nothing. A build that fails keeps today's strip and the button stays `Build`.
- A program running (an endless loop included): `Stop`, also when the code is edited meanwhile; once stopped, `Build` if the texts differ, else `Run main`.
- After Stop the panels, Timeline and Logs keep what they last held, marked ended; the next start begins clean.
- The timeline has no Stop. Its play and step buttons stay, and stand a second time, smaller, in the Debugger's header: one module, mounted twice, its keys (F8 to F11) bound once by the frame, not by a mounted button.

## Clock, on the timeline

- A waiting timer is a mark on its context's track at its due time (built already); pressing it moves the clock there.
- A clock button in the toolbar opens a menu: Next due, +1 hour, +1 day, +1 week, Go to a time. They call what the Clock panel calls today.
- A move cut by a breakpoint ends there, and the page says so (`decisions.md`).

## Sections, and words removed

Start, Debugger and Calls are full-width sections that collapse, no boxes: one section component in the kit, used by the three and open to a plug-in. Start: a section per function, its inputs and Start button inside. Calls: To answer, then Answered, each with its count. `PanelHead` loses `about`; the four explanations the spec lists are deleted, with no other word put in their place.
