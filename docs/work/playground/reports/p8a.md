---
status: done
---
PHASE p8a — done
SHIPPED:      Start, Debugger and Calls are full-width sections that fold, no boxes: one `Fold` look, the kit's `Section`
              (folding kept by the page at `folded:<name>`), `Panel of="sections"`, `Inset`, `List inset`, `Aside`.
              Start: a section per function (`main` first), the first non-`main` open as drawn, button "Start <name>".
              Debugger: the run's buttons in its head (`RunButtons size="head"`), sections Contexts / Variables / Call stack /
              Saves / Pause. Calls: To answer (form at once for the oldest waiting call), then Answered, each counted; the
              Calls icon counts what is left for the person. No `answer` panel or id; none of the spec's four texts left.
              A panel opened at a call unfolds the section holding it, once (`useLedInto`, kit/blocks/fold/led-into.ts).
DEVIATED:     none of the plan. Readings of the drawing, where it or the spec is silent:
              - Calls is flat: no grouping by host module (`hostWords`, `CallGroup`, `grouped` deleted).
              - "Answered" is every call not left for the person, one in flight included, badged "Nobody yet"
                (ruled by the lead: stands).
              - Deleted with the four texts, with no word in their place: "It takes no inputs.", the idle hints of the
                Debugger ("The build is ready…", both "Press Run main…"), the breakpoints' empty text, the empty-state
                explanations of Calls/To answer, the answer form's heading, "Leave it waiting".
                "Nothing passes until you step or play." is kept (not one of the four).
              - Ruled by the lead: Pause keeps its head and "At every await" once the run is over, as the drawing's
                stopped scene has it; the choice is the next run's (`canChoosePause`, view/pace/pace.ts). A run that is
                over is told `paused` as the next run begins (`Pacing.pauseChosen`, session.ts `#tellRun`): one that ended
                standing at a breakpoint reads not paused. This touches src/playground/session (pacing, session.ts).
              - Ruled by the lead: calls in flight under "Answered" as "Nobody yet" stand.
              - A titled call left for the person still shows what was passed (it is what is answered).
PLAN IMPACT:  - `open(builtInIds.calls, call)` leads to a call left for the person; there is no `answer` id.
              - panels/shared/{call-row,call-values,outcome-words} moved to panels/calls/; `answeredCalls` (view/calls.ts)
                deleted, `isLeftOpen` exported; `callsReport` in calls-made.ts (the quiet filter line untouched).
              - kit/blocks/fold.tsx is now kit/blocks/fold/{fold.tsx,inset.ts,led-into.ts}; `Fold` has no `strong`.
              - Panels tested alone get the run's actions, so a `places` command is sent: assert with `sentOf(kind)`.
              - Test kits: `control(name)` (frame/timeline/looking.test-kit.tsx) finds a run button in the timeline, since
                the Debugger's head draws them too; browser kits answer in `panel(page, 'Calls')`, count on `'Calls'`.
              - For P8c (told through the lead): examples/orm database-panel.tsx:247 leads `useChosenUntil` by
                `session.item`; lead by `session.now.opened` as Calls does. `CallWords.noun` stays (Logs reads it).
              - P8b is merged into this branch (ee41933bce): `phase merge` needs no update for it.
DEFERRED:     none
DEBT FILED:   - [ ] Found by P8a, older than it: `website/src/playground/page.nightly.test.ts`, "leaves Rollout's deploy to
              the person…" is flaky (timed out in P8a's run and once on the task branch at 7611ad4f39; passed in QA's three runs).
QA:           "P8a QA re-examined at 038abb6179: VERDICT pass
              - Pause keeps its head and "At every await" once a run is over, as the drawing's stopped scene has it. Seen in a real browser (site example "A timer"): run over, switch pressed, Run main, and the next run starts Paused at its first timer.
              - Test added, uncommitted, for you to commit: src/playground/session/run-life.test.ts, "is told the pause chosen for the next run, which starts paused by it". A real session: pause and play after the end are told, and the next run starts paused. The tests you had covered the panel's press and a run ended at a breakpoint, not the next run itself. Green.
              - Quick tests of playground and src/playground: 937 passed, the new one included. Browser suites (site page, playground/web end-to-end): 24 passed. Typecheck of root and playground, and biome on both folders: clean.
              - The ruling on calls in flight under Answered is noted; I have no open points.
              - Your report's DEBT line says Rollout passed in QA's three runs: with this one, that is now right.
              - Not run: `ista dev`'s own browser test, on this commit. Widths under 760 px were not looked at."
              Its first verdict was fail (a section folded by hand unfolded by itself when its call moved section); fixed in 8fb102a5a0.
REVIEW:       "P8a re-review of 038abb6179: APPROVE, verdict recorded, no findings and no open debt of mine. The rule is one getter (pauseChosen), read by restart and by what an ended run is told, with a session test; the report is corrected. Quick tests of src/playground/session and playground panels, view and frame pass (588). No browser test run by me."
              Its first verdict was changes (led sections, one call row, one inset, browser tests, stale docs): all closed.
              QA's test of the next run (run-life.test.ts) was committed after both verdicts, with this report: test only.
RISK:         - Browser files run by me once, before the merge with P8b: web/end-to-end.nightly (17/18, the one failure fixed and
                rerun green), local/dev-page.slow.nightly (22/22), website page.nightly (5/6, Rollout, see debt). The full,
                slow and nightly suites were not run on the merged tree.
              - Widths under 760 px were not looked at.

REOPENED — final QA's B1 (research/exploratory-qa-5.md): the Debugger's rows could not be read at 272 px — done
CAUSE:        the row's end column (`kit/blocks/row.tsx`, `auto`) never shrank, and the saves put file, library, day and
              time in it; a wait's row cut its name before a "since…" that took up to four lines.
SHIPPED:      - `Row`: the end has half the row at most and is cut past that (`fit-content(50%)`), so the name is always
                there; what is cut is said whole where the pointer rests (`hint`, else the row's own words). The fit
                `cutTitle` is deleted with its one user.
              - Saves, as drawn ("2 Awaiting takePayment … 12:09"): number, what it had done, and at the end the time
                alone, with the day only where it is another day's. A library's file and whose it is follow what it had
                done, cut last; a line of the program's own and the whole date are the row's hint.
              - A wait's row, as drawn ("takePayment … To answer"): its name and where it leads; since when, and a
                timer's until, are its hint.
              Seen in a browser (shop under `ista dev`, 1440 px, panel 272 px, main selected): of 55 rows none has a
              body 0 px wide; the saves read "46 Awaiting purchase, com… 18:46".
EXAMINERS:    none, by the human's change relayed by the lead (small changes need no reviewer and no qa); the lead
              settles them with `herd skip`.
CHECKED:      quick tests of playground (954 passed), typecheck of playground, biome, cohesion, citations, knip.
RISK:         a row's hint is a native tooltip: it is not there on touch, and is the only place a wait's "since" and a
              save's own line are said.

REOPENED — from the human: the Debugger's top section removed — done
SHIPPED:      The Debugger has no block of how the whole stands (the pill and the message under it): its head holds the
              run's buttons and Contexts is its first section. design-next.md § Sections says so.
DELETED:      debugger/status.ts, its test and use-now.ts; with them `elapsed`, `second` (kit/words/times.ts),
              `stateWord` (view/ran.ts), `ranMain`. Words that had one reader left moved to it (cohesion):
              `compilingWords`, `NO_BUILD` → frame/message/strip.ts; `REPLAY`, `PAUSED`, `AT_BREAKPOINT` →
              frame/timeline/timeline.tsx; `isAtHit`, `CANNOT_START` → frame/timeline/pace-words.ts;
              panels/shared/main-run.ts → panels/start/. tsm.json loses the entry of times.ts.
NO LONGER SAID ANYWHERE (the block alone said it; nothing was put in its place, for the human to rule on):
              - how long a line has run without an await, and that it may be an endless loop that can be stopped:
                the timeline says only "Time stands still while a line runs."
              - why a run ended in a failure ("approve crashed: the office is closed.", a panic's message, "The runner
                failed: …"): the timeline says "The run ended."; a failed start or context still says why once it is
                selected (Why it failed). A lost runner's reason is nowhere.
              - that a run was stopped rather than finished: both read "The program is over."
              - the step's number of a place looked at ("Replay, step 5"), "Earlier steps are no longer kept" as a
                standing line, "N awaiting", "Held: one answer.", and after an end at a breakpoint "Play goes on to
                the next breakpoint it came to."
TESTS:        the browser kit read the Debugger's pill: `debuggerShows` now reads how things stand from the timeline
              (its pill of a place looked at, else the selected track's last word; `DebuggerShown.standing`, no `step`,
              no `debuggerPill`); the loop test measures for how long the timeline says a line runs.
EXAMINERS:    none, by the human's rule for small changes; the lead settles them.
CHECKED:      quick tests of playground and src/playground; typecheck of playground and website/src/playground; biome,
              cohesion, citations, knip. Browser files using the rewritten kit, once: web/end-to-end.nightly and
              web/files.nightly and the site's page.nightly (33 of 34, the one failure a stale test of the earlier
              reopening, fixed and rerun green), local/dev-page.slow.nightly (21 of 22, one expectation of the old
              pill's word, fixed and rerun green).
