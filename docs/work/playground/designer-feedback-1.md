---
description: first round of engineering feedback to the designer on the playground UI design — how the language really behaves (with a checked example), then each change asked for with its reason; read with the design canvas open
owner: toolchain
status: active
applies_to: playground UI design, canvas version of 2026-12-29
last_updated: 2026-12-29
tags: [playground, ux, feedback]
---

# Playground UI design: engineering feedback, round 1

The frame, the timeline, the panel list, the words and the component set all fit what we are
building, and we are taking them as drawn (§6 lists what needs no action). Most of what has to
change comes from things the brief did not explain well enough about the language. So this
starts with how a program really behaves, on your own example, and every item after it says why.

## 1. How an Ista program behaves

### 1.1 The example, as it really reads

Your leave request, corrected so that it compiles and runs. Please use this text in the code
pane; §1.2 to §1.6 explain the differences.

```ista
from '/std/log' import * as log
from '/std/runtime' import * as runtime, Runtime
from '/std/time' import * as time

struct LeaveRequest { employee: String, from: String, days: Int }
struct Decision { by: String, approved: Bool, note: String? }

extern fn managerOf(employee: String) -> String
extern live async fn askManager(req: LeaveRequest) -> Decision
extern live async fn notify(person: String, text: String) -> Result<String>

live async fn main() -> Array<String>:
  const store = await Runtime.open(runtime.hostStore())
  const sara = runtime.once("leave-sara") requestLeave(
    LeaveRequest{employee: "sara", from: "2026-03-09", days: 3}
  )
  const reza = runtime.once("leave-reza") requestLeave(
    LeaveRequest{employee: "reza", from: "2026-03-16", days: 5}
  )
  [await sara, await reza]

ista async fn requestLeave(req: LeaveRequest) -> String:
  const reply = runtime.delegate askManager(req)
  log.info(`Asked about leave for ${req.employee}`)
  let reminders = 0
  while true:
    const reminder = time.delay(2d)
    await select:
      case reply as decision: return await finish(req, decision)
      case reminder:
        reminders += 1
        const boss = managerOf(req.employee)
        log.warn(`No answer yet, reminding ${boss}`)
        _ = await runtime.delegate notify(boss, `Still waiting: ${req.employee}`)

ista async fn finish(req: LeaveRequest, decision: Decision) -> String:
  if not decision.approved:
    _ = await runtime.delegate notify(req.employee, `Declined by ${decision.by}`)
    return "declined"
  _ = await runtime.delegate notify(req.employee, `Approved by ${decision.by}`)
  log.info(`Leave approved for ${req.employee}`)
  "approved"
```

The database is left out of this text: tables come from a library, and the example with it is a
second file we will send when the database panel is built.

### 1.2 Two kinds of code: saved and not saved

- **`main` is ordinary code.** It lives in memory, is never saved, and is gone when the program
  stops. It is the program's front door.
- **A context is saved code.** `main` starts each leave request under a name (`leave-sara`,
  `leave-reza`). Each is a context: at every `await` its state is written down, which is why it
  can wait two days. This is the part of the language people come to see.
- So the page has **one unsaved thing (`main`) and any number of contexts**. Both await, both
  have variables, both can be replayed line by line. Only contexts have saves.
- A function a context calls (`finish`) is not a new context. It is one more line in that
  context's **call stack**: while `finish` waits for `notify`, `requestLeave` sits beneath it.
  A context does appear under another when it was started by it, as you drew.

### 1.3 Two kinds of call to the outside

- **A call that can wait** is declared `extern live async fn` (`askManager`, `notify`). It may
  stay unanswered for as long as it takes, so a person can answer it.
- **A call that cannot wait** is declared `extern fn` (`managerOf`). It must answer on the spot,
  inside the line that calls it. It can never appear as "waiting", and a person cannot be asked.
- What follows: if nothing answers an `extern fn`, the program cannot start at all. If nothing
  answers an `extern live async fn`, it becomes a row in "To answer".

### 1.4 Who answers a call

- Each library a program uses comes with the code that answers its calls. When that code also
  brings a panel, it is a **stand-in** (your word, and a good one): the database panel is the
  face of the thing that answers the database's calls.
- A program does not call the database by table. It calls its library, and the library sends
  **SQL statements** to the outside. The outside only ever sees statements.
- The stand-ins run together with the program, as one unit (§1.5).

### 1.5 What runs, and what Stop does

- The program and its stand-ins run in one sealed box, apart from the page. That is what lets us
  stop a program stuck in an endless loop: we throw the box away.
- Throwing it away takes the stand-ins with it: the scratch database, the mail, the inbox.
  Nothing can be paused inside the box and nothing survives it. The page still holds the last
  thing each panel showed.
- A new build also means a new box.

### 1.6 Time, pausing and replay

- Every answer and every timer passes through the playground on its way to the program. So the
  playground decides when each one arrives. **Pause** means "hold them all"; **one step** means
  "let the next one through"; **Play** means "let them through, and move the clock to the next
  timer when nothing else is due".
- The program is never frozen in the middle of a line. Between two awaits it simply runs.
- While it runs, it records what it did: each line, the values it changed, each call and return.
  **Replay** walks that record, forward and back. It is a recording, which is why it also knows
  the call stack and the variables at every step.

## 2. Cannot work as drawn

1. **The example text.** Replace it with §1.1.
   *Why:* as drawn, `askManager` and `notify` are calls that cannot wait (§1.3), so the program
   would refuse to start. Please also draw that refusal: "main cannot start: nothing answers
   `managerOf`".
2. **`main` drawn as a context with saves, "saved" and "finished, saved".**
   *Why:* `main` is never saved (§1.2). Give it its own track with awaits, variables and replay,
   but no save dots and no saved wording.
3. **A function a context calls is a line in its call stack, not a context.** In the new text
   that is `finish`. Any child context on the canvas that is really a plain call moves there.
   *Why:* §1.2. Only something started under its own name is a context.
4. **After Stop, rows, mail and the clock stay and the next start continues over them.**
   *Why:* Stop throws the box away, stand-ins included (§1.5). Show what the panels last held,
   marked as ended; the next start begins clean, exactly as after Reset.
5. **Save reasons written as a story** ("Sent a reminder, awaiting again").
   *Why:* nobody tells us what a stretch of code meant. We know mechanical facts: "awaiting
   `askManager`, line 23", "awaiting timer, due Wed 4 Mar", "returned", "failed".
6. **A save dot for every save.** One dot per `await` the person wrote.
   *Why:* the language saves more often than the code shows; one request with two visible waits
   writes about ten saves, most of them bookkeeping. We hide those.
7. **"A plug-in does not know the line"** (Blocks), and rows in Calls, Statements and tasks
   without their line.
   *Why:* the playground records the context and the line of every call, whoever answers it, and
   gives both to the panel. Please add the line, and make it one action from a row to that line.
   Today it takes two, and lands on where the context is now, not where the call was made.
8. **Calls listing `people.get` and `leaves.insert`.**
   *Why:* the outside sees SQL statements, not table operations (§1.4), so Calls would hold one
   entry per statement. Please group them under their library, with a way across to the
   statement in Database.
9. **"Filled by the stand-in when the build started."**
   *Why:* a scratch database starts empty and holds only what the program wrote. There is no
   seed.
10. **"Written by" on every row.**
    *Why:* we know which context sent each statement, not which statement last touched each row.
    "Written by" belongs in Statements.
11. **Shift F5 for "stop every run".**
    *Why:* it is the browser's own reload.
12. **"Authors pass data; the frame draws it"** (Blocks).
    *Why:* a plug-in author writes the panel as a React component built from your blocks. The
    blocks stay as they are; a panel may also hold something that is not a block.

## 3. Simplifications we ask for

Each costs more to build than it gives in a first version. Please remove it, or mark it "later"
so the frame keeps room.

1. **Drop "Every save"; keep "Every await".**
   *Why:* a step is "let the next answer or timer through" (§1.6). A save happens at an await,
   so the two would look the same almost always. Saves stay as dots on the timeline.
2. **One run at a time: no "Run 1, Run 2".**
   *Why:* one box at a time (§1.5). What is on the page is everything since the last reset or
   build. The context select starts at "Everything".
3. **"Go to" (Ctrl K): later.**
   *Why:* tables and people belong to plug-ins, and the playground itself knows nothing about
   them; a palette over plug-ins' things needs a contract we do not want to fix yet.
4. **"Who answers `notify`? Stand-in / I will", and rules ("always sent"): later.**
   *Why:* they belong with the web-requests plug-in, where intercepting is the whole point.
5. **"Undo that edit": drop.**
   *Why:* the editor's own undo does it.
6. **The timeline as events in order, each labelled with its time, not a scale of days.**
   *Why:* one program has timers a millisecond apart and two days apart. A true scale needs zoom
   and still stacks marks on top of each other.
7. **Code that has moved on: dim the marks, do not show an older copy.**
   *Why:* while the text differs from the running build, a line number may point at the wrong
   line. One note, "lines may have moved", is enough until the person switches builds.
8. **Lost connection: one state.**
   *Why:* either the connection returns and the page carries on, or the program was restarted
   and "this is a fresh session". Nothing in between can be acted on.

## 4. Works, with a rule you should know

1. **Pause and step are for the whole program**, not one context: Forward lets exactly one thing
   happen, the next answer or timer due, in whichever context. The selection only chooses what
   is shown. *Why:* §1.6.
2. **The call stack stays**, as you drew it, at every wait and at every replay step, library
   lines included. *Why:* the recording holds calls and returns (§1.6).
3. **A new build: "Switch to build 4 / Stay on build 3" stays.** Switching starts clean; when
   nothing has run yet the page switches by itself. Please add how the person switches later
   after choosing Stay, and reword the local line "follows every save". *Why:* a new build is a
   new box (§1.5), and switching silently would wipe a session in the middle.
4. **Replay has a limit.** Please draw "earlier steps are no longer kept". *Why:* the recording
   of a long loop would grow without end, so each context keeps the most recent part. The
   current variables and stack are always there.
5. **Start forms open empty** and remember what was last typed. *Why:* nothing in a program says
   what a good sample input is.
6. **Forms need no further design.** The fields in Blocks are enough; we build the forms for
   every kind of value from them.
7. **Values in words.** The language's own kinds (time, duration, timer, pending answer, list,
   record, choice) get a readable form; a library's kinds show as their fields. *Why:* we know
   the language's kinds; a library would have to teach us its own.
8. **The clock starts at the real time** when the session starts, then stands still. Please show
   the year.
9. **Stand-in, real service or you** is known for every call. "You, as Omid" is supplied by the
   plug-in that knows who Omid is.

## 5. Missing

1. **Errors:** a list when there are several, each going to its line; the first build failing
   with no earlier one to fall back on; broken code on the developer's machine.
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
11. **The editor** is Monaco, the one inside VS Code: please give it the colours of both themes
    (text, selection, error underline, completion list, hover card).

## 6. Adopted as drawn (no action)

Play moving time by itself until something needs the person; the selected context filtering
every panel; counts and error marks on panel tabs; each panel naming its library and version;
"askManager → Inbox" from a wait to the panel that ends it; contexts listed under the one that
started them and named by function and first input; the call stack; the Logs panel; "running for
6 seconds, it may be an endless loop"; a reload keeping the code; "Reload this panel" and "Copy
the error"; the read-only source on the developer's machine; the widths table; the words.
