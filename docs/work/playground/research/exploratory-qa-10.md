---
description: check by hand of P10 (ista dev edits and saves files) and P11 (Start in the top button) against their Done-when lists — both met, one wrong message after a refused save, with its steps and cause; read before closing either phase
owner: playground
status: active
applies_to: playground
last_verified: 2027-01-01
last_updated: 2027-01-01
tags: [playground, ui, qa, exploratory]
---

# Exploratory QA 10: saving files, and Start in the top button

**Verdict: approve, both.** Every line of the two Done-when lists holds in the browser. One wrong is
left (W1), a message that outlives what it says.

Tested at 006e75ab75 in Playwright's Chromium. The site's page and the shop on 4100 are the lead's. All
saving was done on a copy of the shop under an `ista dev` of my own, so nothing here was written to the
repository. Screenshots are in
`/private/tmp/claude-501/s/141799798138/scratchpad/exploratory-qa-11/`.

## P10, against its Done-when list

- **One editor:** the project's files open in the site's editor and take typing. `runtime.ista` of the
  std opens "read only" and takes none. A library's file was not opened.
- **Unsaved and saved:** an edit puts a dot on the tab and on the file's row. Taking it back removes
  the dot. Cmd+S writes exactly what is shown, and the dot goes. The key's default is prevented, in the
  editor and outside it, so the browser's dialog has no way to open. On the site it changes nothing and
  the code is still there after a reload.
- **Only listed files are written.** Posted straight to the server, `../outside.ista`, `/etc/hosts`, a
  library's and a std file's path, `./purchase.ista`, a new name, `package.json` and a link out of the
  project were each refused, and nothing was written. So was `purchase.ista` itself without the
  digest of its text. Without the token the answer is 401, from another origin 403.
- **The disk's changes:** an unedited file takes them in. An edited one keeps its text, and the page
  says so with "Load the disk's" and "Keep mine"; both do what they say. Saving before answering is
  refused. A file deleted meanwhile is said too, and "Keep mine" then Cmd+S makes it again.
- **Saving builds nothing:** the build reads "behind your code" until Build is pressed.
- **More that holds:** a byte order mark and CRLF line ends are kept. A closed tab's unsaved text is
  there when it is opened again. Leaving the page with unsaved text asks first.

## P11, against its Done-when list

- **No Start panel:** the icons are Files, Debugger and Calls, which is an inbox now.
- **The arrow and its list:** joined to the button, with a border of its own. The list has each
  function with its parameters, and no `main`. Escape and a press outside close it.
- **The dialog:** one field per parameter with its type, a struct's fields each their own. A wrong or
  missing value is marked under its field and the dialog stays. Typed values are there the next time.
  Cancel, the cross, Escape and a press outside close it. `ping()` reads "No parameters".
- **By the button's state:** dimmed at Build. At Run main the function starts a new run, alone. At
  Stop it joins: `slow` and `ping` each came beside `main`.
- **Widths:** the button, arrow, list and dialog are in sight at 1440, 1024, 800, 700, 390 and 360 px.
  In a window 420 px high the dialog is taller than the window, and scrolls to its Start.

## Wrong

**W1. "Nothing was written" stays on the page after a save that did write.**
- `ista dev`: edit `schema.ista`, change it on the disk too, press Cmd+S. The refusal is right:
  "'schema.ista' changed on the disk since the page read it: nothing was written." Now press "Keep
  mine", then Cmd+S.
- Observed: the disk has the page's text, and the message still says nothing was written. It stays
  after "Load the disk's" too, until Dismiss. `p10-stale`
- Expected: gone once the file is saved or the disk's text is loaded.
- Not held against the approve: no text is lost, and the dot on the tab tells the truth.

## Rough

- A tab can have two dots alike, one for "Unsaved" and one for "Changed since the last build". Only
  their titles tell them apart. `p10-conflict`
- Enter in a field of the dialog does nothing: Start has to be pressed. The design doesn't ask for it.

## Not reached

- Firefox, Safari, touch, a screen reader, and Ctrl+S on Windows or Linux. No test suite was run and
  no test written.

## Root cause

**A note is tied to a place in the run, not to what it is about** (W1). `use-message.ts` shows it while
the session, run, build and place are the same (`whereOf`). That suits a step's note. A save changes
none of these, so its refusal outlives the save that succeeds.
