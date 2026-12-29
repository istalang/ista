---
description: second round of engineering feedback to the designer on the playground UI design — what the revision settled, the few things still untrue or missing, each with its reason; read with the design canvas open, after designer-feedback-1.md
owner: toolchain
status: active
applies_to: playground UI design, canvas version 1798558343
last_updated: 2026-12-29
tags: [playground, ux, feedback]
---

# Playground UI design: engineering feedback, round 2

The revision answers round 1 almost entirely: the example text is exact, every line number
quoted on the canvas matches it, `main` is unsaved, `finish` sits in the call stack, and the new
states (refused start, stopped, stayed on a build, restarted, no panel, replay limit, many
contexts, the picker, the editor) are what we asked for. What is left is short.

## 1. Three more things about how it behaves

### 1.1 When a call crashes, the run ends
Answering a call with "make it crash" does not fail the context that asked. The call is made on
the context's behalf by the unsaved part of the program, so the crash lands on `main`: `main`
fails and the run ends. The contexts are untouched, each still at its last save, and the next
start would carry them on. An *expected* failure (the call returns "could not send") is an
ordinary answer and ends nothing.

### 1.2 Running has two states, not three
The canvas has a third state, neither playing nor paused, where answers pass at once but timers
wait. We would like two:

- **Playing:** answers pass as they come. When nothing can happen except a timer, and nothing is
  waiting for the person, the clock jumps to that timer.
- **Paused:** nothing passes. Forward lets exactly one answer or timer through.

"Waiting for the person" means an open row in To answer, or a stand-in saying it has something
open (an inbox with a task). While anything is open, Play never moves the clock by itself; the
person can still move it by hand. *Why:* otherwise Play runs past every deadline of a question
the person has not looked at yet, which on the developer's machine means a reminder every two
days for ever.

### 1.3 A save is shown at your own line
A library function may wait several times inside itself. Each of those is a save, shown at the
line of *your* code that called the library. So two dots on one line are true, as on `init`
line 47. Round 1 said "one dot per await you wrote"; this is the exact rule.

## 2. Still untrue

1. **StateFailed: the wrong thing fails.** It shows "requestLeave, sara" failed at line 28 with
   `main` still awaiting, and the form says "The context fails."
   *Why:* §1.1. Please show `main` failed and the run ended, the two contexts "at their last
   save", and reword the form: "The run ends. Contexts keep their last save."
2. **"Failed" listed among the saves.**
   *Why:* a stretch of code that fails is never saved; the last save is the one before it.
3. **After Stop, three places lose what they held:** the Clock ("Nothing is due"), App as Omid
   ("Nobody needs a decision from you", while his Inbox shows two tasks), and the debugger's
   "awaiting" of each context.
   *Why:* after Stop every panel shows what it last held, marked ended. The line-by-line replay
   and the variables stay too: the recording is kept by the page's side, not thrown away with
   the program.
4. **`main`'s variable `sara` reads "no answer yet" after that context returned.**
5. **`managerOf` on the call stack** (replay, line 32).
   *Why:* an outside call has no line of Ista behind it. The stack holds only functions of the
   program and its libraries; outside calls are in Calls.
6. **`boss` visible outside its `case`.**
   *Why:* a variable exists only inside the block that declares it.
7. **StateLoop lights line 13 while saying "it has not reached an await".**
   *Why:* line 13 is an await, and this program has no endless loop. Please use a two-line
   program that has one (`while true:` with nothing inside).
8. **"The stand-in for mail did not start", with the program running on.**
   *Why:* a stand-in that half works would answer some calls wrongly. If one fails to start, the
   program does not start either, and the page shows the stand-in's error with "try again".
9. **"Keeps its latest 24 steps."** Please drop the number: "keeps its latest steps".
   *Why:* the limit is by size, so the count differs from one context to the next.
10. **The refused start still offers "Start requestLeave"** in the Start panel.
    *Why:* nothing can start until the missing call is answered. Disabling "Run main" before any
    press, as you drew, is right: we know it as soon as the build is ready.

## 3. Small

1. **A new build, when nothing has run:** say that the page moved to it by itself.
2. **"Lines may have moved"** also on the developer's machine: the Source section and every
   `file:line`.
3. **Lost connection:** the timeline's marks should not act either.
4. **Picking another example** over edited code should ask first.
5. **Logs:** a fourth level, Debug, and each line's extra fields (a log line may carry named
   values beside its text).
6. **The trust line** disappears at phone width; either keep it or list it in Words as dropped.
7. **One name per action:** "Run main" and "Start main" are both used; so are "Run app" and
   "Start init". On the developer's machine an app has no `main`: its header has no run button
   of ours, and what starts an app belongs to the platform's own panel.
8. **A context started from the Start panel** needs a name like any other; we will give it one
   ("requestLeave 1").
9. **Blocks:** an example of a choice value.

## 4. Removed, and we would like back

1. **A local artboard with a context selected,** so Source and Variables are drawn there too.
2. **A context started by another context** (the chain artboard). It still happens; only `main`
   cannot be a parent in the old sense.
3. **Database on the website.** The example on the canvas has no tables, so it is right that its
   tabs have none; please keep one website artboard for an example that does. We owe you that
   example text.

Removed and fine: the seven-day ribbon; "no longer needed, not saved" (variables now come from
the recording, which has them all); withdrawn tasks, until the inbox is built.

## 5. Ours to settle, no action for you

- **Keys.** F8 and Shift F8 already mean "next problem" inside the editor. We will choose the
  final keys while building and tell you.
- **Editor colours.** We will map your colour names onto the names our language server gives.
- **Calls grouped by library:** the group is the library that answers the call.
- **"See in Database", "Open in Inbox", "askManager → Inbox":** kept; a panel can open another
  panel at one item.
- **A log row going to its line:** kept; it may arrive after the first version.
- **"This library brings no panel":** kept; a stand-in may have no panel.

## 6. Fewer artboards, please

The canvas has grown to 66 artboards, and one source component draws all of them, the later
plug-ins included. The people who build from it read that source, so everything on the canvas
is in front of them whether they need it or not. Please cut it to the minimum:

1. **Two canvases.** One for what is built now: the frame, the debugger, the built-in panels,
   the database panel, the states, the components. A second for the later plug-ins (the app by
   person, side by side, inbox, screens, what is declared, web requests, mail), with their sample
   data moved out of the first. Builders open only the first.
2. **One artboard per layout or state, never per sample.** Sara, Omid and Lena as three
   artboards of one panel are one artboard. A panel's empty, filled and failed states can share
   one artboard, stacked.
3. **No artboard for what a token or a table already says.** Light and dark are the tokens; one
   artboard in the other theme is enough. The widths table in Words covers the tablet.
4. **Messages as one list.** Where only the message strip changes (new build, stayed, restarted,
   lost connection, refused start), one artboard listing the strips, and a full artboard only
   where the rest of the page changes too.

What we need on the first canvas, about twenty-five artboards:

- **Frame (5):** website on first visit; website with a context selected; developer's machine
  with a context selected; phone; half a screen.
- **Debugger (4):** paused; replay with call stack and variables; the replay limit; many
  contexts.
- **States (7):** compiling; code that does not compile (website, developer's machine, first
  build); the run ended by a crashed call; an endless loop; stopped; the list of message strips.
- **Built-in panels (6):** to answer, with the form open; start, with a function open; clock;
  calls; logs; a panel that broke, a stand-in with no panel and one that failed to start, on one
  artboard.
- **Database (4):** rows; statements, one failed; schema; no rows and no tables, on one.
- **Others (3):** the example picker; the editor; components and words.
