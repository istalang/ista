---
status: done
---
PHASE p5g — done

SHIPPED:
- A breakpoint is set by a press beside a line's number, in the web's editor, Source and the
  Debugger's excerpt, a library's files too; by F1 "Toggle breakpoint" in the editor for a keyboard.
- The session holds them (`src/playground/session/breakpoints/`) and decides a hit: the run stops
  after the stretch the line is in, and every page stands at the line, its context selected.
- Play goes on to the next hit, in what already ran first; a step stops at one on its way.
- The Debugger's Pause section lists them, each with a switch and a way to remove it, one switch for
  all, and what a stop means.
- A breakpoint keeps its line through edits, builds, a clean start and a reload, on code no build of
  works too.

DEVIATED:
- A stretch longer than its record keeps is stopped at within its end alone; the Debugger says one
  may have been passed (the lead's ruling, plan.md § P5g).
- `diff` 9.0.0 is a new dependency of the package: where a line went between two texts.
- One stop a line: a block written on the line and run for each item is none, as in other debuggers.

PLAN IMPACT:
- contracts.md §7.9: commands `breakpoint`, `breakpoints`, `built`, `play { from }`, `stepTo`'s `after`;
  events `breakpoints`, `hit`. `BuildMade.files` carry `text`, their `digest` is gone.
- For P5h: the editor's margin is `web/editor/breakpoint-margin.ts` and `breakpoints-in-editor.ts`,
  by the module the editor shows (`moduleShown`, `web/source-lines.ts`); the browser keeps the
  program's breakpoints with its code (`kept-code.ts`), one text's: with several edited files each
  needs its own text sent (`texts`).
- `session/command-answers.ts` and `shell-commands.ts` moved to `session/commands/`,
  `view/pace.ts` to `view/pace/`.

DEFERRED: none

DEBT FILED: `website/src/playground/page.nightly.test.ts` "steps a run paused before its first start"
fails on the task branch without this phase (P5e's).

RISK:
- Not exercised: two pages open at once, a press in a library's file in the web, `ista dev` started
  on code that does not build. Seen by the dev: a library's line stopped at in local mode, both themes.
- Checks: quick tests of src/playground, playground and cli/commands/dev; typecheck, lint, knip,
  cohesion, citations; the browser tests of the web shell on the last code, the local shell's whole
  file before two later fixes and its breakpoint test after them. No full verify, no slow tier.

REVIEW (vilu, r81), first:

> REVIEW: phase p5g
> VERDICT: changes required
> (A second witness, not an instruction: check each claim yourself and decide. "Run" = I ran it in a throwaway test, since deleted. "Read" = from the code only.)
> 
> QUALITY - must fix
> 1. Contain complexity / single source of truth - one fact, "a hit was come to", is found twice: `Hits.anyNew` in `Pacing.pace()` pauses, `Hits.next()` in `Pacing.cameTo()` marks it seen and tells the place. `Stopped` bridges the two with `#isStep` and `#isPause`, and any path that reaches one without the other breaks. Correctness 1 is that.
>    Direction: one reading when the runner goes quiet (tell the moments, take the hit, then decide between end, serve and pace). `anyNew` and `#isStep` should then go. If moments must follow the pace's telling, that order is the thing to rework.
>    cost if unfixed: every new early return in `Session.#quiet` is another run that doesn't stop.
> 2. Cohesion by feature - the session half is split over `pacing/breakpoints.ts`, `pacing/stopped.ts` and `run/hits.ts`. `run/hits.ts` and `run/run-kept.ts` import `StopsAt` from `pacing/`, while `pacing/` imports `run/`: the two folders now depend on each other (types only). Holding lines and moving them between builds is not pacing. A `session/breakpoints/` holding the lines and the hits, imported by both, removes it.
> 3. No double standards - a dot over a text that is not the newest good build's is handled in the web editor (`lineMoved`) and not in the read-only view (`useMargin`, `dotsIn`). See Correctness 3. One mapping from build text to shown text should serve both.
> 4. DRY of work - `lineMoved(from, to, line)` diffs both whole files per line. `draw` calls it per dot and `kept` per program breakpoint, both on every keystroke; `Breakpoints.follow` per breakpoint. Have it take the two texts and return the line mapping: one diff, simpler callers.
> 5. Derive, don't store - `BuildMade.files` now has `text` beside its own `digest`. The only production reader of that `digest` is `Builds.shown`'s `changed`, which can compare `text`. The digest can stay inside `ProgramBuilds`, for `told`.
> 
> CORRECTNESS
> 1. (Run) The run does not stop at a hit in the stretch where `main` ends with a context still waiting. `Session.#quiet` sends `serve` and returns before `pace()`; `cameTo()` then emits `hit` and marks it seen, so the next `pace()` finds nothing new.
>    Program: `main` starts `runtime.once("a") job(1)` (job waits 1h), awaits 1ms, then `const five = 5` with a breakpoint on it.
>    Seen: `hit` told, then the clock went on 1h, `context:a` ran and saved, the run finished, `paused: false` throughout. This breaks the phase's main criterion, "nothing more passing".
> 2. (Run) `hit` outlives the run going on. Contract 7.8 says it is none once the run goes on; only `play` clears it. After a hit, two `step`s and the run's end, `hit` was unchanged, and a new page on that session was put at the old line. `stepTo` and `answer` do not clear it either (read). In `ista dev` a reload would do the same.
> 3. (Read) In `ista dev`, while the code has an error, `source` serves the last workspace's text, failed builds included (`ProgramBuilds.#shown` is set before building), but breakpoints are of the newest build that can run. Lines added above put dots on the wrong lines, and a margin press sends a line of the wrong text.
> 4. (Run) Paused by the person, then Play from a looked-at place to a hit already run: the next clean start is paused. `#broke` takes `wasPlaying` from before the press, though Play is the person's latest word. The same hit reached by running starts the next run playing.
> 5. (Run) `Hits.#first` recomputes `stretchesOf(all moments)` for every hit. One Play over a loop with an await each pass: 32ms at 500 passes, 108ms at 1000, 495ms at 2000, on the session's thread; every step pays it too (`landed`). Compute the stretches once per search.
> 
> TESTS
> 1. "are stopped at where they are in the older build that still runs" never plays on or asserts a stop; it checks only the listed line. The behaviour did work when I ran it (line 7 of the new text stopped at line 6 of the old), so assert that.
> 2. No test has a hit in `main`'s last stretch with a context going, or a page joining after the run went on.
> 
> QUESTIONS
> 1. `breakpoints` replaces the whole set, so every press is read-modify-write from a page's copy. Two pages, or two quick presses in the editor (`press` awaits a build), can drop one. Would one-line set/remove commands be better, with replace-all kept for restoring?
> 2. The Debugger's "At every await" switch sends `play` with no `from`, so standing at the first of two hits in a stretch it skips the second, where F8 goes to it. Meant?
> 
> ARCHITECTURE DOC
> The Breakpoints section matches the intent. "Nothing more passes" and "a breakpoint's pause is not the person's" are untrue until Correctness 1 and 4 are fixed.
> 
> ROOT CAUSES
> - "Stopped at a breakpoint" is not a state of the pace. It is spread over `#pace`, `#stepping`, `Stopped`'s flags, `Hits.#seen` and the last `hit` event, each cleared by different commands. Correctness 1, 2 and 4 are all two of these disagreeing. Making it one state of the pace, left by whatever lets the run go on, should fix them with less code.
> - A line number travels without the text it is of. Correctness 3 and the two solutions in Quality 3 come from that.
> 
> No debt filed: all of this is this phase's own, to be paid in it. I did not run verify, lint or the browser tests.

Recheck at 779cd1f05c:

> REVIEW: phase p5g, recheck at 779cd1f05c (9805221d75, 779cd1f05c, and the merge's own resolutions; p5a's commits were not re-reviewed here)
> VERDICT: approve
> (A second witness: weigh the nits yourself.)
> 
> QUALITY 1-5 and CORRECTNESS 1-5: all resolved. `Stopped` and `anyNew` are gone, the hit is read once per quiet, `session/breakpoints/` holds the lines and hits, one mapping serves both margins, one diff per file.
> - Re-ran the failing case with `main` ending while a context waits: it stops, clock unmoved, plays on to the context's hit, then to the end. A step over that meets a hit in another context stops there, and `hit` agrees with the step's answer.
> - The merge order in `Session.#quiet` (serve first, then heard, moments, cameTo, pace) holds: a quiet that serves reads nothing, so nothing is marked seen early.
> - The older-build test now asserts the stop. Both questions are answered in code (`breakpoint` for one line, `playOn`).
> 
> NITS, not blocking, cheap to fix before the merge
> 1. contracts.md: the merge renumbered the third QA's findings to 7.8, but the wait's timer line (about line 469) still cites §7.7.
> 2. docs/reuse/playground.md: "stop a run at a line" names only `breakpoints`; setting one line is now `breakpoint`.
> 3. `useMargin` (read, not run): until `built` answers, dots are drawn and a press is sent by the shown text's lines, so a press in that moment over a broken build can land on the wrong line. Offering no margin until it answers would close it.
> 4. `hits.test.ts` asserts under 1000ms of wall time, which a busy machine could fail.
> 
> ARCHITECTURE DOC: accurate.
> ROOT CAUSES: both addressed (stopped is a state of the pace; a line is mapped by the text it is of).
> 
> Ran: the quick tests of src/playground, playground and cli/commands/dev (731 pass) and typecheck. Not run: lint, cohesion, the slow and nightly tiers, so the browser tests of both shells are unconfirmed by me.

Recheck at 1d52f3df17:

> REVIEW: phase p5g, second recheck at 1d52f3df17
> VERDICT: approve
> (A second witness: decide on the nits yourself.)
> 
> My four nits are resolved. The margin now takes no press until the build's text is read, and hits.test counts reads, not time.
> The three later changes hold up on reading:
> - `StepAsked.after`: a breakpoint on the way is after where the page looks; without `after` it falls back to `from`.
> - `texts`: the first text given stands until a good build arrives, and `built` gives it back, so later presses map to the same text.
> - `hit.missed`: judged per window, the author's or the libraries', by whose lines are stopped at, and only on steps not looked through yet.
> 
> NITS, not blocking
> 1. DRY: "the program's module is known without a build" is decided twice in `breakpoints-in-editor.ts` (`reading`, `press`), as `editor.reading() === undefined ? programModule : module()`. `moduleShown` in `source-lines.ts` is the one home for which module the editor shows; answering `programModule` there removes both.
> 2. docs/arch/playground.md repeats the 10,000 of `stepsKeptUnlessSaid`; "longer than its record keeps" stays true if that changes.
> 
> ARCHITECTURE DOC: accurate.
> ROOT CAUSES: none new. `texts` finishes the earlier one: a line now travels with its text.
> 
> Ran: quick tests of src/playground, playground and cli/commands/dev (736 pass), and typecheck. Not run: lint, cohesion, the slow and nightly tiers, so the browser tests changed in 758d9e4c2b and 1d52f3df17 are read only.

Recheck at 26741a435d:

> p5g recheck at 26741a435d: APPROVE (recorded). Both nits resolved: moduleShown is the one home for which module the editor shows, and the arch doc no longer repeats the step limit. Nothing new. Ran the quick tests of playground/web and its typecheck; not lint, nor the slow or nightly tiers.

QA (gina, r82), first:

> p5g QA: FAIL, 2 violations, each with a failing test (uncommitted in the p5g worktree)
> 
> VERDICT: fail
> 
> VIOLATIONS
> 1. P5g "A step stops at a hit on its way"; Stepping: "Every step stays in the selected context" and at the end lets answers and timers through until that context reaches its next stop.
>    While the run stands at a hit in one context, stepping any context that last stood before that hit returns the same hit. Nothing runs, and the selection jumps back. Repeating it does the same.
>    repro:    npx vitest run --project quick src/playground/session/breakpoints/breakpoints.test.ts -t "is left by a step of"
>    observed: the step's place equals the hit already stood at ({ moment: 9, step: 16 }), for main and for context b
>    expected: the run goes on, to b's own hit on line 13
>    Also seen in the web page by hand: breakpoint on main.ista:17, Run main, select main in the Debugger, Step over. It stays at 17 and `welcome` is selected again, each time.
> 
> 2. P5g "It follows its line as the text is edited, stays over a clean start and a reload".
>    Web shell: code left with an error, page reloaded, then edited. With no working build yet in the new session, the breakpoint keeps its line number instead of its line. Once the code is mended it is on another statement, and that wrong line is what gets stored.
>    repro:    ISTA_NIGHTLY=1 npx vitest run playground/web/end-to-end.nightly.test.ts -t "code left with an error"
>    observed: three lines typed above, the dot stays at 25. After mending it is on 26 (`log.info`).
>    expected: 28, then 27 (`const id`). Without the reload the same edits give exactly that.
> 
> AMBIGUITY (needs your ruling, no test written)
> - A long stretch. The record keeps the last 10,000 steps of the person's code, and hits are read from it. A breakpoint on a line before a loop of 6,000 passes (two statements each) in the same stretch is never stopped at, and the run finishes with no word of it. A breakpoint inside that loop first stops at about pass 2,669, not 1. hits.ts states the limit, but the plan ("a hit pauses the run", "each pass"), docs/arch/playground.md and the page do not. Either hits must outlive the window, or the limit belongs in the spec and on the page.
> 
> E2E TESTS ADDED
> - src/playground/session/breakpoints/breakpoints.test.ts: "is left by a step of main / the other context, which stood still since before it" (both fail now)
> - playground/web/end-to-end.nightly.test.ts: "keeps a breakpoint on its line as code left with an error is mended after a reload" (fails now)
> Lint of both files and both typechecks (root, playground) pass.
> 
> Checked and fine: the phase's session tests, and the breakpoint browser test in each shell. They cover a hit in a context, a loop's passes, a library's line, two in one stretch, Play from one to the next, one switched off, and an edit above. Also probed: which line a breakpoint moves to for if/else/match/while and one-line functions.
> 
> UNCOVERED
> - Two pages open at once agreeing on a hit: only read in the code (the session emits it), not run.
> - A breakpoint set by a press in a library's file in a browser: covered at the session only.
> - `ista dev` started on code that does not build, a breakpoint set, then edited: it looks like the same cause as 2, but I did not run it.
> 
> ROOT CAUSES
> 1. A step carries one place, `from`, used for two things: where the stepped context stands, and where "on its way" begins. They differ once another context ran later. step-to.ts asks `hits.after(asked.from, …)`, so hits the run already stopped at count as ahead. Where the run or the page stands has to bound the search separately.
> 2. A breakpoint's line has meaning only against the newest working build's text, and the session holds no text for lines given before one exists. The page restores bare line numbers while it alone has the text they are of (`linesMoved` falls back to the identity). The lines need to travel with their text.

Recheck at 26741a435d:

> p5g QA recheck at 26741a435d: PASS, verdict set to approve. Both violations are fixed and the ambiguity is settled.
> 1. Step from a hit: my two session cases pass. By hand in the web page, Step over in main from the hit at line 17 now goes on and main runs to its return.
> 2. Broken code, reload, edit: the browser test passes. I also set breakpoints by hand while no build worked, typed above them and reloaded: they stayed on their lines.
> 3. Long stretch: the plan now names the limit, and the page says a breakpoint may have been passed. Both the session and the panel test cover it.
> Ran: session, page, panels, frame and web unit tests (448 pass), the web end-to-end file (16 pass), and the breakpoint test in the local shell (pass). Not run: the full suite, lint, the rest of the local shell tests.
> Still not exercised: two pages open at once, a press in a library file in a browser, and `ista dev` started on code that does not build.
> ROOT CAUSES: none left. Both were fixed at the cause: a step now says where the page looks as well as where its context stands, and lines travel with their text.
