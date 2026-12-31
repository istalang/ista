---
status: done
---
PHASE P8b — done
SHIPPED:      The clock is moved from a menu on the timeline (`frame/timeline/clock/`): Next due, +1 hour, +1 day,
              +1 week, Go to a time, each the command the Clock panel sent. The Clock panel and its id are gone
              (`panels/built-in.ts`, `protocol/runner/built-in-panels.ts`); the debugger's timer wait opens the
              menu (`useClockMenu(session).ask`). R5: a stop that cut a move by hand tells it (`hit.cutMove`,
              required, `number | undefined`), said on the timeline. R4: a timer the clock reached is "held" only
              paused at the present (`holdsDue`), in the debugger and on the timeline's mark ("about to go off"
              while playing). The bottom bar is one row at 1440, 1100, 800 and 390 px and scrolls sideways in
              itself (browser cases in `frame/places/places.nightly.test.ts`).
DEVIATED:     With your ok (#239360): what only the Clock panel read is deleted in `session/` and `protocol/`:
              `WaitShown.set`, `TimerSet`, `session/record/timers-set.ts`, the `timerSet` and record `now` seams,
              the `clock` event's `started` and the view's `clockStarted`, `TextInput`'s `keys`.
              Beyond the table's lines, for R4/R5 and the reviewer: `debugger/contexts.tsx` (the due words, `Leads`),
              `debugger.test.tsx`, `panels/shared/standing-words.ts`, `at-the-place.test.tsx`, `kit/words/times.ts`
              (`aheadWords` deleted), `kit/blocks/field.tsx` (`isLabelBeside`), `view/pace/controls/control.tsx`
              (`ControlIcon`, `isExpanded`), `view/page/tipped-button.tsx`, `row-menu.tsx` and `example-picker.tsx`
              (on `CardPopover`), `session/pacing/` (`BreakpointStood` taken out of `index.ts`).
PLAN IMPACT:  Merge points: P8a at `debugger/contexts.tsx`, `debugger.test.tsx`, `built-in.ts`; P8c at
              `protocol/page-events.ts` and `session/run/` (my lines there are deletions; take both).
              `hit` events in tests now need `cutMove`; `clock` events no `started`.
              `useFramePortal().portal` is `undefined` until the frame is known; `CardPopover` draws nothing then.
              `design-next.md` § Clock says Next due is "the first of `timersOf`"; built is the first still ahead
              (one due and held is not a move): the text is yours to make say so.
DEFERRED:     none
DEBT FILED:   R4 and R5 paid, their lines deleted. Filed by QA, not this phase's (as slow at `e10ab3dd91`): a move
              of the clock about 60 days ahead in the site's Leave example freezes the page 21 to 24 s.
QA:           (tiro, r114, final) "P8b recheck at 90df25f959: approve. Next due shows its whole time at 1440 and
              390 px and still moves the clock; all earlier findings are paid. Not blocking: across a year change
              (time with "2027") the name is cut to "re…", so sara and reza look alike there. Not covered: ista dev
              page, and the nightly files P8b changed, were not run by me."
REVIEW:       (humi, r112, final) "REVIEW: phase p8b, recheck of ab62eabe09, 90df25f959
              VERDICT: approve (recorded)
              No findings. The overlay waits for its frame in `useFramePortal`, so every card gets the fix and not
              the clock's alone. A move is cut only where some of it is left. `ControlIcon` is taken out of
              `Control`, not copied. The three stale comments and the contracts typo are gone, and the page freeze
              is a debt line with its measure.
              Quick tests of the frame, view, web, breakpoints and pacing: 321 pass. Not run: lint, typecheck,
              nightly. A second witness: decide for yourself."
RISK:         Browser files I changed and did not run: `website/src/playground/page.nightly.test.ts` (`clockOf`,
              `dayOn` through the menu) and the users of `frame/both-shells.test-kit.ts` and
              `frame/places-walked.test-kit.ts` (`web/end-to-end`, `local/dev-page`, `page.nightly`); only
              `places.nightly.test.ts` ran (17 pass). `ista dev`'s page was not driven by QA. Floor at the last
              code commit but one: build, typecheck, lint, knip, cohesion, citations clean; 933 quick tests of
              `playground` and `src/playground`. Next due's name is cut hard where the time carries a year.
