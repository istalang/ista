---
description: first round of engineering feedback to the designer on the playground UI design — what cannot be built as drawn, what is missing, what needs an answer, and what was adopted as drawn; read with the design canvas open
owner: toolchain
status: active
applies_to: playground UI design, canvas version of 2026-12-29
last_updated: 2026-12-29
tags: [playground, ux, feedback]
---

# Playground UI design: engineering feedback, round 1

The frame, the timeline, the panel list, the words and the component set all fit what we are
building, and we are taking them as drawn. Below is only what has to change or be added.
Items marked **(pending)** wait for a product decision; we will confirm them.

## A. Cannot work as drawn

1. **The example program.** `askManager` and `notify` are drawn as ordinary calls answered by
   hand. Only a call declared `async` can wait for a person; an ordinary one that nothing
   implements stops the program from starting. We will send a checked version of the example.
   Please also draw that refused start: "main cannot start: nothing answers `x`".
2. **`main` is not a context.** It is ordinary code that is never saved: no save dots, no "saved"
   wording for it. It still has a track, awaits, variables and line-by-line replay. Only the
   long-lived pieces it starts (a leave request) have saves.
3. **After Stop, nothing continues.** Stopping ends the program and everything standing in for
   its services with it. What the panels showed stays visible to read, marked as ended; the next
   start begins clean, as after Reset. Rows, mail and the clock do not carry over. **(pending)**
4. **Save reasons are mechanical.** We cannot know "Sent a reminder, awaiting again". We know
   "awaiting `askManager`, line 27", "returned", "failed". Please word the saves that way.
5. **"A plug-in does not know the line" is not so.** Every call, statement and task knows the
   context and the line it came from. Please add the line to rows in Calls, Statements and tasks,
   and make it one action from any of them to that line (today it is two, and lands on where the
   context is now).
6. **Database calls in Calls.** The program does not call `people.get`; the library sends SQL.
   Calls would show one entry per statement. Please draw those grouped under the library, with a
   way across to the statement in Database.
7. **"Go to" (Ctrl K)** can list panels, contexts and starts. Tables and people belong to
   plug-ins; leave room for them, but not in the first version.
8. **Seeded rows.** "Filled by the stand-in when the build started" has no source: a scratch
   database starts empty and holds what the program wrote. Please drop the line.
9. **"Written by" on each row** is not available per row. It is per statement, in Statements.
10. **Shift F5** is the browser's own reload. Please pick another key for "stop every run".
11. **Blocks, the sentence "authors pass data; the frame draws it".** Plug-in authors write their
    panel as a React component built from these blocks. Nothing changes in the blocks themselves;
    it means a panel may also contain something that is not a block.

## B. Works, with a rule you should know

1. **Pause is for everything.** A pause holds the whole program, not one context. Forward lets
   exactly one thing happen: the next answer or timer due, across all contexts. Please make the
   pause and the step read as global, with the selection only choosing what is shown.
2. **"Every await" and "Every save"** would look the same almost always. We propose keeping one
   step size, "Every await", plus line-by-line replay; saves stay as dots on the timeline.
   **(pending)**
3. **A new build.** "Switch to build 4 / Stay on build 3" is kept: switching starts clean. When
   nothing has run yet the page switches by itself. Please add how the person switches later
   after choosing Stay, and reconcile the local line "follows every save". **(pending)**
4. **A context on an older build.** Its lines belong to the older text. When one is selected
   while the code has moved on, the code shown is that build's, read only and marked.
5. **Replay has a limit.** Line-by-line steps are kept per context up to a size. Please draw
   "earlier steps are no longer kept".
6. **The call stack** at a wait is likely available, library frames included; we confirm after
   the prototype. Keep it removable.
7. **"Who answers `notify`? Stand-in / I will"** is kept, for `async` calls only. "Always answer
   this way" is how a rule is made: please draw it on the answer form, and where rules are seen
   and removed.
8. **Start forms** open empty and remember what was last typed; there are no prefilled values.
9. **Values in words.** The language's own kinds (time, duration, timer, queue, list, record,
   choice) get a readable form. A library's kinds show as their fields.
10. **The clock** starts at the real time when the session starts, then stands still. Please show
    the year.
11. **Stand-in or real service** is known for every call, and so is "you". "You, as Omid" comes
    from the plug-in.

## C. Missing

1. **Forms beyond text and yes/no:** lists, maps, choices (with their own fields), nested
   records, absent optional values, dates, durations, exact decimals, large whole numbers; a kind
   with no form takes raw data and says why.
2. **Errors:** a list when there are several, each going to its line; the first build failing
   with no earlier one; broken code on the developer's machine.
3. **An example picker** on the website.
4. **Time:** move forward by any amount, or to a date.
5. **The timeline at scale:** timers milliseconds apart and months apart on one run; saves at
   the same moment; twenty contexts; several runs.
6. **Database:** the next page of rows; a statement that failed; long text in a cell; no tables
   declared.
7. **A context's wait:** since when, beside until when.
8. **What one step is,** visible without hovering.
9. **A call answered by a real service** in a real artboard (it exists only as a badge), and the
   local trust line naming all three cases: a stand-in answers, your project's real connection
   answers, or nobody does and it waits for you.
10. **Lost connection, two endings:** the same session comes back; or the local program
    restarted and the session is gone. While lost, nothing on the page can be clicked into.
11. **A plug-in that has no panel,** and one whose stand-in failed to start (not only a panel
    that fails to draw).
12. **Whether anything survives a reload** on the developer's machine.
13. **The editor** is Monaco: please give it the colours of both themes (text, selection, error
    underline, completion list, hover card).

## D. Adopted as drawn (no action)

Play moving time by itself until something needs the person; the selected context filtering
every panel; counts and error marks on panel tabs; each panel naming its library and version;
"askManager → Inbox" from a wait to the panel that ends it; contexts nested under the one that
spawned them and named by function and first input; the Logs panel; "running for 6 seconds, it
may be an endless loop"; a reload keeping the code; "Undo that edit"; "Reload this panel" and
"Copy the error"; the read-only source on the developer's machine; the widths table; the words.
