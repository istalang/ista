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
QA:           "P8a QA re-examined at ee41933bce (after the merge with P8b): VERDICT pass
              - Merge conflicts resolved rightly: both `answer` and `clock` are gone from the built-in panels and ids, and both sides' debts are kept. None of the spec's four texts came back.
              - P8b's own behavior I did not judge: only that P8a still holds with it.
              - The hidden Pause head now has a test.
              - Quick tests of playground/{panels,frame,kit,view} and src/playground: 849 passed. Browser suites (the site's page, playground/web end-to-end): 24 passed, so they now cover the fold fix's code too. Typecheck of root, playground and website/src/playground, and biome on those folders: clean.
              - Rollout's browser test passed again: two runs here, no failure.
              Still for a ruling, not blocking: a call its stand-in has not answered yet is listed and counted under Answered, as "Nobody yet"."
              Its first verdict was fail (a section folded by hand unfolded by itself when its call moved section); fixed in 8fb102a5a0.
              Earlier ambiguity it raised: the drawing's stopped scene keeps Pause with "At every await"; here Pause is absent then.
REVIEW:       "P8a re-review through ee41933bce: APPROVE, verdict recorded. No new findings.
              Judged: 8fb102a5a0 (a lead is followed once as an event, better than the derived version I suggested: a call moving from To answer to Answered no longer unfolds that section), d65b62de7c, the debts lines, and the merge resolution (the answer and clock entries both gone from built-in.ts and built-in-panels.ts, nothing lost in debts.md).
              Not judged: the design of the P8b commits that came with the merge, which have their own examiner. I read only how they meet P8a.
              Quick tests of panels, frame, kit, view and src/playground protocol and page pass on the merged tree (549), cohesion clean. No browser test run by me."
              Its first verdict was changes (led sections, one call row, one inset, browser tests, stale docs): all closed.
RISK:         - Browser files run by me once, before the merge with P8b: web/end-to-end.nightly (17/18, the one failure fixed and
                rerun green), local/dev-page.slow.nightly (22/22), website page.nightly (5/6, Rollout, see debt). The full,
                slow and nightly suites were not run on the merged tree.
              - The Pause switch after the run is over is covered by a component test and a session test, not looked at
                in a browser by me.
              - Widths under 760 px were not looked at.
