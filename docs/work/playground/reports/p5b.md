---
status: done
---
PHASE p5b — done

SHIPPED:
- One position (`view/history/position.ts`, page state `position`): `{run, moment, step?}` or the
  present. Back and Forward walk every moment and the lines before each, whatever stream ran it
  (`frame/timeline/position-walk.ts`); a save, its mark or its row pressed stands there; looking
  back pauses a playing run, Play and leaving a replay go to the present. Selection never moves it.
- Timeline: stretches derived from the moments (`view/history/stretches.ts`), every one kept to
  the end of the run: awaits, saves, returns, failures, what ended unsettled, the bars between;
  the line at the position or the present, followed as it moves; the clock of the moment looked
  at; a ruler whose labels are cut, never overlapping. The header's context combobox is gone.
- Code in both shells (`view/history/code-looked.ts`, `line-marks.ts`, one reading for the editor,
  Source and the debugger's lines): the line boxed, lines run with `name = value` beside them,
  the rest dimmed, awaited and failed lines as the program stands. A head over the editor (file,
  read only + back, "Lines may have moved", error count) and the list of errors under it
  (`frame/code-pane.tsx`). Local Source follows the position (R5).
- Debugger reads what is selected as it stood at the position: line, Variables, Call stack,
  Saves / "Awaits, not saved" (rows pressed stand there), "Replay, step N of M".
- R2: Tab passes through the editor until the code is typed or clicked in, then indents; Escape or
  leaving gives it back (`web/editor/tab-key.ts`).
- Both merges of `playground` (P5c, P5f, then P5e) are in the branch.

DEVIATED:
- contracts.md §7.3 gained one bullet, as built: **a moment stands for the last line before it**
  (one home, `view/history/line-stood.ts`). A stream stops some steps after its line, its calls
  returned, so the stack and values are read at the line's step, and that line is no second place
  of the walk. contracts.md is yours: keep or reword.
- Marks cover the whole stream's record up to the place, not the stretch alone: a value is told
  on the statement that wrote it, so the stretch alone lost `id` after its wait.
- A value is written beside a line only once its statement is over (its frame went on), since the
  record tells a statement's changes whole (QA violation 1). So the boxed line shows none yet.
- P5c's `frame/timeline/replay-steps.ts` (`useStops`, per-stream walk) is removed; `isStop` lives
  in `view/history/steps-read.ts`.
- Shared readings the frame needs moved from `panels/shared/` to `view/` (`view/history/*`,
  `view/awaited/*`), on the reviewer's finding. `LineMark` gained `error` (a build's, never muted).
- `tsm.json`: `kit/words/times.ts=12` exports, with its reason. Track buttons are named with
  their state (`main, not saved, returned`).

PLAN IMPACT: none (last phase). Before merge: `herd phase update p5b` if `playground` moved.

DEFERRED: none

DEBT FILED (debts.md, open):
- P5b review: the code looked at is asked once per consumer, derivations unmemoized (the page has
  no `memo` among the toolchain's exports: needs one exported or a page unit).
- P5b review, for the lead: `Viewed.moments` typed dense, held sparse (P5a's contract).
- P5b: `web-shell.nightly.test.ts` "opens the example picked last…" flaky, on the task branch
  before P5b too.
- P5b QA, for the lead: a start's stream records steps while it stands `awaited` (§7.1, §7.3).
- P5b QA: `saved` is a place beside the `awaited`/`returned` it follows: a press that shows no change.
- P5b review, for the lead: a statement's changes told whole on its first step, so the page
  infers when it ended (`statementsOver`); a step per change would delete it.

QA (nuka, r62), first verdict:
> VERDICT: fail. Checked green: web end-to-end browser tests 8/8, local `ista dev` browser tests
> 9/9, 169 quick tests of the touched folders. Probed by hand in a browser: ruler labels (none
> overlap or clip, also across a day change), the timeline following the present and the position
> on a run wider than the page, crashed and broken states, a save and a mark pressed.
> VIOLATIONS: 1. a replay writes beside a line a value that did not exist yet at the place looked
> at. 2. R2: Tab from the header enters the editor and types. 3. W3 (minor): with a build in use
> and the code broken, the error lines get the grey "old" bar, not red.
> AMBIGUITIES (reported, not resolved): B3 says the replay "loses the box once the code is newer
> than the build" as a defect; the canvas says old marks lose their fill; as built the boxed line
> becomes a grey left bar. R7: a link pressed still puts the caret on the site's column, so Monaco
> lights every occurrence of that word; the line itself is now marked `at`. Round 2's preface
> lists "answers" among the timeline's marks; P5b's bullet does not, and none is drawn. "The clock
> at that step's time": the timeline's clock follows the position; the Clock panel keeps the
> program's present. Every moment is a place, so `awaited` then `saved` are two presses that
> change nothing visible.
> UNCOVERED: the artboards are not in the repository: states held against the texts describing
> them, not the canvas; someone with the canvas must do the visual pass. Phone width (390) not
> driven. DebugMany with twenty contexts not run.

QA recheck, final:
> p5b recheck: approve. 2057992f37 fixes all three violations: walk-real-run passes, Tab test
> passes, error lines stay red (added playground/kit/source/line-mark.test.ts). Green: playground
> quick 546, web end-to-end 9/9, web-shell nightly 10/10. Local shell nightly not rerun after the
> fix (same SourceView path via drawnAs). Left as noted, not blocking: the boxed line itself shows
> no value until its statement is over while Variables may already hold it; a loop line loses its
> earlier pass value while the current pass is open. Ambiguities and the two debts stand as
> reported; the artboard visual pass is still unverified.

REVIEW (gima, r61), first verdict:
> VERDICT: changes required. Must fix: 1. "a moment stands for the last line before it" has three
> homes. 2. `frame/` and `web/` import `panels/shared/`. 3. DRY: two algorithms for the steps a
> stretch owns, `ranOf` twice, `stretchOf` respelled, a statement's site twice. 4. stale comments.
> Correctness: Back with no place before jumped to the present.

REVIEW rechecks:
> p5b recheck: approve (with the filed debts). All four must-fixes and the Back correctness
> finding are paid in 2d8ff56865.
> p5b recheck of f63d083117: approve. The three nits and the stale walk comment are paid.
> p5b recheck of 997ea5a174..6a7b9694fc: approve. `drawnAs` gives the muting rule one home for
> both drawers, `error` is its own mark variant, tab-key.ts is contained with its rejected
> alternatives. One debt filed (statementsOver). Read from the diff, no tests run.

RISK:
- The artboard match was checked by me on two replay screenshots only, and by QA against texts:
  the human's visual pass of DebugReplay, DebugMain, DebugPaused, DebugMany, StateCrashed,
  StateBroken is still owed. His points 1 to 5 are his to confirm in the page.
- QA's ambiguities (above) are product rulings, undecided.
- Local shell browser tests last ran green (9/9) before the final QA fixes; web ran after.
- The stub-shell flake fails more often alone on this branch (3 of 4) than before it (1 of 4).

REOPENED — the time shown, the selection, plan.md "Library lines" (the page's half):

SHIPPED:
- The time beside the buttons: reported as stuck; it did not reproduce and nothing was changed.
  The human ruled it fine. His run is now a browser test (`website/src/playground/page.nightly.test.ts`):
  at every place the time shown is the ruler's over the line.
- **The place looked at selects its context** (6794d30867, 916a018fb9). Cause: selection (the view)
  and position (React page state) were two states with a rule keeping them apart. The page's view
  now holds the position and derives the selection from it (`src/playground/page/view.ts`), so a
  plug-in's panel follows too. One picked by hand holds until the place next moves; at the present
  the last one picked by hand stands.
- **Library lines** (58029a7e55, a4c27abbbb):
  - The code always shows the line stood on. A library's file is read only and says whose it is
    (`library orm 0.1.0`), in the editor's head, in Source, in the debugger's lines. Values and
    stack are of that line's frame.
  - Back and Forward pass over a library's lines and the moments standing on them. "Step through
    libraries" in the timeline, off at first and there only where the program links a library,
    makes them stops. It changes the walk alone.
  - A row or a mark goes to its own place whatever the toggle says; a row made in a library says
    its file, line and library.
  - Back at the present, the editor shows the program again where the walk had led elsewhere.
- Done-when: the shop walked both ways in a browser (`examples/orm/page/page.nightly.test.ts`), every
  place of its run in a session (`shop-example.slow.test.ts`), a small linked library
  (`playground/frame/timeline/walk-libraries.test.ts`).

DEVIATED:
- A moment stands on the line its `site` names (`view/history/line-stood.ts`), no more on the last
  line before it: with library lines recorded, `main` returning from the line that called a library
  has the library's lines last.
- One line is never a place twice running: a block run per item on one line is one stop, where it
  last began. Without it 7 of 64 presses over the shop changed nothing. So a one-line loop is not
  stepped pass by pass.
- The debugger's Variables are of the innermost frame with a line, a library's too; before, of the
  person's nearest.
- contracts.md §7.3 amended: the position selects its context, a moment's line, library places
  passed over, P5c's `useStops` bullet replaced.
- `page.nightly.test.ts` of the shop was red since P5e (the Database panel's words): repaired. Line
  assertions of statements removed there and in `dev-playground.slow.nightly.test.ts`; p4a adds its own.

PLAN IMPACT:
- p4b: the walk and the marks take a record with gaps (tested); `status.ts` `replaying` is p4b's to
  change to `authorsFrom`.
- p4a (`authorSite`, `CallLink`): no code of this half reads a call's site. In the shop's page test
  keep its lines and this branch's words.

DEBT FILED (debts.md, open, besides those above):
- The clock moved by hand while playing jumps past timers (p1c merged the fix: tick it with the merge).
- `library-lines.test.ts`, one test of p4a's: failed once on a busy machine, passed 9 runs after; cause unknown.
- A statement in the Database panel links into the ORM (ruled: p4a, `authorSite`).

QA (nuka, r62):
> Selection: approve. 6794d30867 and 916a018fb9 meet contracts §7.3 as amended. Note: looking again at
> the place already stood on (same mark pressed twice) drops a hand selection. [Kept, on purpose.]
> Library lines: approve. 58029a7e55, a4c27abbbb, 78bc564a34 meet every P5b item of the reopened
> done-when, each with a test that passes. Green: quick playground + src/playground 571, web
> end-to-end 10/10, shop page nightly 2/2, shop-example.slow 1/1. No test added: coverage is whole.
> Not rerun: local ista dev nightly, and P4a commits were not judged (their own QA). Notes, not
> blocking: (1) "Step through libraries" is hidden at small widths (small:hidden), so a phone cannot
> turn it on; the plan does not say. (2) canGoBack reads moments only, so with every earlier moment
> standing in a library Back is disabled though a line of the person could be reached, by reading
> alone, not reproduced. (3) The review debt of a Database statement linking into the ORM stands for
> the lead. Earlier ambiguities, debts and the unverified artboard pass stand.

REVIEW (gima, r61):
> 6794d30867: approve. 916a018fb9: approve.
> Library lines (58029a7e55 and the merge feade1b05e): approve with debt. "A moment stands on the line
> its site names" keeps one home; the walk takes its rule of what is a stop as a parameter, so a place
> shows the same however it was come to. Root cause of the debt: one `site` answers two questions,
> "which line ran" and "which line of mine caused it".
> a4c27abbbb: approve, all three nits paid. 78bc564a34: approve, formatting only.

RISK:
- Checked on 78bc564a34: the local shell's browser tests and the shop in a session, 11/11.
- QA's note 2 cannot happen today: a run's first moment is a start beginning, which stands in no library.
- Until p4b merges, a long run's record loses the person's early lines to the library's.
- Still owed: the human's own look at the artboards, and his word on these changes in the page.

AFTER THE MERGE of p4a, p1c and p4b:
- The debugger says "Replay, step N", no more "of M": a number is never used again once its step is
  undone, so the last one counts nothing. The canvas has the count; dropped with the lead's leave.
- `record.dropped` deleted (the event, `StreamSteps`, contracts.md): only tests read it, and
  `authorsFrom > 0` says what they meant.
- The shop's page test waited on the run before for "The program is over": it now waits for that to go.
- Paid: the clock moved by hand (p1c), a statement's link into the ORM (p4a).
- Verdicts on the merged branch at 577ddb58a7: REVIEW (gima) approve; "577ddb58a7 edits p4b's unit
  (`stream-steps.ts`) after p4b's last verdict, so p4b's reviewer has not seen that edit. It is a pure
  removal and reads clean to me." QA (nuka) approve; "Green: quick playground + src/playground + orm
  playground 589, web end-to-end 10/10, shop page nightly 2/2. Not rerun: local ista dev nightly." It
  passed in this dev's run before the commit, with dev-playground, shop-example and thread-runner, 15/15.

## Stepping (reopened a second time), and the final QA's findings

SHIPPED:
- The toolbar as drawn: Play or Pause (F8), Step back (⇧F10), over (F10), into (F11), out (⇧F11), Next
  context by its name (F9), To the end, Stop; each says what it does and its key in a tooltip.
- `stepTo`, one command of the session, answers where a step stands: what already ran at once,
  else the run let go on until the context stepped is there, paused again. One rule for both
  (`src/playground/history/stepping.ts`).
- A step is held back by no answer another context waits for. It stops short, and says so, where its
  own context waits for the person, or one it awaits does, whatever timer stands beside that call; it
  names the call, and Next context goes there. Pause ends one.
- "Step into libraries" changes into alone. The last moment is the present: Paused, never Replay.
- The timeline's line is dragged by a handle, by a press on the ruler, or by a slider's keys. It snaps
  to lines, selects their context and runs nothing.
- Final QA: B2, B9, W1 (one line stood on for both shells, the present's too, a link's line with a mark
  that ends as the page moves on), B8, W2, W8, W9 (its first half), W10, R1, R2, R3, R9.
- The debugger's tree and the clock read as of the place looked at (`runThere`).
- Found on the way, fixed: "Earlier steps are no longer kept" was said for a blink while a stack was
  still being read, and its test passed by that blink; the header's menu and the tooltips draw inside
  the frame by one unit (`playground/frame/frame-portal.ts`).

DEVIATED:
- The lead ruled: a step isn't held back by what another context waits for (the plan had the clock
  obey Play's rule), and Pause ends a step.
- A step that stopped short leaves the page at the present with its context selected, not at a place.
- That something began is no place of the line any more (R1).

PLAN IMPACT:
- A panel reads the line a link went to as `viewed.source` only until the page moves on.
- `stretches.ts`, `linesOf` and the rest of a run's history are the package's now
  (`src/playground/history/`), read by a page through the entry.

DEBT FILED:
- A value a `case` binds is written beside its `await select` (W9's second half; the lead: p4a's).

RISK:
- Over HTTP a step's answer may come before its events: the page then waits for the moment it names.
- Owed: the human's own look at the toolbar and the drag, in both shells.

QA (nuka, r62), after one round of changes:
> p5b recheck (34629daa32, 464769a48e, e10d949387): approve. 1. Step out: one answer now, a context own
> function is called by no line (not offered, as over) from its first wait and after; out-real-run tests
> pass as you resolved them, plus your test of a function that hands on its call. 2. W10: design.md §10
> names what a phone width drops. Green: quick playground + src/playground + orm playground 670, web
> end-to-end + site page + shop page 21/21, playground typecheck. Not rerun: local ista dev nightly (12/12
> before these fixes). Still uncovered: R2, R3, R9 exercised, the human look at toolbar, drag and artboards.

The local shell was rerun by this dev at 464769a48e, with the shop's slow test: 13/13.

REVIEW (gima, r61), after two rounds of changes:
> phase p5b, recheck of 464769a48e. VERDICT: approve. PAID: Step over runs what a function hands on whole
> where somebody waits for it, and goes on into it only where nobody does. Step out goes past a frame
> that ended to whoever waits, alike before and after the wait. One home: the record says `isWaitedFor`,
> the page works nothing out again. NITS, not blocking [filed in debts.md].

PLAN IMPACT, added: a frame of `variables` says `isWaitedFor` (contracts.md).

After the two approvals, by the lead's ruling: a step ends where a context it awaits, however far,
waits for a call open for the person, even beside a timer; the page names that call and its context, and
Next context goes there, nothing run (`src/playground/history/person-awaited.ts`, tested on the leave
example). Paid with it: the review's two nits, and the flaky `library-lines.test.ts` (its cause found).

Verdicts at f6a262a5a8. REVIEW (gima): approve; "One rule, `personAwaited`, read by the session to end a
step and by the page to name Next context: what is named is where it goes." QA (nuka): approve; "Green:
quick playground + src/playground + orm playground 664, web end-to-end + site page + shop page 21/21,
playground typecheck. Not rerun: local ista dev nightly." This dev ran it at c21778d2ad: 13/13 with the shop's.

## The drag over every place (reopened a third time), and the third QA's findings

SHIPPED:
- **The drag reaches every place a step can stand on.** The places are the session's to say (`places`),
  by the rule the steps land by; a test explores every place over, into and out reach from each, and
  each is one. Over the whole shop too, and by a slow drag in a real browser, on Leave and the shop.
- **Drawn and dragged by one layout:** places lie evenly, 10 px apart, in a column that grows up to
  640 px; the line stands where the drag left it. A column with more places than that (a library's
  loop, stepped into) gives a drag one a pixel, the arrow keys the rest.
- With "Step into libraries" on, a library's lines are places of the drag too.
- Causes: places lay by step number, on top of each other (as you read it); a line repeated was held
  where it was last begun, while a step stands where it was first; step out stood on returns the drag
  had no place for; and the box re-centred under the pointer near an edge (W4).
- **Smooth on the shop:** about 14 ms of work a move in a dev build. Three parts of the page each read
  the stream's whole record at every place, up to 1.4 MB; it is read once now.
- Third QA: B1, B4, W1, W4, W5, W6, R1, R2, R3, R5, R6, and Next context as ruled.

DEVIATED:
- W1 is fixed in the record's own reading (`stackAt`): a line's writes are there from the next line on.
- R6 is in the compiler: a start's entry is `untraced`, so every trace of a run ends at the function
  started, in `ista run` too, not in the playground alone.
- A step's message lies over the page, above the timeline, not under the header.
- The arrow keys pass over a stop in a library while its lines are not stepped into; a drag comes to it.

PLAN IMPACT:
- For P5g and P5h: a column's width is its places'; `RunControls` and `timelineOf` take the places held.
  A hit of a breakpoint is a place already, being a line begun.

DEBT PAID: a save a place beside its await; the record read once per consumer; the site's test of a
run paused before its first start (P5g's find); a random failure of P5c's form test, its generator's.
DEBT FILED: what is left of that second one (deriving again at each call).

RISK:
- The human's own look at the drag, in both shells, is still owed.

After the review: the present is always the drag's right end (it could be missed while a context had
begun and not stopped); every place of a long run is read in one pass (1200 waits: 2095 ms, now 6);
a line is kept in sight through a resize by one rule. After QA: the local page's flaky test, caught.

REVIEW (gima, r61), after two rounds:
> recheck at b8be456f2e. VERDICT: approve (recorded). The debt is paid: among is one slice over
> lastIndexAtMost, with the same bounds as before. Nothing new; architecture doc accurate; root causes:
> none. Ran: vitest over src/playground and playground/frame, 44 files, 359 tests pass; playground
> typecheck clean. Not run: nightly and browser tests, lint, cohesion, full verify.

QA (nuka, r62):
> p5b recheck (255bb5cc3b..b8be456f2e, the drag over every place and the third QA findings): approve.
> Green: quick playground + src/playground + orm playground 720, playground typecheck, web end-to-end +
> site page + shop page 25/25. Probed and holding: W1 (standing on a line, its writes are not there yet,
> in a loop too), W6 (900 px, looking back: nothing cut, where one stands said), B4 (a step message gone
> at the next move and at a new run). No test added: each item I checked has one. One flake, filed in
> debts.md: local dev-page "keeps every past moment drawn" failed once in 3.9 s (an assertion) in a
> whole-file run, then 4 of 4 passed; message not kept. Not exercised: R2. Not judged: merged p5a and p5g
> commits. Still owed: the human look at the drag, toolbar and artboards.

## Wave 3: the refactor and the debts

SHIPPED:
- **Asked once, one way:** `useAsked` takes one `{ key, ask }`; the latest of several asks is told by
  `latestAsked`; a question to the record is asked once a view. One press of a step asks each thing
  once, counted by a test that fails without it. At the present the debugger and the timeline read
  one stack; they asked it in two ways before.
- **Derived once:** the code's marks are the same object while what they are read off is, so the
  editor compares no text.
- One each: `isPlaying`; a refused start's words; `resultOf` and `refusalOf`; `thrownMessage`; a
  session's field by its one name; what is out of reach. `retry` and `lost` are both optional.
- **A person sees:** no "Stopped" after picking an example; the picker named "Example" at 390 px; the
  Debugger speaks of answering calls only where one can be left for the person; a page of another
  version than `ista` told to load again, with a button for it; a `Time` in a call's arguments, answer
  and result written as a time; a refused start in the same words everywhere.

REACHES outside the phase's list, approved (#235710, #235745): `useAsked` and one line of the ORM's
database panel; the `time-point` mark of the interface schema and its readers (`kit/words/values.ts`,
`kit/form`, `kit/schema`); `http-transport.ts`, `session-transport.ts`; a line each of `start.tsx` and
`to-answer.tsx`; `leftToPerson` on the `run` event (`run-state.ts`, `page-events.ts`, one line of `session.ts`).
Also one import line of `frame-shown.ts` (P5a's), the stack's types having moved beside it.

DEVIATED: `stretchesOf` is not memoized here: the plan gives it to P5a. `placesOf` asks one at a time
and never keeps the latest alone: a program that plays outruns the answers.

PLAN IMPACT:
- A plug-in or a test reading `viewed.timers` or a `timer` event reads `timersOf(viewed, over)`; how one
  timer stands (`ahead`, `due`, `missed`) is `timerStands`'s, never worked out by a reader.

DEBT PAID after P5a, P4b and P3 merged, none left:
- The stack's reading is in `view/history/` (`stack-there.ts`, `line-stood.ts`, `record-of.ts`), with
  `standingPlace`; the debugger keeps `shownFrame` and what it draws.
- The marks are kept by `useMemo` over the parts of the view they name.
- P5a's: the `timer` event is gone, and `Viewed.timers` with it. A page reads the timers off the waits
  and the clock (`timersOf`), at the present as looking back. `protocolVersion` is 4.
- `runThere` is kept by the parts of the holding it reads, so what is read looking back stays the same
  object too. A timer of an ended run says it never went off in the Clock, the timeline and the debugger.

CHECKS: quick tests of the playground, `src/playground` and the ORM example, 1,137 passed at 91b03ede06;
the whole quick tier 15,727 at 7306c6df1f; typechecks, lint, cohesion, knip, citations, layers. In browsers
at ac621655db: web 80 passed and 1 failed, local 24 passed. The failure is P2c's known debt:
`playground/page.nightly.test.ts` "lays its panels out by the width of its own box".

RISK: loading the page again from its button (`location.reload`) has no test beyond the button.
The human's look is still owed.

REVIEW (gima, r61), after debts and nits paid, at 91b03ede06:
> VERDICT: approve (recorded). A second witness: check it yourself. Both nits are paid: timerStands is the
> one rule, read by the list and by the debugger row, with no search and no fallback, and the test now says
> "Never went off" is shown. Nothing new, no debt of mine left. ARCHITECTURE DOC: accurate. ROOT CAUSES:
> none. Ran: vitest over playground and src/playground, 110 files, 871 tests pass; playground typecheck
> clean. Not run: browser tests, examples/orm, website, lint, full verify.

QA (nuka, r62), after two rounds of changes (a `Time` mark that refused valid times; a due timer of an ended
run still said to be held in the debugger):
> p5b recheck (ac621655db, 91b03ede06): approve. A timer of an ended run now says "Never went off" in the
> Debugger too; the Clock, the timeline and the Debugger go by one rule (timerStands), and nothing reads the
> old "due" flag. Looking back at an ended run still says how the timer stood then, by reading. Green: quick
> playground + src/playground + orm playground 861, both typechecks, web end-to-end + site page 26/26. No
> test added. Not rerun: shop page and local ista dev (both green before this fix). Still owed: the human look.

## The final QA's findings (reopened a fifth time)

SHIPPED (`research/exploratory-qa-4.md` § Wrong):
- **W1:** the timeline's spoken place says how what is selected stands where it stands on no line:
  `main, returned`, `main, awaiting, ended`; "before its first line" is said of a place looked back at
  alone. Where `main` waits, the line it waits on: `standingLine` passed over a stream that ran lines
  while it waited (`ran`), so the code marked none for it either. It goes by how the last moment left
  its stream, so a context that returned and was saved stands on no line.
- **W2:** at a breakpoint of a run that is over, the debugger says what became of it: "The program was
  stopped.", "ran on to its end.", "ran on until it failed."
- **W3:** a wait's row keeps the start of its name (six characters, so `timer` is whole) and its times go
  on to a second line, by the row's own width: whole at 272 px in a wide page and on a page of 900 px.

DEVIATED: none. PLAN IMPACT: `standingLine` is the package's, so every shell's code follows W1's line.

DEBT FILED: P6, the dev server missing a file change under load (found here, not of this change).

RISK: a wait with a long name shows as little as six characters of it where its row is narrow.

CHECKS: the whole quick tier at fd18bd5019, 15,735 passed and one ORM test out of its 20 s under load, which
passes alone; the playground's and `src/playground`'s at 4153f2ef6f, all but the `ista dev` test filed above,
which passes alone. W3's browser test at fd18bd5019. The other browser tests were not run here since: the
reviewer ran the web shell's, 17 of 17, at fd18bd5019, before `standingLine` last changed.

REVIEW (gima, r61), at 4153f2ef6f, and again at 75116f8a27 (a comment alone):
> VERDICT: approve (recorded). A second witness: check it yourself. PAID: standingLine goes by how a stream
> was left (stood), not by a list of kinds, so a context that returned and was saved holds no line, and `ran`
> is passed over by one filter with no special case. The test covers both, selected and not. No debt of mine
> on P5b is left.

QA: skipped by the lead's brief, the final QA rechecks W1 to W3 by hand.

## REOPENED 6: the highlight lost on the timeline, and a live function's line

SHIPPED:
- **The highlight of the line stood on stays.** Walking into a library's file opened it as a document of
  the editor's, and a program lists its modules in the order it loaded them, an open document first. A
  build is told by that list, so the page read the same texts as another program: "Build 1, behind your
  code", every mark of the run muted as of lines that may have moved, until the next build. The files are
  now told by path (`readOf`, `src/playground/build/program-builds.ts`).
- **A live function's line is one** over the awaits that took no time (`livePieces`,
  `timeline-model.ts`). It breaks where the function really waited: the run's clock moved, or a person
  answered meanwhile, for whom the clock stays. A context keeps a piece a stretch. `design-next.md` amended.

DEVIATED: none. PLAN IMPACT: `Track.ran` is pieces, `{ from, to }`, no more columns.

CHECKS: in a browser on the ORM's page, held keys, drags, steps, tracks and files at random, with and without
the libraries: lost within two moves before, never in 149 readings after. Quick tests of the playground
and `src/playground`, 957 passed, each fix with one red first; typecheck, lint, cohesion.

REVIEW, QA: skipped by the lead's brief (the human's rule for small changes).

RISK: a stand-in's answer a person lets go by hand from its panel counts as no wait, since no time passed.

## REOPENED 7: every `.ista` file alike, the std stepped into as any library

SHIPPED:
- **One rule, by the path.** `isOfLibrary(path)` (`foundation/language/names/code-owner.ts`, over
  `path-segments.ts`) is its one home: anything outside `/pkg`, the std's paths among them. `CodeOwner`,
  `ownerOf` and every `whose` are gone: from the record's events, frames, sites, steps and a build's files.
- **Every file is recorded alike:** the std's functions tell their statements and variables. Lowering asks
  only whether an entry has a body and a frame (`isRecorded`).
- **"Step into libraries" is a filter on places and nothing else** (`linesStood`, `history/lines.ts`),
  asked by stepping, the places of the timeline and the keys. Off, everything stands where it did: the
  tests of stepping and places kept their expectations. The box is always there, but at a phone's width.
- **The std's files are listed, read and opened as a library's,** `library std`, read only, in both shells.
  A build names one by its document, `std:time.ista`. The web page holds no text of them, so it asks the
  session once, as `ista dev` does (`source`).
- **Two windows, by the same function:** the person's 10,000 steps, every other's 100,000 (was 25,000). The
  ORM shop's `main` runs 77,745 of them, 22 of the person's, and loses none. A full window is about 48 MB a
  stream on each side of the runner; a stack read cold takes 20 ms, and goes on from there.
- `protocolVersion` is 6.

DIFFERENCES KEPT, each with why:
- **Where a wait, a log, a save and a moment stand:** the nearest line outside the std (`written`,
  `siteShown`), else every wait would stand on the std's own `await`. Untouched by the ruling.
- **`isOfStd`** is asked for that, for whether a segment ran the program's own work, and by lowering for the
  std's kept entries. No reader of a page asks it, but for the words `library std`.
- **The language's own machinery** marked `untraced` in the prelude has no frame, in no trace either.
- **What nobody in the program called** (the std's scheduling, what serves a context) is untold until it
  calls the program's: it has no caller to stand under.
- **A std function written in TypeScript** has no lines, so a step goes over it.

DEVIATED: none. PLAN IMPACT: P9 records beside this: the `call` event has no `whose`, `FrameNote` has
`makes`, and a stream is made with `isLibrary`.

DEBT FILED: none.

WHAT TO WATCH (no QA, by the lead's brief):
- Stepping into with the box on enters what the language calls too: an operator of a std type, a loop's
  `iterate`, an await's `onAwait`, a template's `toString`. They are lines of a library that really ran.
- A stream that waits is told `ran` more often, since the std's code serving a context runs in it. Such a
  stretch is drawn only where it has a place to stand on.
- Memory of a run in which many contexts each run tens of thousands of std steps.

CHECKS: the cost before and after, on the shop: run time the same within noise (17.5 s), its module 4%
larger; a loop of std calls alone 1.45 s to 3.35 s. The quick tier, 15,813 passed and one that asserted the
old rule, since replaced; after the merge of `playground`, 1,882 passed over the playground, the runtime,
`ista dev` and the ORM's. Slow: the shop run and its stacks, the threaded runner. In a browser: the web
shell's 71, but the one below that was fixed after and passes since; stepping into the std in `ista dev`.
Not run: the other `ista dev` browser tests, the site, the full verify.
- Found by the browser tests, and fixed: a renamed file's old name was read back from the build.
- After the review, its debt paid (cf6e9aee46): a stream's outline and the calls read off it are kept while the
  stream stands (`StreamSteps.standing`). With 75,000 steps held a step takes 3 to 6 ms (was 37 to 79), all
  places 10 ms (was 45), a stack at each place of a drag 9 ms (was 37), the first reading among them.

FOR THE LEAD: a run has no bound over all its streams, before this change or after: each start and context
holds up to its own two windows. This change makes the most a stream can hold four times what it was (about
48 MB), so many contexts that each run tens of thousands of library lines add up. The shop's one context
holds 11,160. A bound over the run would drop the oldest library steps of any stream first; not built, not asked.

REVIEW (gima, r61), at 83f93c859f:
> VERDICT: approve with debt. A second witness, not an instruction: check it and decide yourself. QUALITY:
> 1. Derive once: a stream's outline is made again at each question, and the window it walks is now four times
> as large. 2. Docs: definition.md still says `isToldByStatement` reads `written`; contracts.md has a blank
> member in `Site`. WHAT HOLDS: one rule by the path, in one home, as the human ruled; `CodeOwner` and every
> `whose` are gone. `linesStood` is the one filter, for steps, places and keys. QUESTION: memory, is there a
> bound over a whole run? CORRECTNESS: none found. ROOT CAUSES: the window's size was chosen by what the stack
> costs, not by everything that walks it. The record has no one derived reading its askers share. (It did not
> read the rest of the 27 merged commits.)

REVIEW (gima, r61), the debt paid, at a6116b01a2:
> VERDICT: approve (recorded). A second witness: check it yourself. PAID: the outline and the calls read off
> it are kept by how the stream stands: a stack at each place of a drag 0.4 ms (was 38), once the first
> reading, 44 ms, is made; a step 5 to 7 ms after it (was 55 to 75). I looked for a stale answer and found
> none. Both docs are right. The memory answer is honest: no bound over a run, before or now, said for the
> lead to rule on. NIT: three paid lines of debts.md are ticked, not deleted. ROOT CAUSES: none new.

The nit is paid. QA: skipped by the lead's brief (what to watch is above).
