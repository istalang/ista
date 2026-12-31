---
description: what the "Next changes" artboards of the playground design draw, region by region — read before building or examining the left-panel layout
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, design]
---

Source: `Next.dc.html` and `next.css` of the design project. `ista.css`, which the boards also load, was not among the inputs: sizes below come from `next.css` or inline styles only.

Artboards:

| # | Title | Mount |
|---|---|---|
| 1 | "Edited: the button reads Build" | defaults (`scene="edited"`, `left="files"`, `bottom="timeline"`) |
| 2 | "Debugger on the left, clock on the timeline" | `scene="ran" left="debug" menu="1"` |
| 3 | "A database open in the main area, statements in Logs" | `scene="ran" left="files" db="shop" bottom="logs"` |
| 4 | "Left panel: Start and Calls" (780×650) | two of `scene="ran" only="left"`, `left="start"` and `left="calls"` |

Frame (`.nx`): rows `50px minmax(0,1fr) 226px`, height 900px, font 13px, dark theme (`data-theme="dark"`). Boards 1–3 preview at 1440×900. Middle row (`.mid`): columns `48px 272px minmax(0,1fr)`, 1px bottom border; with no panel open (`.mid.shut`) `48px minmax(0,1fr)`. No right-hand panel.

## Top bar

`header.top`, min-height 50px, padding 6px 16px. Left to right:

1. `.brand`: mark, "Ista".
2. Button: "Example" (muted) "Shop ▾" (▾ 10px). No handler.
3. Build badge:
   - `edited`: "Build 1, behind your code" (`bd held`).
   - `fresh`, `ran`: "Build 2, up to date" (`bd done`).
4. Spacer.
5. Primary button (`b pri`):
   - `edited`: "Build". Press: scene becomes `fresh`, build number +1.
   - `fresh`: "Run main". Press: scene becomes `ran`, time 12:09.
   - `ran`: "Run main", disabled.
6. "Reset…", disabled unless `ran`. No handler.
7. "Light" (`b gho`). No handler.

## Icon bar

`nav.act` (aria-label "Panels"), 48px wide, padding-top 4px, right border. Four buttons, each 46px high, icons 20px; the word is `title` and `aria-label`, not visible:

1. "Files"
2. "Start"
3. "Debugger"
4. "Calls"; badge "1" when `ran` (min 17×17px, amber, 5px from right, 6px from bottom).

- Open panel's button (`.on`): ink colour and a 2px inset left bar.
- Press: opens that panel; pressing the open one closes the panel (`left='none'`).

## Left panel: Files

`aside.side`, 272px (300px in board 4's `only` mode), `overflow:hidden`, no scroll wrapper in this panel.

1. Heading `.cap` (36px, uppercase 12px): "Files"; three 26×26px icon buttons (`.ib`) titled "New file", "New folder", "Collapse folders". No handlers.
2. Tree rows (`.fl`, 24px; 12px chevron column):
   - "▸ migrations" (folder; no handler).
   - "main.ista", "migrate.ista", "package-lock.ista", "package.ista", "playground.ista", "purchase.ista", "schema.ista".
   - Only "main.ista" is highlighted, and only while the code view shows. Pressing any file switches to the code view; the tab stays "main.ista".
3. Library block (`.sct`, top border, margin-top 8px):
   - Header row, 32px: "▾ library orm 0.1.0".
   - Folders, each "▸": "expressions", "migrations", "running", "schema", "sql", "statements". No handlers.
4. Spacer.
5. Databases block (`.sct`), at the panel's bottom:
   - Heading "Databases" (`.cap`).
   - "shop", right-aligned "3 tables" (`.rt2`, 12px).
   - "audit", right-aligned "empty".
   - Press: opens that database in the main area on "Schema". Highlighted while that database view shows.

Content is the same in every scene.

## Left panel: Start

Heading "Start". Then `.scr` with three collapsible sections (`.sh`, chevron "▸"/"▾"; press toggles). Same in every scene.

| Section header | Default | Body (`.ca`) |
|---|---|---|
| "main" "()" | closed | button "Start main" |
| "purchase" "(order: Order)" | open | field "product" / "String" = "tea"; field "count" / "Int" = "2"; button "Start purchase" |
| "refund" "(order: Int)" | closed | field "order" / "Int", empty; button "Start refund" |

Inputs are read-only. Buttons are `b pri`, no handlers. `.ca` padding 10px 14px 12px 26px, gap 8px.

## Left panel: Debugger

Heading "Debugger" with five buttons in it (`.cap .tb`, 22×22px, icons 14px, gap 2px): "Continue", "Step back", "Step over", "Step into", "Step out" (titles). Disabled unless `ran`. No handlers. No `.scr` wrapper in this panel.

Sections, all open by default, press header to toggle:

**"Contexts"**
- Not `ran`: "Nothing has run yet".
- `ran`, rows (name, right text):

| Name | Indent | Right | Note |
|---|---|---|---|
| "Everything" | 0 | | |
| "main" | 0 | "awaiting" | state glyph |
| "purchase" | 12px | "awaiting" | state glyph; selected (`.on`, marker in `.ar`) |
| "takePayment" (mono) | 24px | "To answer" (amber) | glyph `gl aw` |
| "timer" (mono) | 24px | "due 13:09" at 12:09, "went off 13:09" after | glyph `gl aw` |

**"Variables of purchase"** (`ran` only): "product:" `"tea"`; "count:" `2`; "total:" `9.80`.

**"Call stack"** (`ran` only): "purchase" "purchase.ista:31" (selected); "demo" "purchase.ista:12".

**"Saves"** (`ran` only): "2 Awaiting takePayment" "12:09"; "1 Awaiting db" "12:09".

**"Pause"** (every scene): one row: check glyph (`gl ck`), "At every await", "in the whole program".

No row has a handler. Rows (`.rw`) have padding-right 12px.

## Left panel: Calls

Heading "Calls". Then `.scr` with two sections, both open by default. Header count (`.n2`) right-aligned, 12.5px.

### To answer

Header "To answer", count "1" (`ran`) or "0".

- Not `ran`: "Nothing to answer".
- `ran`, one card (`.ca`):
  1. "takePayment" (mono); right badge "Nobody yet" (`bd held`).
  2. "{order: 1, total: 9.80}" (mono 12.5px).
  3. Link "purchase.ista:31".
  4. Segmented control: "Answer" (selected), "Fail as expected", "Crash".
  5. Field "receipt" / "String", empty, read-only.
  6. Button "Send answer" (`b you`).

### Answered

Header "Answered", count "2" (`ran`) or "0".

- Not `ran`: "No calls yet".
- `ran`, two cards, a top border between them:

| Name | Badge | Value line | Link |
|---|---|---|---|
| "stockLevel" | "Stand-in" (`bd sim`) | `("tea") → 38` | "purchase.ista:24" |
| "exchangeRate" | "Real service" (`bd real`) | `("EUR") → 1.08` | "purchase.ista:22" |

No control in Calls has a handler except the two section headers.

## Main area: code tabs and editor

Tab strip `.ets`, 36px, bottom border:

1. "main.ista" (`.et`, mono 12.5px). `edited`: 8px dot after the name, title "Changed since the last build". Press: code view.
2. Database tab: icon and database name; present once a database has been set (`db` prop or a press in Databases). Press: database view.
3. Right edge, code view only: "No errors" (`.er2`, 12.5px).

Active tab (`.et.on`): code background and 2px inset top bar. No close control.

Editor (`.scr` > `.cde`, 12.5px). Each line `.cl`: breakpoint button (22×22px, 10px dot, aria-label "Breakpoint"), line number (34px, padding-right 14px), highlighted source.

- Breakpoint set on line 16 by default, in every scene. Press toggles; hover shows a light dot.
- `ran`: line 18 is marked current (`.cl.at`).

Source, 18 lines:

```
# The shop in a playground, on a scratch database.

from '/std/log' import * as log
from '/std/runtime' import * as runtime
from '/lib/orm/migrations/apply' import apply
from '/lib/orm/migrations/plan' import withLibrary
from '/lib/orm/running/database' import db
from '/lib/orm/sql/errors' import DbError
from './migrations/all' import migrations
from './purchase' import demo, Receipt

live async fn main() -> Result<Receipt?, DbError>:
  const all = match withLibrary(migrations):
    case Err(why): panic(`${why}.`)
    case Ok(all): all
  if await apply(db, all, fn name: log.info(`Applied ${name}`)) is Err(why):
    panic(`${why}.`)
  await runtime.once("purchase") demo()
```

## Main area: a database

`.dbs`, padding 14px 18px, gap 14px, scrolls.

Segmented tablist (`.seg`): "Schema", then one tab per table with its row count: "orders 1", "products 3", "stock 3". `audit`: "Schema" only.

### Schema

`.dg`, height 330px. Table boxes (`button.bx`, width 200px), title then column / type lines. Press: opens that table's tab. Hover: border colour change.

| Box | left, top | Columns (name type) |
|---|---|---|
| "orders" | 300, 24 | "id" "key"; "product" "ref"; "count" "int"; "total" "decimal"; "paid" "bool" |
| "products" | 24, 24 | "id" "key"; "name" "text"; "price" "decimal" |
| "stock" | 24, 180 | "product" "key, ref"; "left" "int" |

Two connector lines (`.ln`): 76×2px at (224, 91), between products and orders; 2×51px at (123, 129), between products and stock. `audit`: no boxes, no lines, no words.

### Table tabs and rows

`.tw` table; each `th` is the column name with its type in `small`. No handlers.

- orders: `1 | tea | 2 | 9.80 | false`
- products: `tea | Green tea | 4.90`; `cup | Cup | 7.50`; `pot | Teapot | 24.00`
- stock: `tea | 38`; `cup | 12`; `pot | 4`

## Bottom bar and tabs

`section.bot`, 226px. Bar `.bar`: 42px, bottom border, padding 0 14px 0 16px, gap 4px. First: tabs "Timeline", "Logs" (`.bt`, 12px uppercase, 20px apart; active has a 1px underline). Press switches. The rest of the bar and the body below depend on the tab.

## Timeline toolbar

`.tb` buttons 32×32px; separators 1×20px, margin 0 8px. Every button here is disabled unless `ran`.

1. Tabs "Timeline", "Logs".
2. Separator.
3. "Continue"
4. "Step back"
5. "Step over"
6. "Step into"
7. "Step out"
8. Separator.
9. Context button, title "Switch context".
10. Context name (`.ctl`, muted, no wrap): "purchase" (`ran`) or "No other context".
11. Separator.
12. "Forward"
13. Clock button, title "Move the clock" (`.tb.w`, 46px, icon and "▾"; `.on` background while open).
14. `.now` (15px, margin 0 12px 0 8px): "Thu 31 Dec 2026, 12:09"; "…, 13:09" after a move.
15. Note (`.nt`, fills): "Paused in purchase." (`ran`, 12:09) / "Clock moved to 13:09." (`ran`, 13:09) / "Nothing is running."
16. `.hd`: check glyph, "Step into libraries".

Titles 3–13 are not visible text. Only the clock button has a handler (toggles its menu).

### Clock menu

`.cm` (`role="menu"`), shown when `menu` is set, `ran`, and the tab is Timeline. 270px wide, padding 5px, 8px above the clock button, left-aligned with it. Items min-height 32px.

1. "Next due", right "purchase, 13:09" (only while time is 12:09). Press: time 13:09, menu closes.
2. Separator (with 1).
3. "+1 hour". Press: time 13:09, menu closes.
4. "+1 day". No handler.
5. "+1 week". No handler.
6. Separator.
7. Label "Go to", read-only input "2026-12-31 18:00" (28px, mono 12px).

## Timeline tracks

`.trk`, `overflow:hidden`, header column `--hd:250px`.

- Ruler row (`.tr.rl`): `ran` has "12:09" at x=18 and "13:09" at x=608 (x from the track area's left); otherwise empty.
- Not `ran`: one row, "Nothing has run yet".
- `ran`, two rows, each: indent, state glyph, name; bar (`.br`); event marks (`button.ex.sv`, amber, word in `title`/`aria-label`, no handler).

| Row | Indent | Bar x, width at 12:09 / 13:09 | Events (x: title) |
|---|---|---|---|
| "main" | 0 | 60, 360 / 590 | 60: "main started"; 170: "Awaiting purchase" |
| "purchase" (selected, `.tr.on`) | 14px | 170, 250 / 480 | 170: "Started"; 290: "Awaiting db"; 420: "Awaiting takePayment"; 650: "Timer went off" (13:09 only) |

- Due-timer mark, on "purchase" at 12:09 only: a span `.bd2` from x=420, width 218px; then button `.due` at x=650 (margin-left −12px, 23px high): 23px outlined circle with clock icon, text "due 13:09", ice colour, hover fill. Title "Move the clock to 13:09". Press: time 13:09.
- Now line (`.nowl`): x = 250px + 420 at 12:09, + 650 at 13:09.

## Logs

Bar, after the tabs: spacer, then (`.bar .row`, gap 6px):

1. Input, placeholder "Filter" (aria-label "Filter logs"), 220×25px. No handler.
2. Select (aria-label "Show"), 25px: "Everything" (default), "Logs", "Statements". "Logs" keeps kind `info`; "Statements" keeps all other rows, the failed one included.
3. Icon button "Clear" (26×26px). No handler.

List `.lgl`, padding 4px 0, scrolls. No column header row. Row `.lr`: columns `76px 74px minmax(0,1fr) 200px 130px`, gap 12px, padding 3px 16px, mono 12.5px; hover background; rows are buttons with no handler. Columns: time (muted), kind, message, result (muted), source (ice, right-aligned).

| Time | Kind | Message | Result | Source |
|---|---|---|---|---|
| 12:09 | info | Applied 001_create_shop | | main.ista:16 |
| 12:09 | shop | select * from products where id = $1 | 1 row read | purchase.ista:20 |
| 12:09 | info | Buying 2 of tea | | purchase.ista:24 |
| 12:09 | shop | update stock set left = left - $2 where product = $1 | 1 row written | purchase.ista:26 |
| 12:09 | shop | insert into orders (product, count, total) values ($1, $2, $3) | 1 row written | purchase.ista:28 |
| 12:09 | audit | insert into events (kind) values ($1) | no such table: events | purchase.ista:29 |

- Kind colour: log rows ice; statement rows (`.lr.st`, kind is the database name) amber.
- Failed row (`.lr.bad`, the last): error-tint background, kind and result in error colour.
- Not `ran`: no rows, "No logs yet" (padding 8px 16px).

## Scenes and props

A press sets component state, which overrides the matching prop.

| Prop | Values (default) | Changes |
|---|---|---|
| `scene` | `edited` (default), `fresh`, `ran` | `edited`: "Build 1, behind your code", "Build" button, dot on "main.ista". `fresh`: "Build 2, up to date", "Run main" enabled. `fresh` and `edited`: run controls and "Reset…" disabled, empty words in Debugger, Calls, Timeline, Logs. `ran`: "Run main" disabled, Calls badge "1", contexts, calls, tracks, logs filled, line 18 current |
| `left` | `files` (default), `start`, `debug`, `calls` | Which panel shows; state may also be `none` |
| `bottom` | `timeline` (default), `logs` | Bottom tab, its toolbar and body |
| `db` | unset (default), `shop`, `audit` | Set: database tab exists and the database view is shown |
| `menu` | unset (default), `"1"` | Clock menu open |
| `only` | unset (default), `"left"` | Set: only icon bar and panel, columns `48px 300px`, height 600px; board 4 frames each at 350×600px with 1px border, radius 10px, 28px apart, 24px padding |

## Not drawn

- `ista.css`: not supplied, so no sizes or looks for `.top` contents, `.b`, `.bd`, `.sh`, `.rw`, `.fd`, `.seg`, `.tr`, `.th`, `.br`, `.bd2`, `.nowl`, `.gl`, `.tw`, `.dg` boxes and lines, colour tokens.
- Phone or narrow width: no media query in `next.css`.
- Light theme: "Light" button only.
- Resize handles for panel or bottom area.
- Contents of the "Example" menu; what "Reset…" opens.
- Tabs for files other than "main.ista"; closing a tab; contents of any folder; new file or folder naming.
- Editor or build errors (only "No errors").
- A running (not paused) or finished run.
- Context switcher list.
- Form for "Fail as expected" or "Crash"; a second pending call.
- Empty words for the `audit` database or a table with no rows.
- A filter with no matching log rows; what a log row or timeline event press does.
- "+1 day", "+1 week", "Go to" results.
- Horizontal scrolling of the timeline; vertical scroll wrapper for Files and Debugger.
