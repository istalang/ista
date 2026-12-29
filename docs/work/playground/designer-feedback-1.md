---
description: first round of engineering feedback to the designer on the playground UI design — what cannot be built as drawn, the simplifications asked for, what is missing and what was adopted as drawn; read with the design canvas open
owner: toolchain
status: active
applies_to: playground UI design, canvas version of 2026-12-29
last_updated: 2026-12-29
tags: [playground, ux, feedback]
---

# Playground UI design: engineering feedback, round 1

The frame, the timeline, the panel list, the words and the component set all fit what we are
building, and we are taking them as drawn. Below is only what has to change or be added.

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
   start begins clean, as after Reset. Rows, mail and the clock do not carry over.
4. **Save reasons are mechanical.** We cannot know "Sent a reminder, awaiting again". We know
   "awaiting `askManager`, line 27", "returned", "failed". Please word the saves that way.
5. **"A plug-in does not know the line" is not so.** Every call, statement and task knows the
   context and the line it came from. Please add the line to rows in Calls, Statements and tasks,
   and make it one action from any of them to that line (today it is two, and lands on where the
   context is now).
6. **Database calls in Calls.** The program does not call `people.get`; the library sends SQL.
   Calls would show one entry per statement. Please draw those grouped under the library, with a
   way across to the statement in Database.
7. **Seeded rows.** "Filled by the stand-in when the build started" has no source: a scratch
   database starts empty and holds what the program wrote. Please drop the line.
8. **"Written by" on each row** is not available per row. It is per statement, in Statements.
9. **Shift F5** is the browser's own reload. Please pick another key for "stop every run".
10. **Blocks, the sentence "authors pass data; the frame draws it".** Plug-in authors write their
    panel as a React component built from these blocks. Nothing changes in the blocks themselves;
    it means a panel may also contain something that is not a block.

## B. Simplifications we ask for

Each of these costs more to build than it gives in a first version. Please remove them, or mark
them "later" so the frame keeps room.

1. **One step size.** Drop "Every save". Keep "Every await" and line-by-line replay; saves stay
   as dots on the timeline.
2. **One run at a time.** No "Run 1, Run 2": what is on the page is everything since the last
   reset or build. The context select starts at "Everything".
3. **"Go to" (Ctrl K):** later.
4. **The call stack:** later.
5. **"Who answers `notify`? Stand-in / I will", and rules ("always sent"):** later, with the
   web-requests plug-in, where they belong.
6. **"Undo that edit":** drop; the editor's own undo does it.
7. **The timeline's axis:** events in their order, each labelled with its time, rather than a
   scale of days. It then needs no zoom, and timers a millisecond or a month apart both fit.
8. **Code that has moved on.** While the text differs from the running build, the marks on lines
   are dimmed with "lines may have moved"; no second, read-only copy of the older text.
9. **Lost connection:** one state. When the connection returns the page carries on, or says
   "the program was restarted; this is a fresh session".

## C. Works, with a rule you should know

1. **Pause is for everything.** A pause holds the whole program, not one context. Forward lets
   exactly one thing happen: the next answer or timer due, across all contexts. The selection
   only chooses what is shown.
2. **A new build.** "Switch to build 4 / Stay on build 3" is kept: switching starts clean. When
   nothing has run yet the page switches by itself. Please add how the person switches later
   after choosing Stay, and reword the local line "follows every save".
3. **Replay has a limit.** Line-by-line steps are kept per context up to a size. Please draw
   "earlier steps are no longer kept".
4. **Start forms** open empty and remember what was last typed; there are no prefilled values.
5. **Forms need no further design.** The fields in Blocks are enough; we build the forms for
   every kind of value from them.
6. **Values in words.** The language's own kinds (time, duration, timer, queue, list, record,
   choice) get a readable form. A library's kinds show as their fields.
7. **The clock** starts at the real time when the session starts, then stands still. Please show
   the year.
8. **Stand-in or real service** is known for every call, and so is "you". "You, as Omid" comes
   from the plug-in.

## D. Missing

1. **Errors:** a list when there are several, each going to its line; the first build failing
   with no earlier one; broken code on the developer's machine.
2. **An example picker** on the website.
3. **Time:** move forward by any amount, or to a date.
4. **Many contexts:** twenty tracks on the timeline and in the context select.
5. **Database:** the next page of rows; a statement that failed; long text in a cell; no tables
   declared.
6. **A context's wait:** since when, beside until when.
7. **What one step is,** visible without hovering.
8. **A call answered by a real service** in a real artboard (it exists only as a badge), and the
   local trust line naming all three cases: a stand-in answers, your project's real connection
   answers, or nobody does and it waits for you.
9. **A plug-in that has no panel,** and one whose stand-in failed to start (not only a panel
   that fails to draw).
10. **Whether anything survives a reload** on the developer's machine.
11. **The editor** is Monaco: please give it the colours of both themes (text, selection, error
    underline, completion list, hover card).

## E. Adopted as drawn (no action)

Play moving time by itself until something needs the person; the selected context filtering
every panel; counts and error marks on panel tabs; each panel naming its library and version;
"askManager → Inbox" from a wait to the panel that ends it; contexts nested under the one that
spawned them and named by function and first input; the Logs panel; "running for 6 seconds, it
may be an endless loop"; a reload keeping the code; "Reload this panel" and "Copy the error";
the read-only source on the developer's machine; the widths table; the words.
