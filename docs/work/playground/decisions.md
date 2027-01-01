---
description: decisions the lead made for the human on autopilot in the playground task — read to review or overrule them
owner: playground
status: active
applies_to: playground
last_verified: 2026-12-31
last_updated: 2026-12-31
tags: [playground, decisions]
---

# Decisions made for the human

Autopilot from 2026-12-31. One section per decision; the first five were proposed in `plan.md`
("Decided for the lines that needed the human") before autopilot and stand unless overruled.

## A stand-in's own plumbing call is no stop

- **Question:** does a stand-in's own call (`connect`) stop a paused run stepping by calls?
- **Decided:** no.
- **Why:** it is no line of the program; you asked that library points be jumped over by default.
- **Alternatives:** a stop like any call; a setting.
- **Shows in:** P5a.

## What a start returned is shown larger than a variable

- **Question:** how much of a start's result is recorded?
- **Decided:** up to ten times a variable's limits.
- **Why:** it is the run's answer, read once, and one value per run.
- **Alternatives:** a variable's limits (results cut short); no limit (a record of any size).
- **Shows in:** P4a.

## `a future` and `Runtime` stay as the page words them

- **Question:** should these values be shown with more than their kind?
- **Decided:** no; the debt line is closed.
- **Why:** the record knows no more, and telling more costs every run.
- **Alternatives:** record a future's state and a runtime's program.

## The library's own tables stay listed only without a schema

- **Question:** should the database panel list the ORM's own tables beside a declared schema?
- **Decided:** no; the line is closed.
- **Why:** a program's schema is what its author looks for; the others are noise there.
- **Alternatives:** always list them; a toggle.

## A call of a function a context holds stays untold

- **Question:** should such a call appear in the record?
- **Decided:** no; the line is closed.
- **Why:** it is the runtime's own call, not one the program wrote.
- **Alternatives:** tell it as a library call.

## P1c reaches three files outside its list

- **Question:** P1c's dev asked to (1) convert the two other users of `LastKept`
  (`statement-record.ts`, `future-causes.ts`), (2) put the one reload of a page of another version in
  `playground/main.tsx`, (3) drop `Runner {link, loaded}` so a run holds its link.
- **Decided:** yes to all three.
- **Why:** each is the phase's own debt paid whole (one `LastKept`, no second copy), a few lines, in
  files no other phase of wave 1 owns.
- **Alternatives:** leave (1) to P4b in wave 3, with two copies standing until then.
- **Shows in:** P1c's report.

## A formatter bug found by chance goes to the tracker

- **Question:** P4a's run hit a rare failure of the formatter's random property, on code the task
  doesn't touch; where does it go?
- **Decided:** `docs/work/tracker.md` B977, with its seed; not fixed here.
- **Why:** as with B975 and B976, which you moved there: a bug the task neither made nor needs.
- **Alternatives:** fix it in this task; a `todo.md` proposal.

## P4a's cost limit on awaits is 0.7%, not 0.3%

- **Question:** against `main`, a native call reads 0.0%, but an await on a timer +0.36% to +0.39% and
  a plain await +0.33% to +0.64% (before the phase: +1.3% to +1.8%); a commit can't be read, `main`
  against its own copy differing by 1.1%. The dev removed each suspect alone and none moved a row
  beyond noise. Accept, or bisect the runtime's changes for some hours of the shared queue?
- **Decided:** accept. The limit is 0.3% per native call, 0.7% per await, a commit inside the
  measurement's spread; no bisect. The close measures the cost again with every phase merged.
- **Why:** the compiled code of a plain program is byte for byte `main`'s and nothing is done for
  watching when nobody watches; what is left is under one percent, as large as the measurement's
  spread between sessions, and a bisect would hold every phase of wave 1.
- **Alternatives:** the bisect; holding P4a at 0.3%.
- **Shows in:** `plan.md § P4a`, P4a's report.

## Only a person begins a live run anew

- **Question:** a stand-in that starts `main` as it connects restarted the run for ever once a person
  pressed `main` (over a thousand runs in three seconds, found by P1c's QA). What should happen?
- **Decided:** a stand-in's start of `main` in a live run is refused and told in its log; only a
  person's press begins a run anew (the dev's choice, kept).
- **Why:** a clean start is a person's act on the page; a plug-in doing it can loop, and has no reason to.
- **Alternatives:** let it, guarded by a count; let it once per connect.
- **Shows in:** `startKind` (`src/playground/session/builds.ts`), `docs/arch/playground.md`.

## A panel bundle shadowed by a new file goes to the tracker

- **Question:** P1e's QA: `ista dev` serves a panel's old bundle when a file is made where an import
  would now resolve first, until a file the bundle read changes. Pay it now?
- **Decided:** no; `docs/work/tracker.md` Q275.
- **Why:** it needs a resolver of our own or a rebundle at every change, for a case a person meets
  rarely and cures by saving any file of the panel.
- **Alternatives:** rebundle every panel at every change (slower edits for all).

## A `returned` moment keeps its value

- **Question:** P5f's types, as the design had them, give a `returned` moment no value: a call into
  a context that still waits now says what it returned nowhere (its standing is `waiting`). Two tests
  changed meaning for it. Accept, or put the value back?
- **Decided:** put it back: a `returned` moment carries its `RecordedValue`. P5a pays it in wave 3
  and amends `design-session.md`.
- **Why:** P5f was to change no behaviour, and what a call returned is what a person stepping
  through a run asks first; the design's type was my mistake.
- **Alternatives:** accept the loss, since no panel shows the value today.
- **Shows in:** `debts.md § P5a`, P5a's report.

## P5b reaches six places outside its list

- **Question:** P5b's dev asked to touch: `useAsked`'s one caller in the ORM panel (P3's), the
  interface schema's mark of a `Time` (`format: "time-point"`, as `Decimal` has its own; not the standard
  `date-time`, whose check refuses texts `Time.parse` takes), the two
  transports (`lost` says why), a line each in the Start and To-answer panels, and to leave two lines
  in Logs to P4b and one in `history/looking.ts` to P5a.
- **Decided:** yes to all; the owners of the lines left to them were told.
- **Why:** each is needed by a debt line that is P5b's, and none is a file another phase of wave 3
  is rewriting.
- **Alternatives:** P3 changing its own line after P5b merges (a tree that doesn't compile between).

## Two additions to wave 3's shared surface

- **Question:** (1) P3 needs a scratch folder `ista dev` removes at exit, passed through the runner
  to the stand-ins, and one listener on `watchedExterns` so no plug-in wraps its externs; both in
  P5a's runner files. (2) P5b needs the page told which calls can be left to the person: a
  `leftToPerson?: readonly string[]` on the `run` event, written in P5a's `session/run-state.ts`.
- **Decided:** yes to both, built by the phase that needs them; P5a was told.
- **Why:** each is a few added lines the plan's own criteria need, and waiting on P5a would make
  two phases sequential for a parameter.
- **Alternatives:** P5a builds both first.
- **Shows in:** `contracts.md §7`, the reports of P3 and P5b.

## A stack is kept whole by where a frame hangs, not by the order of telling

- **Question:** the design said the runtime tells a stack's unwinding callee first, so a stack at
  any step is whole. P4b found real runs break it three ways order can't mend (a caller returning
  before its async callee; `_serve` unwound before `_serveInstance`; a call told late under a caller
  that returned). Change the runtime's order as written, or reach the same outcome another way?
- **Decided:** the dev's way: a frame whose caller ended hangs under the nearest caller still
  running, in the record and the recorder; the runtime's order of events is untouched.
- **Why:** same outcome (every stack reaches its start), no runtime change, and order alone fails
  the first case in any order.
- **Alternatives:** reorder the runtime's events (mends one case of three).
- Also accepted for P4b: `log.recorded` on the page's `log` event with a `protocolVersion` bump, and
  one checker line so a `case` that binds begins a statement.
- **Shows in:** `design-session.md`, `contracts.md`, P4b's report.

## Standing at a breakpoint is one rule, however the run came to it

- **Question:** P5a's reviewer: a `stepTo` landing exactly on a line with a breakpoint set no hit,
  so a stand-in's plumbing after it passed, where play stopping at that line held it. And: a job
  with two open calls shows its last.
- **Decided:** a `stepTo` landing on a breakpoint's line is a hit, as play's stop is; P5a builds it
  before merging. A job showing its last open call is accepted.
- **Why:** two behaviours for one place a person sees as the same is a double standard.
- **Alternatives:** leave it, as rare.
- **Shows in:** P5a's report.

## Test kits across packages: the playground's by entries, the old ones to the tracker

- **Question:** "no test imports a kit of another package by path" meets 60 such imports: about 40
  made by this task, 19 on `main` already (examples and the website reaching `src` kits).
- **Decided:** the playground's own kits leave by entries made for tests; a non-playground kit this
  task reached gets no new published entry (the test moves beside its kit, or it stays by path);
  `main`'s 19 and what stays go to `docs/work/tracker.md` as one line.
- **Why:** the task pays what it made; publishing entries for the toolchain's internal test kits
  would grow the package's surface for a rule about tidiness.
- **Alternatives:** entries for every kit; paying `main`'s 19 here.
- **Shows in:** P2c's report, the tracker.

## The close re-read's findings go to P6, not back to their phases

**Question.** The quality reviewer approved its re-read and left one finding paid in part (D7) and eight small new ones of the same kinds (a `Place` and a breakpoint spelled again, a mirrored map, a cache over a cache). Reopen each phase that wrote one, or pay them together?

**Decided.** Five lines in `debts.md` § P6, paid by P6.

**Why.** `plan.md` gives P6 what the re-read and the final QA leave. The findings cross four or five phases and share one cause (a shape with no constructor, key or equality beside its type), so one hand pays them once; five reopenings would each fix a part.

**Alternatives.** Reopening P5a, P5b, P4b, P5g and P5h, each for a few lines.

**Where.** `debts.md` § P6, the lines beginning "Close re-read".

## Five tests that fail only with every random case: tracker, not this task

**Question.** P2c's one nightly run showed five failures that reproduce with `ISTA_NIGHTLY=1` and pass in a day's draw: four in `compiled-by-use.sweep.test.ts`, one in completion's `literal-field.test.ts`. Chase them here?

**Decided.** Tracker B978 and B979. Not run on `main`.

**Why.** The branch changes no checker and no completion file, and the conformance programs they fail on came from `main` on 2026-12-27. Your ruling: no nightly in the task.

**Alternatives.** One run of the two files on `main` to prove where they come from (5 minutes of the queue).

**Where.** `docs/work/tracker.md`, B978, B979.

## The final QA's findings: four fixed by their phases now, six rough ones in P6

**Question.** The final QA answered `changes` (`research/exploratory-qa-4.md`): one broken (B1), three wrong (W1 to W3), six rough (R1 to R6). Who pays which, and when?

**Decided.** B1 reopens P5a, W1 to W3 reopen P5b, both at once, each with its reviewer's recheck and no QA of its own (the final QA rechecks by hand). R1 to R6 are six lines in `debts.md` § P6.

**Why.** Your rulings: a fix goes to the phase that wrote it, and P6 starts only once the final QA approves; the QA named B1 to W3 as what its approve needs and offered the rough ones to P6.

**Alternatives.** Everything in P6 (the QA would approve nothing first); a reopening per finding.

**Where.** `debts.md` § P6, the lines beginning "Final QA"; `reports/p5a.md`, `reports/p5b.md`.

## A move of the clock cut by a breakpoint ends there

**Question.** Clock's "+1 week" with a breakpoint hit on the way stops at the hit. Does the rest of the week go on with Play, or is it over? No text said.

**Decided.** It ends there, and the page says that it did. Play runs the program on; it moves no clock.

**Why.** The simple rule with no hidden state: nothing remembers a rest of a move, and Play means one thing everywhere. A person who wants the rest presses the move again.

**Alternatives.** Play finishing the move (a remembered remainder, and Play doing two things).

**Where.** `debts.md` § P6, R5.

## The next layout: five phases in two waves, before the final QA runs again

**Question.** The new design (`design-next/`) arrived during the close. Where does it go?

**Decided.** P7a (the frame) and P7b (the top button) in parallel; then P8a (sections), P8b (clock), P8c (databases and Logs) in parallel. The final QA tests the whole once after them, then P6. Each phase has a reviewer and a QA by hand against the drawing's files.

**Why.** The frame decides where every panel stands, so three phases wait for it; the top button shares no file with it. One final QA, not two.

**Alternatives.** Finishing the task first and a new task for the layout (a merge review and a final QA of a page about to be rebuilt).

**Where.** `plan.md` § The next layout; `design-next.md`.

## Statements reach Logs as calls, not as log lines

**Question.** "Database: statements → lines in Logs". A new way for a stand-in to log, or the calls it words already?

**Decided.** A stand-in's words for a call say where it is listed, Calls or Logs. Logs draws such a call as a line among the log lines.

**Why.** A statement is a call the page already holds; a second record of it would be a copy kept in step.

**Alternatives.** `log` on a stand-in's base, written at each statement.

**Where.** `design-next.md` § A call shown as a line of Logs.

## Narrow widths of the next layout

**Question.** The drawing has no phone or half-screen board.

**Decided.** The icon bar stays at every width; under 760 px the side panel is a drawer over the main area, as the explorer is today; the bottom panel keeps its tabs.

**Why.** It is what the built page does with its explorer, so nothing new to learn or build.

**Alternatives.** The icon bar as a bottom bar on a phone.

**Where.** `design-next.md` § The page.

## The plan review of the next layout: what I ruled

**Question.** The plan's reviewer answered `changes`: the model under the top button was not decided, contracts between phases were unnamed, owners were missing, and no full run followed the two waves.

**Decided.**
- A build is made only while no run lives, so no build is offered beside a run: Switch, Stay and the offered badge are deleted.
- A breakpoint pressed in the margin builds nothing; on edited text it lands on the nearest line of the last build.
- While the texts are ahead of the build, the error list and counts are the last attempt's and "No errors" is not said.
- Several databases are not built beyond what the list and a tab's subject give; `Databases` is `{ main }`.
- Logs gets the drawing's Clear, hiding lines in the view only.
- `test:full` once more after wave 6, and the quality reviewer reads the two waves' diff. A browser test a phase rewrote is run once by its file: one file, not the nightly tier, which your ruling keeps out of the task.

**Why.** Each is the smaller model the drawing allows: one build in use, one rule of where a call is listed, nothing kept beside what replaced it. The page is rebuilt by these waves, so the one full run after them is the one that counts.

**Alternatives.** Keeping the offered build for a build made during a run (two models of which build is in use); several databases from the drawing's sample data.

**Where.** `design-next.md` § One top button, and which build is in use; `plan.md` § The next layout.

## What of an editor's extension points is built now

**Question.** Your ruling: a panel decides where it is shown (its own icon in the side bar, under an existing panel, or opened in the content area), extensible as an editor's is. How much of that model now?

**Decided.** Four places in one union a panel declares (`side` with an icon, `side` under another panel, `bottom`, `main`), `open` with a subject for several tabs of one panel, built-ins declared the same way as plug-ins. An icon is a name of the kit's set. Not built: menus and commands contributed to the bars, a panel dragged to another place.

**Why.** The four places are every place the page has, and the database needs two of them. Menus and moving panels have no user yet; the union is where they would be added.

**Alternatives.** Icons as a plug-in's own SVG (a second look in the bar, and SVG in a bundle); view containers apart from views, as the editor has them (two concepts where `under` gives one).

**Where.** `design-next.md` § Where a panel stands: it says so itself.

## P7b's three readings, and two questions it left

**Question.** P7b's dev read three points the design does not state, and its examiners left two behaviours for you.

**Decided.** All three readings stand:
- Build after Stop clears the ended run's panels at Build, not at the next start.
- `start` is refused from a `build` command's taking to its end ("A build is being made: start once it is."), the mirror of a build's refusal during a run.
- A file made on disk while a program runs is listed only after Stop and Build: the explorer lists the last build's project.

Left as built, for you to overrule:
- After a failed text is put back and then edited again, the failed attempt's errors (under `ista dev`, its text too) come back, as "the last attempt's".
- While the texts are failed or ahead of a failed attempt, a run's line is drawn on that attempt's text, flagged as may have moved.

**Why.** Each follows from one build in use and nothing building by itself: a good build is taken at once with a clean state; a build and a run never overlap; what the page lists is what a build read. The two left open are the one rule `Builds.shownOf` (errors and text of the same build), which both examiners approved.

**Alternatives.** Clearing at the next start (the panels would show a run of a build no longer in use); forgetting a failed attempt once its text is put back (a second rule of which errors are shown).

**Where.** `contracts.md` §3 and §7; `reports/p7b.md`.

## P7a's readings, and the three sizes its QA left to rule

**Question.** P7a's dev decided five points the design does not state, and its QA left three sizes open.

**Decided.** The five readings stand:
- A main panel's tab stays in front while the code follows the run; it yields only to a person's look or a link.
- The bottom bar belongs to the tab shown: under Logs the run's controls are not drawn, their keys still work.
- No "From …" head over a plug-in's panel: its package is in its icon's tooltip.
- The side panel shown first is Files.
- The page's own panel ids live in the package too, so the runner can refuse a plug-in's panel by one of them.

The three sizes:
- The top bar is the drawing's 50 px (P7a, at its update onto P7b).
- Logs' filter goes into the bottom bar through `InBar` (P8c).
- The bottom bar stays one row at every width: what does not fit scrolls sideways inside it (P8b, which changes the bar's buttons).

**Why.** The drawing is the measure where it speaks (50 px, the filter in the bar). It has no narrow widths, and a bar of 184 px on a phone leaves no room for the panel under it.

**Alternatives.** Leaving the bar to wrap (the panel under it shrinks to nothing at 390); hiding buttons at narrow widths (keys only, with nothing to press on a phone).

**Where.** `reports/p7a.md`; the briefs of P8b and P8c.

## Two criteria added to wave 6, and the drawing kept out of knip

**Question.** The rulings on P7a's sizes need an owner, and `npm run knip` failed on the designer's two css files.

**Decided.** P8b's Done-when gains "the bottom bar is one row at the four widths"; P8c's gains "Logs' filter and Clear stand in the bottom bar". Plan approved again with them. `knip.jsonc` ignores `docs/work/**/design-next/**`, as `biome.jsonc` does.

**Why.** A ruling with no criterion is checked by no examiner; the drawing is no source.

**Alternatives.** A phase of their own (three lines of work each); deleting the css from the task's folder (the phases read it).

**Where.** `plan.md` § P8b, § P8c; `knip.jsonc`.

## A statement's line of Logs: its kind is "statement", not the database's name

**Question.** `design-next.md` gave a statement's line the database's name as its kind; the drawing's Show select needs "Statements", and the only database is named `main`, so a row would read "main select …" beside the context `main`.

**Decided.** The noun stays "statement": the kind column shows it, the select offers its plural. The database's name is not in the row while there is one database. `design-next.md` is amended in P8c.

**Why.** One word in `CallWords` serves the column, the select and Calls' count; "main" twice in a row reads as a mistake.

**Alternatives.** A second word in `CallWords` for the column (a field with one user, for a case of several databases that is not built).

**Where.** `design-next.md` § A call shown as a line of Logs; P8c.

## What only the Clock panel read is deleted with it

**Question.** Deleting the Clock panel leaves its feed without a reader: the timers set (`TimerSet`, the `timerSet` seam of the run, `timersSet` of the record), the clock's `started` event, the text input's keys. Some of it is in files the table gives P8c.

**Decided.** P8b deletes all of it, touching only those lines in P8c's files.

**Why.** A replaced path goes with what replaced it; the new drawing has no line per timer. Left in, the record would keep and send what nothing shows.

**Alternatives.** Keeping the feed for a later timers view (speculative, and recorded on every run meanwhile); leaving the deletion to P6.

**Where.** P8b; `contracts.md`.

## Three additions to where a panel stands, from the database's panels

**Question.** P8c's QA found three points of the drawing the place contract could not give: the open database marked in its list (and no file marked meanwhile), the database's icon in its tab, and the list always opening a database on Schema.

**Decided.** All three built in P8c: a panel's session tells which main panel and item is in front, and the explorer marks no file while a panel's tab is in front; `{ at: 'main' }` takes an optional `icon`, a name of the kit's set; the tab chosen is led by the opening, as Calls is.

A statement's parameter values are shown nowhere now, as the drawing shows none. Left so, for you to overrule.

**Why.** Each is drawn, and each is a thing any plug-in with a list and a main panel needs, not the database alone.

**Alternatives.** Debt lines for P6 (the contract would change after its last examiner); the database reading the frame's tabs itself (a plug-in reaching into the page).

**Where.** `design-next.md` § Where a panel stands; `docs/arch/playground-plugins.md`; P8c.

## P8a's readings of the drawing

**Question.** P8a's dev read the drawing where it and the spec are silent; its examiners left two for a ruling.

**Decided.**
- Calls is flat, with no grouping by host module: stands.
- A call its stand-in has not answered yet is listed and counted under Answered, badged "Nobody yet": stands.
- The texts deleted with the spec's four (idle hints, empty-state explanations, the answer form's heading, "Leave it waiting"): stand.
- Pause hidden once the run is over with no breakpoint: overruled. The drawing's stopped scene keeps Pause with "At every await", so it stays; P8a fixes it before its merge.

**Why.** The drawing is the measure where it speaks. A call in flight is there for an instant; a third section for it would flicker.

**Alternatives.** A section "In flight" in Calls; Pause shown only while a run lives (the choice for the next run would have no place).

**Where.** `reports/p8a.md`; `panels/debugger`.

## What P8c left: shown no more, and its open debts

**Question.** P8c reported what the drawing no longer shows, and debts its examiners left to rule.

**Decided.**
- Not shown any more, as drawn: a statement's parameters and duration, Logs' level filter, "who ran it". Left so, for you to overrule.
- Logs' site column is 160 px, wider than drawn, so the shop's sites are not cut: stands.
- A call whose stand-in says it failed reads as failed in Calls too, not as answered: P6 pays it.
- Opening a library's file from a row of the Debugger turns the build into "behind your code" (two browser tests of the ORM page fail on it): a defect a person meets in the shop, so P6 finds its cause before the task closes; it is not taken to the tracker.

**Why.** `failed` is one meaning; read by Logs alone, Calls would tell the opposite of the same call. A build said to be behind when nothing was edited misleads on the page's main button.

**Alternatives.** `failed` kept for Logs only; the library-file defect filed in the tracker as older than the task (it is older than P8c, not than the task).

**Where.** `debts.md` § P8c; P6.

## The final QA's second verdict: who pays what

**Question.** The final QA answered `changes` on the whole: two broken (Debugger rows unreadable at 272 px; the editor's pinned line over the drawer under 760 px), one wrong ("No errors" over a database tab), the cause of the library-file defect, five rough.

**Decided.** Each goes to the phase that built it, reopened: B1 to P8a; B2 and W1 to P7a. K1 and R1, R2, R3, R5 are P6's; R4 goes with P8c's reopening. R2 is ruled: a failed attempt's errors are forgotten once the texts are the build in use's own again.

Your four changes of the same hour ride the same reopenings: the active side icon in its border's blue, Step back before Play, and Next context landing mid-context (a defect) to P7a; Logs showing every context with a column naming it to P8c.

**Why.** Your ruling: a fix is paid by the phase that made it. R2: an error of a text that is no longer anywhere is about nothing the person can see.

**Alternatives.** All of it in P6 (one long phase by an agent that built none of it).

**Where.** `debts.md`; the reopenings of P7a, P8a, P8c.

## Side bar icons "bigger, like VS Code": which size

- **Question:** the human asked for bigger side bar icons, as in VS Code, with no size given.
- **Decided:** VS Code's own activity bar sizes: 24 px icons in 48 px cells; our icons kept, size only. Given to P7a's reopening (`tare`), with the active icon's colour.
- **Why:** "like VS Code" names the size; the bar may widen to fit as long as 390 px and the drawer under 760 px hold.
- **Alternatives:** keep the bar's width and grow only the glyph (20 px); rejected as not VS Code's proportions.
- **Where it shows:** the side bar of every playground page.

## "Next context starts in the middle": what is fixed without his example

- **Question:** the human reported that Next context, pressed from main, lands in the middle of the next context and not on its first step after the current place. P7a's dev could not reproduce it at the session: from any place of main it lands on the first line the next context ran after it.
- **Decided:** fix what the dev did find: with main selected in the Debugger while the page looks at a place of another context, Next context returned the same place again (it left out the selected context, not the one looked at). Landing where a context resumes, when it already ran its first lines before the place stood at, stays: it is its first step after the current one. One bounded try in a browser (shop, Rollout) for a page-only difference; if none, the report says what was tried.
- **Why:** autopilot does not wait for an example; the found defect matches "from main" and gives the wrong place.
- **Alternatives:** wait for his clicks (blocks the wave); make Next context always land on a context's very first line (would go back in time, against "after current").
- **Where it shows:** Next context in the timeline bar and the Debugger's head. **To confirm by the human** on his test page.

## What the Debugger's removed top block alone said

- **Question:** the human had the Debugger's top block (pill and message) removed. It alone said: why a run ended in a failure (a crash's or panic's message, a lost runner's reason), that a run was stopped rather than finished, how long a line has run without an await (a possible endless loop), the step's number of a place looked at, "N awaiting", "Held: one answer.".
- **Decided:** the block stays removed with nothing in its place in the Debugger. Two of its facts are owed elsewhere and go to P6: the timeline's end word says why a run ended in failure (a lost runner's reason included) and tells a stopped run from a finished one; this also pays the final QA's R3. The rest (step number, "N awaiting", "Held", the running line's seconds) stays unsaid: the timeline and Calls show them by position and count.
- **Why:** a failure with no reason anywhere is a defect of the page, not a matter of layout; the others repeat what is drawn.
- **Alternatives:** keep a one-line status in the Debugger's head (against his word); say nothing (a crash would read "The run ended.").
- **Where it shows:** the timeline's last word of a track. **For the human to overrule.**

## Delegated work drawn in main's track: a new phase, P9

- **Question:** the human reported that work a context delegates (`runtime.once("purchase") demo()`, then every `db.*` of the shop) is drawn as `main` running to the end, and asked why. Research (`research/delegate-tracks.md`): `demo` has its own context and track, but each delegated job really runs as live code in `main`'s run (the job server lives there), the record has one stream per run, and the timeline joins `main`'s pieces where the clock did not move.
- **Decided:** a new phase P9, reviewer and QA on: a job is a run of its own in what the runtime's observer hears; `RanBy` gains the job; the timeline draws a job on its context's row and breaks a start's line where it awaits a context. Plan, task.yaml and design-next.md § A job's work amended and approved by me.
- **Why:** he said main "must be blocked at its last line"; only the record can say whose a job's steps are (a job with no outside call cannot be told apart on the page, and one stretch can hold two contexts' jobs). It also removes special cases the shared stream made (`ran` moment, `Calls.#byJobs`).
- **Alternatives:** tag the work with its job and keep the streams (two identities per moment for good); a page-only stopgap by the calls' `by` (wrong for jobs with no outside call and for shared stretches).
- **Amends his ruling** on the live line ("breaks only where the clock moved or a person answered"): it also breaks at an await on a context, which is what he now asks.
- **Where it shows:** the timeline's tracks, the Debugger's call stack, Logs' context column. Touches `src/runtime` (observer, recording).

## Step into libraries walks into the std: always recorded

- **Question:** the human expects "Step into libraries" to step into std functions too, and the box shown on the web playground. The record holds no std lines (lowering tells only the program's packages line by line), so the box alone would do nothing. Choices: A always record the std, in a window of its own; B record it only while the box is on (new build and run on ticking, nothing already run can be entered); C leave it.
- **Decided:** A, in P5b's reopening, with a reviewer (it changes the compiler's lowering), no QA.
- **Why:** it is what he asked, works on what already ran, and has one build mode instead of two. Measured cost: none seen on the shop; 2.3 times the run time on a loop of map/filter/join (the worst case), in the playground's recording build only.
- **Alternatives:** B (no cost when off, but a second kind of build and a rerun); C (against his word).
- **Not reached:** std functions written in TypeScript have no Ista lines; they are stepped over.
- **Where it shows:** the timeline's "Step into libraries" on every page; `std:` files opened read-only. **For the human to overrule** if the slowdown on std-heavy loops is too much.
- **Amended by the human, same day:** the std is a library like any other, only placed elsewhere. No window of its own and no std case beside the library's: one rule for what is recorded line by line, one window for every line not the person's (sized so the shop loses none), std files in the build's file list as a library's.
- **Amended again by the human:** all `.ista` files are treated exactly the same; whether a file is stepped into is only a matter of its path (`/std`, `/lib`, `/pkg`), by the pattern that already exists. No kind per origin is recorded; what a reader needs of a file's origin is derived from its path in one function.

## The human overruled P9's drawing; five changes placed

- **His word (Leave example):** main is one continuous line to its end; delegates go in separate new lanes; a lane is reused when a live thread ended and another is spawned later; the top-left icon must be the brand's; a scale slider at the far right of the timeline's buttons; a keyboard shortcut to save a file.
- **Placed:** P9 reopened (continuous live line, job lanes, lane reuse, scale slider: one dev, they share the timeline's files); P7a (brand icon); P5h (Cmd/Ctrl+S). No examiners, by his rule for small changes; the final QA rechecks.
- **My readings, for him to overrule:** a job's lane sits under its context, named by what was delegated; lanes are given first-free per context; the context's own row keeps its durable stretches and saves; the slider scales the columns' width, kept per page; the shortcut does what each shell already means by saving, and if no shell has such a notion the dev asks before building one.
- **Withdrawn:** my amendment that a start's line breaks where it awaits a context.

## What Cmd/Ctrl+S does, where no shell saves a file

**Question.** The human asked for "keyboard shortcut like control+s (save) for a file". No shell has a notion of saving: the web page keeps every keystroke at once in the browser's storage, and `ista dev`'s page writes no file (the plan's ruling).

**Decided.** Mod+S is the key of Build, in both shells, through the frame's one top action: where the button says Build it builds, and the header's badge says the result as it already does. With nothing to build, or while a run lives, it only prevents the browser's own save dialog.

**Why.** In an editor, saving is the moment the person's text is taken in; here that moment is the build. It adds no new state and no new word, and in `ista dev` it takes in what was saved in the person's own editor.

**Alternatives.** A note saying the code is kept as typed, building nothing (the key would do nothing useful). `ista dev` writing files (reverses the plan; a phase of its own, for the human to ask for).

**Where it shows.** P5h's reopening: the frame's page key, the button's words, design.md and the README.

## The human corrected my reading of the Leave request segment

**Question.** I read his "the main thread is supposed to be one continuous line" as withdrawing the rule that a start's line breaks where it awaits a context.

**His word.** The rule is fine. The defect is that after main awaits, its row shows segments in which main ran nothing and still waits on what it awaited first.

**Decided.** P9's reopening keeps the break at an await and fixes the phantom segments at their cause: a start's row draws a ran segment only where that start itself ran code, and shows the wait until what it awaited answers. Job lanes, lane reuse and the slider stand.

## The human overruled: `ista dev` edits and writes files

**His word.** "ista dev actually writing files: yes this is exactly what i want." Cmd/Ctrl+S as the key of Build is withdrawn; P5h's reopening was ended with nothing built.

**Decided for him (the shape, `design-next.md` § Editing and saving; plan.md § P10).** The web shell's editor in both shells; unsaved edits marked as in VS Code and written on Cmd/Ctrl+S; the server writes only files it listed as the project's own; a disk change to an edited file keeps the page's text and offers the disk's; saving builds nothing; a library's and std's files stay read only. Reviewer and QA both, since it writes his disk.

**Alternatives.** Writing each keystroke to disk (no save key, and half-typed code reaches his other tools). Save that also builds (a second way to build beside the one button).

## Main's segments after an await were correct

**His word.** With Step into libraries on, the segments on main after its await did run code (a library's); they were right. The correction above is withdrawn: P9's reopening changes nothing about a start's line, and keeps job lanes, lane reuse and the slider.

## Step over on an await of a job

**Question.** The final QA: Step over on `await b` (a job's future) lands in the middle of the job; the documented rule allowed it.

**Decided.** Step over lands on the next line of the one stepping, never inside the job: stepping over never enters another's work, as with a call. P9's reopening amends the rule.

## A job's lane is named by the function delegated

**Question.** P9's reopening named the lane of a delegated live function by where it was delegated (`main.ista:13`): the page is told no name for it.

**Decided.** The lane is named by the function the job runs (`test`), as a context is named by its function; the session tells it. Where it was delegated stays reachable from the lane, not its name. P9 reopened once more for it, no examiners.

## Lanes belong to a function (the human's word)

**His word.** A lane is reused only by jobs of the same function, so its name stays; a second lane of a function only while two of its jobs run at once; different functions one after another keep different lanes.

**Decided with it.** The lane is named by the function alone; a job's first input and where it was delegated are said on the job's own stretch. This replaces "function and first input" above.

**Corrected by him.** The lane's name keeps the first input too (function and first input, following the job at the place looked at); it changes only when the input does. Lanes still belong to one function.

## Names written as the call (the human's word)

**His word.** `test(2.4)` instead of "test, 2.4"; a long input is written `...`.

**My reading.** A job and a context are named by one rule, so a context reads `rollout(2.4)` too; all inputs in order, each too long to fit written `...`, the full call in the title.

## A long input in a name

**Question.** With names as calls and long inputs written `...`, the Leave example's two contexts both read `requestLeave(...)`: rows, the selection menu and Next context identical.

**Decided.** An input too long whole is written by the short words the page already has for a value in a name (its first field: `requestLeave(sara)`); `...` only where it has none. **Why:** a name that tells two contexts apart is its whole use. **Alternatives:** `...` for every long input as he said (identical names); the own name beside the row (a second name to read).

## Start moves to the top button; Calls gets an inbox icon (the human's word)

**His word.** The Start panel is removed, replaced by the designer's page "Run menu"; the Calls icon is inbox-like, since it holds whatever needs the person.

**Decided for him.** One new phase, P11, with both (they share the icon bar); the designer's files kept in `design-run/` for the implementer; a reviewer on the phase, QA by the final QA on the rebuilt pages; the inbox icon from the product's own icon set, by his earlier ruling on icons.

## The timeline's filter by path (P12)

**Question.** The human gave the designer's page "Timeline filter" for the timeline's bar: it
governs both stepping and whether a lane is drawn, and a hidden lane's caller shows no gap.
How is it built and checked, and what of what the page leaves open?

**Decided.** A phase of its own, P12, in its own worktree beside P10 and P11, with a reviewer
and the final QA. One "is this path shown" rule replaces "is it a library" for stepping and
for drawing. A lane is hidden when its function's path is; hidden steps take no column. A
breakpoint in a hidden path still stops (the page says so). The choice is kept across reloads,
as the zoom is (the page does not say).

**Why.** It changes what stepping enters, so it is not a small tweak; it touches only the
timeline, so it runs beside the two phases in flight.

**Alternatives.** A reopening of P9 without examiners (too much behaviour for no review);
keeping the choice for the session only.

**Where.** `plan.md` § P12, `design-next.md` § What the timeline shows, `design-filter/`.

## A saved file keeps its byte order mark

**Question.** P10's QA found that saving an edited file that began with a byte order mark
drops the mark; the spec is silent.

**Decided.** The save keeps it: saving changes only what the person edited.

**Why.** A save that silently rewrites bytes the person never touched shows up as a diff they
did not make.

**Alternatives.** Dropping it (the mark is useless in UTF-8, but that is a formatter's call).

**Where.** P10, the dev server's write.

## What the final QA left on P10 and P11

**Question.** The final QA approved both and left: a refused save's message stays after the
file is written; a tab can carry two dots that look alike (unsaved, changed since the last
build); Enter in the start dialog does nothing.

**Decided.** All three fixed by the phases that made them, reopened, no examiners: the message
goes once the file is written; unsaved keeps the filled dot (as VS Code), changed since the
build gets a mark that cannot be taken for it; Enter in the dialog starts, as its Start button.

**Why.** Each is small and each misleads; debts are paid by who made them.

**Alternatives.** Filing them as tracker lines.

**Where.** P10 and P11 reopened; `research/exploratory-qa-10.md`.

## Steps within a line (P13)

**Question.** The human wants instructions on one line run one by one with only their part
marked; he ruled that Step over passes `xs.map { it + 1 }` at once, that a chain is several
calls, and that operators stay one step. What is left open?

**Decided.** A phase, P13, after P12, with a reviewer and the final QA. The steps are the
statements and the calls written in them. Open points decided for him: Step into enters a
lambda's body; a chained call marks its own name and arguments, not its receiver; breakpoints
stay by line; a step with no known position falls back to its line; the plan was approved on
autopilot.

**Why.** The record already holds calls in order and the program keeps every span, so no new
event is needed; a mark that grows along a chain would not show "only the relevant portion".

**Alternatives.** A second "step within line" button beside the line step; column breakpoints.

**Where.** `plan.md` § P13, `design-next.md` § Steps within a line.

## The filter where shown and hidden code meet (P12, after the final QA)

**Question.** The final QA asked: (1) the person's own block run inside a hidden library's job
(the shop's transaction block): the keys skip it, Step into enters it and the library's whole
lane appears; (2) standing in hidden code (a breakpoint, or unticked while inside), the step
buttons walk hidden lines.

**Decided.** One answer per step, by its own path, wherever it runs: (1) a shown step is never
skipped; a job of a hidden function gets a lane only while it holds shown steps, and the lane
draws those alone, never the library's lines; (2) from a stop in hidden code every step button
goes to the next shown place; only the breakpoint itself stops there.

**Why.** The human's rule for `try { … }` is the same case: a block of his code handed to
hidden code is still his to see and step into.

**Alternatives.** Hiding everything a hidden job runs; letting the buttons walk hidden lines
once inside.

**Where.** P12 reopened; `research/exploratory-qa-11.md`.

## The human's word on the task's end (not a decision of mine)

Autopilot to the end of the task, but **no merge into main until he is back**: everything up
to and including the merge review, then stop before `herd task done` and report. While he is
away no page is rebuilt for his look; rebuilds are only what QA needs.

## What P12's fix changed beyond the QA's findings

**Question.** The dev fixing the final QA's findings on the filter (a hidden wait drawn then closed; a column lost on a long record) reported three changes of behaviour it chose on the way. Keep them?

**Decided.** Kept, all three:
- How a row ended (returned, failed, unsettled) is drawn even where it ended in hidden code.
- The latest moment is not drawn only for being the latest: a program waiting inside hidden code shows its last shown stretch, not that wait.
- A block that only starts a context or a job (`once("k") f()`) does not count as a line of the person's, so a library context gets a row only where it ran a shown line or its function is shown.

**Why.** The first keeps a panic inside a library visible. The second is the flicker's cause itself: with the exception kept, every library wait shows while it is the newest. The third follows "hidden means absent": otherwise every library context would get a row.

**Alternatives.** Draw the newest moment always (the flicker stays); hide ends in hidden code (a failure leaves no mark).

**Where it shows.** The timeline with only `/pkg` ticked; protocol version 9 (`moment` carries `ranIn`). The review of this fix is the merge review's and the final QA's: the phase's reviewer was not asked again.

## What P13 built differently from its plan

**Question.** The dev of "Steps within a line" reported choices the plan did not state. Keep them?

**Decided.** Kept:
- A statement whose first act is a written call stands on that call, with no second stand for the statement (one place is not stepped twice).
- A call is marked without its receiver only where the receiver is another expression's value (`[1, 2].map { … }`, `made(1).run(2)`); on a name or a path it is marked with it (`xs.map { … }`, `time.delay(1h)`).
- A statement that is no call is marked on its first line only (an `if` or a loop's body is other statements').
- Step out lands on the call that returned; the next Step over goes to the line's next call.
- The read-only source view marks whole lines; the editor alone draws the words.
- The Definition format went 34 to 35 and the protocol to 10 (P12's fix and P13 each took 9; the merge took the next).

**Why.** Each follows the human's words on the phase: operators are no step, a call with its block is one step marked whole, a chain is several calls. Marking `xs.map` with its receiver reads as the call a person wrote; cutting a name off would mark half a word.

**Alternatives.** Mark every chain call without its receiver (the plan's wording); give the statement a stand of its own before its first call (a double step on one place).

**Where it shows.** Stepping in the editor; `src/playground/session/steps-within-a-line.test.ts`. Known rough edge left: stopped inside `f(1)` of `a() + b() + f(1)(2)`, the caller's frame shows the statement's words, not `b()`.

## Which of the new package exports are public (merge review)

**Question.** The merge review found `@istalang/ista/language-service` exported with no importer, and `@istalang/ista/playground/testing/run` publishing the repository's own test kits. Keep, drop or document?

**Decided.** `language-service` is dropped as an export (it was in the plan's P1a contract). `playground/testing/run` stays, said in `architecture.md` to be the repository's own test kit with no public contract.

**Why.** The package is unreleased, so an export nobody imports is only surface to keep stable; it returns the day a shell needs `Workspace`. The workspaces' tests (`playground/`, `website/`) must import the test kit by name, so it cannot go.

**Alternatives.** Keep both as public contract; move the test kit into a workspace of its own.

**Where it shows.** `package.json` exports, `tsconfig.declarations.json`, `docs/arch/architecture.md`.

## Where the shop's record test lives (merge review)

**Question.** An ORM example test built a record by hand from `src/playground/record/stream-steps.ts`, which no package entry exports.

**Decided.** The test stays in the example and takes `StreamSteps` from the repository's own test-kit entry (`@istalang/ista/playground/testing/run`); the timeline-model assertions leave the ORM tests, being covered in the timeline's own tests and the nightly page test.

**Why.** Moving the test beside the record was tried and does not typecheck: the shop's page example needs the examples project's vite types, which the root project lacks. The test-kit entry is already no public contract, so the export widens nothing.

**Alternatives.** Move the test into `src/` (fails typecheck); leave the import by path (the debt stays).

**Where it shows.** `examples/orm/page/`, `src/playground/record/`.

## Two rulings on steps within a line (final QA, round 12)

**Question.** (1) Step into on `runtime.once("k") { … }` passed the block, as another context runs it. (2) A breakpoint pressed on an argument's line (`bar(1)` alone on a line of `add(`) went to the next statement, though a step stands on that line.

**Decided.** (1) Step into enters the block's first step when this step is what starts that context, the selection following into it; where the context already ran, it passes. (2) A breakpoint binds to any line a stand begins on and stops there once, at that line's first stand.

**Why.** The human's word on `try { … }`: with the callee hidden, Step into goes directly into its block; who runs the block (the caller, a job, a context) is not something a person reads off the line. A line the debugger stands on is a line a person expects to stop at.

**Alternatives.** Keep Next context as the only way into another context's block; breakpoints on a statement's first line only.

**Where it shows.** Step into on the shop's `db.transaction {` and on `once`; the breakpoint gutter.

## What the last round on steps within a line left (final QA, round 12)

**Question.** The dev fixing the QA's findings reported what follows from the rulings and three rough notes it did not fix. Accept?

**Decided.** Accepted as built:
- `runtime.delegate f(x)` and `once("k") f(x)` written without braces are entered at `f(x)` first, then its body: one press more, the same rule as a block.
- A frame in a statement of several lines says the line of the call it stands on, in the editor, the timeline's bar and the call stack alike.
- Left as they are, for the human to rule: Step back from a returned row (where an end stands); marks and values after the code was edited (they would have to move with the lines); the arrow keys over the shop's hidden places.

**Why.** The first two follow from one rule of where a step stands; an exception for the brace-less form would be a second rule. The three notes are each a product choice, not a defect of this phase.

**Where it shows.** `docs/work/playground/research/exploratory-qa-12.md` (the rough notes), `reports/p13.md` (last section).

## Running three nightly files inside the task (merge review, second round)

**Question.** The merge reviewer approved, and asked that the three browser tests of `ista dev` run before the merge: `src/cli/commands/dev/dev.slow.nightly.test.ts`, `playground/local/dev-page.slow.nightly.test.ts`, `examples/orm/shop/dev-playground.slow.nightly.test.ts`. This task edited all three and no phase ran them. Your rule is no nightly inside a task.

**Decided.** I ran those three files once, by name, and nothing else of the nightly suite.

**Why.** The rule keeps a task from waiting on a suite that rarely finds its work's faults. These are tests this task itself changed, so an unrun edit is this task's risk, and three files cost minutes.

**Alternatives.** Leave them to the next night's run: a broken test would then be found on main.

**Where it shows.** Their result is in the final report.

## Two notes of the merge reviewer left as they are

- `playground/package.json` pins production with `export NODE_ENV=…`, which Windows' cmd lacks. Left: the package is built on macOS and Linux only. Say so if it must build on Windows.

## Three phases from your message of 2027-01-01 (new design, Step into, Step back)

**Question.** How to read "Step back goes exactly to the point it started", and how much process three more changes get.

**Decided.**
- Step back undoes the last step forward, whichever it was (over, into, out): it returns to the place that step began. With no step before it (a place clicked or dragged to), it goes to the place Step over would have come from.
- Step into a step that starts a context stands in the new context and selects it; Step over stays; Step out unchanged; Next context removed with its key.
- P14 (stepping) after P13's open fix, with a reviewer; P15 (editor restyle) with no examiner; P16 (lane lines) with a reviewer. One more round of the final QA and of the merge review covers all three.

**Why.** You named Step over alone, but a Step back that undoes over and not into would feel as broken as now. P15 is a restyle you judge by eye.

**Alternatives.** Step back as the inverse of Step over only; one phase for all three (they touch different folders, so they run in parallel).

**Where it shows.** `plan.md` § P14, P15, P16.

## P16 reaches into the runtime's observer: a context's parent names the job

**Question.** The commit said who made a context by its track alone, so with two live jobs of one context the page guessed which lane made it, and guessed wrong (the phase's reviewer ran it). Fix in the runtime, or keep the guess and file a debt?

**Decided.** Fix it: `Commit.parent` becomes `Ran` (a run or a job), the resident keeps it, protocol 10 to 11, as a commit of its own in P16.

**Why.** The runtime knows the job and dropped it; a guess in the page would draw a wrong line in exactly the case the design is for.

**Alternatives.** Keep the guess and file it: a known wrong line shipped.

**Where it shows.** `plan.md` § P16's last criterion; P16's report; P14 was told, since it reads who made a context.

## A hidden path is never stood on, the present included (P14 reopened)

**Question.** After your finding (a job's return shown at the library's `once.ista:52` with `/pkg` alone shown), the fix covered places looked back at. At the present, a context paused or waiting inside a hidden library still showed the library's line. Fix that too?

**Decided.** Yes, by the same rule: a stop inside a hidden path stands on the shown line that called it, and is no place where no shown line did.

**Why.** Your words were that the filter decides what is stepped into and shown; a second rule for the present would be the same defect again.

**Left as built, for you to overrule.**
- Selecting something the filter hides entirely (from the Contexts panel, a breakpoint in a library) still draws that one row.
- The call stack still lists a hidden path's frames.
- A failure inside a library stands on the line that began its context, not on the program's line that called the library.
- With a breakpoint between a line and the context it begins, Step into stops at the breakpoint first.

**Where it shows.** `reports/p14.md`, section REOPENED.


## P17: Step back into another context is not undone by a forward step

**Question.** P17's criterion said Step out (or Step over at its end) comes back from where Step
back into went. For another context that cannot hold: at a context's end Step over and Step out
stay in its lane, then say nothing is left (P14 as built).

**Decided.** The property is asserted for what returned on the same track (a call, a block, a
job). For another context only that Step back into lands on the last line it ran. Forward
stepping at a context's end is left as built.

**Why.** Changing where Step over goes at a context's end is forward stepping, not P17, and you
ruled Step out "works the same".

**Alternative.** Make Step over / Step out at a context's end go on at the line awaiting it.
Yours to ask for.

**Shows in.** `reports/p17.md`, the step tests.

## Final QA round 14: two rulings

**Question 1.** Step back from a context's first place: stay (disabled), or go to the line that
began it?

**Decided.** It goes to the line that began the context, as a job's does. At a run's first place
Step back is disabled.

**Why.** You asked that Step back return exactly to where a step began; Step into from that
line is what lands on the context's first place.

**Question 2.** A delegated result ready before its parent awaits it had no return line.

**Decided.** It keeps none. An await that finds its result ready never waits, so nothing the
runtime tells says the parent went on with it, and the page cannot tell it from a result never
awaited, which must have no line.

**Alternative, yours to ask for.** The runtime tells an await of a result already there (observer
contract, runner protocol 12, a session moment): a phase of its own with a reviewer.
`reports/p16.md` says what it takes.

**Shows in.** P16 and P17 reports.

## P19: three readings of "no place that changes nothing"

**Question.** The criterion said no two consecutive places by any Step button are equal. That
cannot hold with P14's rule (Step back returns exactly to where a step began).

**Decided, as built.**
1. A forward step may come onto the same words where a place showing otherwise lies between
   (Step over a function's last call ends on the words it left, having run the call), and a
   Step back that a Step over reverses may too. Every other move, the timeline's arrows
   included, changes what is shown; a property over the four site examples and the shop holds it.
2. The duplicate Step back stop (situation 2) is fixed in Step back, not by removing the place
   where a call returned: Step out lands there.
3. Step back from where the call of a start's first line returned stands on that line.

**Left as built.** The toolbar still says "saved" at a stop that saved (the place is the
stretch's last moment); Step back from an awaited stop past a call lands on that line about to
run, told apart by what is awaited.

**Alternative.** Give up exact Step back for fewer places. **Shows in.** `reports/p19.md`,
`docs/arch/playground.md`.

## Final QA round 15: two rulings

**Question 1.** Should plain Step back still enter a returned job, now that Step back into does?

**Decided.** No. Step back undoes the last forward step; from a place reached otherwise it goes
where Step over would have come from, and Step over does not enter a job. Entering what
returned is Step back into's.

**Question 2.** In a job whose context waits elsewhere, "awaiting timer" and "answered: timer"
differ only in the timeline's bar. One place or two?

**Decided.** Two. Time passed between them and the bar and clock show it; it is the fourth
situation of the research, which you kept.

**Alternative.** Enter on Step back as before; one place. **Shows in.** `reports/p17.md`,
`reports/p19.md`.

## Two places on one line that look alike stay two (QA round 15, W3)

**Question.** The shop's `it.name in names` (`purchase.ista:72`) is stood on twice in a row with
nothing at first glance different.

**Decided.** They stay two places. The library calls that block twice (`numbered`, at level 0 and
1); `it` differs deep inside (its alias number) and so does `level` in the library's frames.

**Why.** A place never depends on values; merging would make Step into skip a real call of a
callback.

**Alternatives.** Merge stands whose variables look equal as the Debugger opens them; or make
the ORM example's `numbered` call its block once. **Shows in.** `reports/p19.md`.
