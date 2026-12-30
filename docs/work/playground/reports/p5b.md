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
