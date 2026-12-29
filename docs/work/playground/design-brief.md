---
description: the brief for the UX/UI designer of the Ista playground — context, the app, every feature of the base and of each plug-in (the platform's too), the states, and the designs asked for; read before designing or building any playground page or panel
owner: toolchain
status: active
applies_to: playground base and its plug-ins
last_verified: 2026-12-29
last_updated: 2026-12-29
tags: [playground, ux, design-brief]
---

# Ista playground: design brief

Where something is already
decided it says so; everything else is yours to propose.

## 1. Context

**Ista** is a programming language for work that takes a long time: an order, a leave request, a
rollout. A program stops wherever it has to wait (for an answer, a person, a date), is saved, and
goes on later, days later if need be, even after a crash. Nothing in it is a server or a queue;
it reads like one ordinary function.

A program touches the outside world only through **external calls**: charge a card, ask a
manager, read a table, wait until Monday. Whatever runs the program answers those calls.

**The playground** is a place to run a program where *the person* controls the outside world.
Every service the program would talk to is replaced by a stand-in they can see into and steer:
a clock they move, an inbox they answer as any colleague, a database they can look inside, a web
API whose replies they type. It is a mock of the platform the program will later run on.

One running example for this brief: **a leave request**. An employee asks for days off; the
program asks their manager; if nobody answers in two days it sends a reminder; on approval it
writes a row in a table and notifies the employee.

## 2. Who uses it

**The newcomer**, on the language's website. Nothing installed. Wants to know in five minutes
what this language is: writes or picks a small program, runs it, sees it wait, answers it, moves
time forward, changes a line. Knows nothing of our vocabulary.

**The app developer**, on their own machine. Has a project open in their own editor and runs one
command; a page opens in the browser. They keep editing in their editor; the page follows every
save. Their app has screens, people with roles, tasks, tables. They want to see their app as each
of its people, now, after each edit.

## 3. One app, two modes

|                     | On the website         | On the developer's machine                 |
| ------------------- | ---------------------- | ------------------------------------------ |
| Code                | an editor in the page  | no editor; the person's own editor         |
| "Show me that line" | the editor jumps there | their editor opens there                   |
| Where it runs       | in the browser tab     | on their computer, with their real project |
| Panels present      | the few the site chose | whatever the project brings, possibly many |

It is one app. The local mode is the same page without the editor and with more panels.

## 4. Words

| Word          | Meaning                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Run           | one execution of the program, from a start                                                             |
| Context       | one long-lived piece of a run with its own saved state, such as one leave request; a run may have many |
| Wait          | a place where a context has stopped until something happens                                            |
| External call | a request the program makes to the outside; someone must answer it                                     |
| Held call     | an external call nobody has answered yet, waiting for the person                                       |
| Start         | a function of the program the person may call, with typed inputs                                       |
| Commit        | the moment a context's state is saved, at each wait                                                    |
| Build         | one compiled version of the code; every save or edit makes a new one                                   |
| Panel         | an area of the page about one subject                                                                  |
| Plug-in       | what adds a panel; it comes with a library the program uses, not with the playground                   |

These are our working words, not final labels: propose better ones (§10).

## 5. The base: what every playground has

### 5.1 Code and builds
- On the website: edit the program, with errors as you type, completion and explanations on
  hover. The editor is Monaco, the one inside VS Code; that part is decided.
- Errors of code that does not compile, each leading to its line.
- While the code is broken, the last working build stays usable and is clearly marked as not the
  current text.
- Always visible: which program this is and whether what is shown is the current build.
- A new build starts everything clean. The person must know that before it surprises them.

### 5.2 Starting, stopping, resetting
- The list of starts, each with a form made from the types of its inputs; one action runs the
  program's main function.
- Stop a run at any moment, including one stuck in an endless loop; the page never freezes.
- Reset everything, only ever on purpose.
- A run that fails shows its message and the line.

### 5.3 What is running
- Every run and every context in it, with its state: running, waiting (for what, since when,
  until when), paused by the person, finished (with its result), failed, stopped.
- For a waiting context: the exact line it waits at, shown in the source.
- Empty state: nothing has run yet, and what can be started.

### 5.4 Calls to the outside
- A record of every external call in order: what was asked, with which data, by which context,
  from which line, what came back.
- **Who answered each one is always shown:** a real service, a stand-in, a rule, or the person.
  Nothing is ever answered silently.
- A held call can be answered with a form made from the type of its result, answered with an
  expected failure, made to crash, or left pending.

### 5.5 Time
- The playground's time is not the real time. The current time and the next moment something is
  due are always visible.
- Skip to the next due moment, or move forward by an amount; moving past several timers fires
  them in order.
- Time never passes a deadline while the person is filling in the answer to that very wait.

### 5.6 Stepping and variables
- Run on freely, or advance one wait at a time, or one commit at a time.
- A context held by the person looks different from one that waits by itself.
- Line by line: after a stretch of code has run, step forward and back through what it did, each
  line with the values it changed. This replays what already happened, and must look like a
  replay, not like a program frozen in mid-air. That it is a replay is decided.
- The variables of a context, by name. One the program no longer needs says so, so it does not
  look like a bug.
- Whatever the step size, the page says what one step is.

### 5.7 Trust
- Plain words on where the program runs: "in this tab, nothing is sent" or "on this computer,
  with your project's real connections".
- Whether anything survives a reload.
- Every loading, compiling and reconnecting moment says what is happening.

## 6. Panels

The base cannot know how many panels it will hold, or from whom. A small snippet on the website
has three. A full app may have a dozen, some written by people who never met us.

- Each panel has a name, says which library it comes from, and has its own empty state.
- A panel that fails shows its error in its own area; the rest goes on.
- Panels are built from one shared set of components, so they look like one app: tables, lists,
  forms made from a type, logs, key and value pairs, a diagram surface, badges such as "who
  answered", a link to a source line. **This set is part of what we ask you for.**
- Panels relate to each other and to the base: a task in the inbox belongs to a context, which
  waits at a line, which made a call, which wrote a row. Going from any of these to the others
  should take one action.

### Built-in panels
1. **Clock.** §5.5.
2. **Held calls.** §5.4, for calls no stand-in claimed.
3. **Call forms.** The program's starts, each with its form (§5.2).

## 7. Plug-ins

Each is a stand-in for one service, seen and steered through its panel. Only the first is built
now. The others are here so the frame and the component set are designed for them from the
start; design them at whatever depth you find useful.

### 7.1 Database (now)
- The tables of the app with their columns: name, type, optional, key, unique, reference.
- The rows of a table, paged, with a total; long text, large numbers, decimals and times exact.
- The statements the program sent, in order, with their parameters, rows changed, duration and
  failure, each tied to the context and line that sent it.
- The schema as a diagram: tables and the references between them.
- Which database this is ("a scratch one, emptied at every build").
- Empty states: no tables declared; a table with no rows.

### 7.2 Inbox and people (platform, later)
- The app's people and the roles each holds; a cast exists from the first minute.
- **Always visible: who the page is acting as.** Switching takes one action, with no sign-in,
  and changes who the app itself believes is there, not only what is displayed.
- Each person's tasks: title, who it is for, which context asked and from which line, since
  when, when it is due, the next reminder.
- Open a task and answer it as the current person. A task is itself a small screen drawn by the
  app (§7.3), not a form of ours.
- After an answer: who answered, with what, and that the task left the others' lists.
- A task the program withdrew (deadline passed, someone else answered) shows as withdrawn.
- Why a task is, or is not, visible to this person.

### 7.3 Screens of the app (platform, later)
- An app's screens are written in Ista and drawn from a description the app sends: text, fields,
  buttons, tables. The playground draws them; their look is the platform's, not ours.
- **Gallery:** every screen of the app, each shown alone with sample inputs; inputs editable;
  what the screen did, in order (responded, asked for data, called something).
- A screen at a chosen width, in light and dark.
- **As a person:** the whole app as one person sees it; two or more people side by side, each
  with their own screens and tasks, to play a request from one desk to the other.
- A screen shown alone must not pass for the running app: stand-in answers are marked.

### 7.4 Web requests (later)
- Every request the program sends to a web API is caught: method, address, headers, body.
- Per request: answer by hand, answer with a failure, or let a written rule answer.
- The rules: which requests each matches, what it replies; which rule answered which request.

### 7.5 What the app declares (platform, later)
- The app at a glance, by kind: screens, background processes, schedules, roles, tables; each
  with its title, description, who it is offered to, and its source line.
- A kind the playground does not know, brought by a library, still appears with its name and
  fields.

### 7.6 Later, leave room
History of a run with going back and trying a different answer; saving a session and replaying
it; sharing by link; turning a session into a test. Not designed now; please do not close the
door on them.

## 8. Rules for every screen

- Nothing invented silently: any value the program did not get from a real service says where it
  came from.
- What a mode cannot do is absent, never shown as broken.
- "Nothing here" always says why: finished, still running, waiting only for time, not declared.
- A stale thing is marked stale, never quietly removed.
- One word for one thing across the page.

## 9. Constraints

- Built with React and Tailwind; plug-in authors write their panels with the shared components.
- Light and dark.
- The website version lives beside the language's site and should feel related to it (the brand
  sources are in the repository's `brand/` folder; the site is istalang.com).
- Local mode is a developer's second window or half a screen; the website version is also opened
  from a docs page, sometimes on a narrow screen. Say what you support below which width.
- Keyboard use matters for this audience.

## 10. What we ask of you

1. **The frame**, in both modes: where code, runs, waits, time and panels live, and how it holds
   three panels as well as twelve.
2. **The base features** of §5, including the states: empty, loading, broken code, stale build,
   a failed run, a paused run, a panel in error.
3. **The built-in panels** and **the database panel**, in full.
4. **The component set** panels are made of (§6), as a small design system.
5. **The later plug-ins** of §7.2 to §7.5, as sketches: enough to prove the frame and the
   components carry them.
6. **Words:** the labels for run, context, wait, held call, start, commit, build, panel.

Questions we would like your view on:

- Is it one layout with the editor present or absent, or do the two modes deserve two layouts?
- How does a person see the link between a line of code, the context waiting there, the call it
  made and the time it is due, without reading four panels?
- What is the first screen of a newcomer who has typed nothing, and of a developer whose app has
  not started anything?
- How is "acting as Sara" kept unmissable once several panels depend on it?
- How does replaying a stretch line by line differ, at a glance, from a run that is paused?
- How much of this fits a narrow screen, and what is dropped first?
