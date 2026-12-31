---
status: done
---
PHASE P7a — done

REOPENED (the human: the playground's top-left icon is not the brand's), no examiners by his ruling.

SHIPPED:
- The header's mark is the brand's symbol (`brand/symbol.svg`, the site's favicon), 24 px, in every shell: they all draw the frame's one header. `npm run brand` writes it as a module, `playground/frame/top-bar/brand-symbol.ts` (a data URL; `brand/export.ts` `modules`), since the page is built into the package and each shell serves what it chooses: no file to serve, no copy by hand. `header.test.tsx` holds the header's image to the source (red before).
- `frame/` was at its ten entries: the top bar's files moved to `frame/top-bar/` (`header.tsx`, its test, `top-action.ts`, the symbol), by `tsm move`, imports and docs with them; the badge's words (`buildWords`), which only the header reads, moved from `message/strip.ts` to `top-bar/build-badge.ts`.

FLOOR: quick tests of `playground/frame` and `brand` (227), both typechecks, biome on `playground` and `brand`, cohesion, citations. The whole `npm run lint` (depcruise with it) was still waiting in the machine's queue at the commit.
NOT MINE, seen: `npm run knip` reports `Card`, `Table`, `Column` of `playground/kit/blocks/` unused, a hint on `@types/react`, and design-next's two css files.
NOT DONE: no browser look at the header in a shell.

REOPENED (the fifth exploratory test, and the human's rulings since), at 7ed9216b11. No examiners, by the human's change: the lead settles them.

SHIPPED:
- B2: the main area keeps its layers to itself (`isolate`, `frame.tsx`), so no layer of the editor stands over the drawer or takes its presses. Held in a browser at 390, 700 and 759 px by a layer with a z-index of its own put in the main area (`places.nightly.test.ts`; red before).
- W1: a panel in front of the code leaves "No errors", the error count and "Lines may have moved" unsaid: they are the code view's (`code-pane.tsx`; `places.test.tsx`, red before).
- The open side panel's icon is the blue of its left border; the icons are 24 px in cells 48 px square, the bar still 48 wide (`icon-bar.tsx`). The 390 px page and the drawer hold (the places browser cases).
- Step back stands before Play wherever the run's buttons are mounted (`run-buttons.tsx`; `run-buttons.test.tsx` red before; `panels/debugger/debugger.test.tsx` held the old order and now holds this one).
- Next context leaves the context of the place looked at, not the one selected in the Debugger (`stepping.ts` `contextLeft`, the button's words by the same rule; `steps.test.tsx`, red before). Before, with another selected, every press came to the same place again.
- `design-next.md` (icon bar, the run buttons) and `docs/arch/playground.md` (Next context) say the rulings.

NEXT CONTEXT, what I tried and could not make wrong (for the human):
- Session, the test program of `stepping.test-kit.ts`, the run ended and paused live: from every place of main (lines 15 to 21, and each of its stops) `stepTo context` lands on the first line the next context ran after that place.
- Browser, the shop under `ista dev` from this worktree, the run ended, standing in main at lines 18, 17 and 15 of playground.ista (Step back 1 to 16 times), Next context pressed four times; the timeline said each time:
  1. "demo, line 20" (playground.ista): demo's first step, the line that began it.
  2. "main, line 29" (purchase.ista): main runs the transaction's block for demo, so those lines are main's on the page.
  3. "demo, line 62": demo's next new line, its wait at line 27 resumed inside the line it stood on.
  4. the same: nothing is left.
- What he may have seen, both by design today: (1) a context's first step is shown on the line that began it, in main's code; (3) standing on the transaction's lines, which read as demo's but are main's, the next is demo's line 62, not the block's next line.
- Not done: live and paused in a browser (my script did not get the run to pause in the one try), and the site's Rollout example.

FLOOR: quick tests of `playground` (957), both typechecks, lint, cohesion, citations; `places.nightly.test.ts` by its file (20).

The first report follows.

SHIPPED:
- A panel says where it stands (`place`: side with an icon of its own, under another side panel, bottom, main; protocol version 5), checked as a stand-in's list is read (`panelsProblem`: place, icon, the page's own ids, two panels by one id). The frame has an icon bar (48), a side panel (272, a drawer at a phone's width), a bottom panel with tabs, and panels as tabs of the main area; no right panel, no module naming a dock or a side.
- One list of tabs for the main area (`frame/code/open-files.ts`): files and panels at an item, one tab in front, one close rule, the file the editor shows held beside it. `look` (a person, a link) takes the front; `lead` (the run) changes the file and leaves a panel in front. A tab whose panel is listed no more stays, named by its key, to be closed.
- Every `session.open` caller lands on its panel's new place; a name that is no panel's is said in the page's messages, as a section under no panel is.
- The run's buttons made once by the frame (`RunActionsGiven`, `useRunActionsGiven` throws outside a frame), drawn by `RunButtons` at a size (`bar`, `head`); one `TippedButton` for them and the side icons.
- A side panel's sections share at most 60% of it and scroll as one; one asked for (`open`, its head) is brought in sight. The page's note is over every place.
- Docs: `docs/arch/playground-plugins.md` § Where a panel stands, `contracts.md` §6, `docs/reuse/playground.md`, `playground/README.md`.

DEVIATED:
- The page's own panel ids are in the package (`src/playground/protocol/runner/built-in-panels.ts`), not in `panels/built-in.ts` alone: the runner refuses a plug-in's panel by one of them. P8a and P8b delete `answer` and `clock` in both.
- Outside my files, one line each: `web/web-shell.ts` (`goTo` takes whether to focus), an import in `frame/header.tsx` (both P7b's); `examples/orm/page/page.nightly.test.ts` compiles and no more (P8c).
- Not in the design, decided here: a main panel's tab stays in front while the code follows the run, and yields only to a person's look or a link. The bottom bar belongs to the tab shown: under Logs the run's controls are not drawn (their keys still work). No "From …" head over a plug-in's panel: its package is in its icon's tooltip and description. The side panel shown first is Files. The side icons are my own drawings (the human ruled the product keeps its icons).

PLAN IMPACT:
- P7b is merged into the phase (510c54d689), its way where we met: the top button, Stop out of the timeline (its icon gone from `control.tsx`), no offered build, the changed dot on the one `FileTab`. The top bar is the drawing's 50 px (`header.tsx`; the site's page test expects it). `tsm.json`: the contract entry of `run-actions.ts` decided nothing after the merge and is gone.
- P8a: To answer stands under Calls and Clock under Debugger for now. The Debugger mounts `<RunButtons size="head" />`. `PanelHead` is silent where the place names the panel. A side section is a `Fold` in a box of its own that draws its top line (`side-place.tsx`): keep it when Fold is restyled.
- P8b: the clock's button is the time button of `timeline.tsx` `Controls`; `InBar` (`kit/place/in-bar.tsx`) puts a bottom panel's buttons in the frame's bar.
- P8c: Logs' filter is under the bar, not in it; `InBar` is there for it (with a 226 px panel about one log line shows). The Database panel is a main tab reached from Calls' links only until its place is given.
- Browser kits: "the timeline is the bottom tab shown" (`timelineShown`), `panel(page, title)` waits until drawn, Play's name is `/^Play/`.

DEFERRED:
- "The bars' heights" below 1440: the bottom bar is 42 px at 1440 and wraps to 65, 96 and 184 px at 1100, 800 and 390. The drawing has no narrow widths; held at 1440 only. For the lead to rule.

DEBT FILED:
- `debts.md`: P7a to P8c, `examples/orm/page/page.nightly.test.ts` does not pass until the database panel has its place.
- Not mine, seen: `npm run knip` fails on `docs/work/playground/design-next/{ista,next}.css` (unused files, there before this phase). `src/cli/commands/dev/dev-playground.test.ts` failed once under load (already in `debts.md`).
- Paid here: the 760/1100 px clause; R2 reworded to the two edges.

QA (numa, r108), final, on the merge with P7b, at 23f8b7b489:

    P7a QA re-examined at 23f8b7b489 (P7b merged in): PASS. The merge broke nothing of P7a's.

    - Sizes measured in a browser, web shell: the top bar is now 50 px at 1440, 1100 and 800 (61 at 390, where it wraps); icons 48, side panel 272, bottom panel 226, its bar 42 at 1440. No sideways scroll at any width.
    - Runs: places, page, framed and the website's playground page browser tests, 52 of 52 with the quick places tests; quick playground and src/playground, 933 of 933.
    - Root and playground typecheck, biome, depcruise, cohesion and citations are clean. knip fails only on design-next's two css files, there before this phase.
    - Scope: I judged P7a's criteria on the merged code. P7b's own behaviour I did not re-examine; it has its own examiners. Its end-to-end, files, web-shell and dev-page browser tests I did not run.

    Still open: the bottom bar's height below 1440 (65, 96, 184), which your report defers to a ruling; Logs' filter in the bar, handed to P8c in the report but not in P8c's Done-when.

  Before the merge, at 52e6cbe047:

    P7a QA re-examined at 52e6cbe047: PASS. Each section at a side panel foot has its 1px line again, one line each and not doubled (measured in a browser at 1440x900). All places tests pass, browser cases included; playground typecheck and biome are clean. No findings of mine are open; the three questions for you to rule (bottom bar height below 1440, top bar 56 vs 50, Logs filter outside the bar) are unchanged.

  Before it, at e3fac6322a:

    P7a QA re-examined at e3fac6322a: PASS. A section asked for is brought in sight.

    - In a browser at 1440x900: a second section unfolded by its head, under a 60-row one, scrolls into view. New case in places.nightly.test.ts, committed after your two commits. `open` on a section is covered by your happy-dom test (the scroll is asked for each time), not in a browser.
    - The 13 places browser cases pass; quick playground/frame tests pass; playground typecheck and biome are clean.

    One cosmetic regression from these fixes, not blocking: the sections at a side panel's foot have no line between or above them. Each Fold is now the first child of its own div, so Fold's `first:border-t-0` removes every top border (computed 0px on all three). next.css draws one (`.sct{border-top:1px solid var(--line)}`). Before 5b5e37009a the line was there. Fix it here in side-place.tsx, or leave it to P8a, which restyles Fold: your call.

  At 5b5e37009a:

    P7a QA re-examined at 5b5e37009a: PASS, both violations are fixed.

    - Note: whole at 1440, 1100, 800 and 390.
    - Sections: Files keeps its height and each section scrolls to its last row at all four widths. The Debugger over Clock at 390x844 is now 186 px high (was 55).
    - The drawer's lower z-index: checked at 390 and 700 over the real Monaco editor; nothing shows through.
    - Runs: places tests 39 of 39, the 12 browser cases included; playground typecheck and biome clean. knip no longer reports RunAction; it still fails on design-next's two css files, which were there before this phase.

    Not blocking, read in the code and not run: sections now scroll as one, and `open` unfolds a section without scrolling to it. Under a side panel with a long first section, a second one opened by `open` can stay below the fold. No built-in has two sections today.

    Still yours to rule, unchanged: the bottom bar's height below 1440 (65, 96, 184 px), the top bar at 56 against the drawing's 50 (P7b's file), and Logs' filter standing outside the bar (P8c's panel).

  First, at 492d0db3ef (changes; fixed in 5b5e37009a):

    VERDICT: fail

    VIOLATIONS
    1. design-next.md, Where a panel stands ("is said in the page's messages"): a note must be readable. The icon bar covers the first ~20 px of every note over the page.
       repro: `ISTA_NIGHTLY=1 npx vitest run --project quick playground/frame/places/places.nightly.test.ts --bail=0 -t "shows a note whole"`
       By hand: web/testing/framed.html, Debugger, "At every await", Run main, press the held mark.
       observed: "Lost asked to stand…" reads "st asked to stand…"; elementFromPoint at the words' start is the "Side panels" nav. Same at 1440, 1100, 800 and 390.
       expected: the whole note is visible.
    2. Same section ("a collapsing section at the foot of that side panel"; `open` shows its section): two long sections under one side panel push it out of reach.
       repro: same file, `-t "keeps a side panel and its sections in reach"`
       observed: with 60-row sections, Files is 0 px high (its head and buttons gone). At 1440x900 the second section spans y 556-916 while the middle row ends at 674, so its last rows are behind the bottom panel. Same at all four widths.
       expected: the side panel keeps some height, and every section can be scrolled to its end.
       Milder with built-ins alone: at 390x844 the Debugger is 55 px high above an unfolded Clock.

    E2E TESTS ADDED
    - playground/frame/places/places.nightly.test.ts, with placed.html and placed-page.test-kit.tsx: a plug-in's panel in the box of each place at the four widths (4 pass); the two violations (8 fail).
    - places.test.tsx, "a panel open at two items": each item keeps its tab and its own page state into the next run (passes).
    - knip.jsonc: the new test page is an entry.

    AMBIGUOUS, for you to rule
    - "The bars' heights" at all four widths. The bottom bar with Timeline open is 42 px at 1440, but 65 at 1100, 96 at 800 and 184 at 390, because it wraps. design-next.md says the drawing has no narrow widths; the Done-when names them.
    - The top bar is 56 px, next.css says 50. header.tsx is P7b's file, and P7b's scope does not mention the height.
    - Logs' filter stands under the bar, not in it ("then the open tab's buttons"). With the run's 226 px panel that leaves about one log line. panels/logs is P8c's, but P8c's Done-when does not name it.

    CHECKED, HOLDS
    - In the shop under `ista dev`, by hand at the four widths: 48 and 272 px; Clock opened from the timeline, "See in Database" and a source link from Calls, Cmd+B, and the drawer giving way at 390.
    - `vitest run playground src/playground` before my changes: 911 pass. Playground typecheck, biome on my files, depcruise, cohesion and citations are clean.

    UNCOVERED
    - "To answer" opened from Calls and from the contexts tree: read in the code, not pressed in a browser.
    - The other nightly files this phase rewrote were not rerun. The first test of examples/orm/page/page.nightly.test.ts should fail until P8c, as debts.md says; I did not run it.
    - Not a spec violation, but it fails verify: `npm run knip` reports the unused exported type `RunAction` (view/pace/controls/run-actions.ts), new here. It also reports design-next's two css files, which were there before.

    ROOT CAUSES
    - No stacking order is owned by one place: each part picks its own z-index (note 5, drawer 6, icon bar 7), and the note is positioned against the bottom panel across the whole page width, so a new full-height column landed on it.
    - A section's height is a fraction of the page (max-h 40cqh), not of the side panel holding it, and nothing shares out or scrolls the column. Any two long sections overflow it.
    - The places were tested in happy-dom, which has no layout, and the browser tests covered no plug-in at several places. The Done-when is about sizes, so neither defect could show.

REVIEW (mohi, r107), final, on the merge with P7b, at 23f8b7b489:

    p7a at 23f8b7b489: approve, no debt from me. I judged the merge resolution (510c54d689) and the two chores; the P7b commits it brings in I did not review, they are its own reviewer's. The seam is sound: the "changed" dot sits in the one FileTab, the old timeline/controls copies and stayedBehind are gone, Stop is only in the top bar. Quick tests of playground and src/playground: 933 pass. Browser tests of frame/places and page.nightly: 49 pass. Not run by me: the end-to-end, dev-page and website browser tests. Nit, take or leave: the dot in tabs.tsx has ml-2 on top of the tab button's own gap-1.5, so it stands about 14 px off the name where the drawing has 8.

  Before the merge, at 52e6cbe047:

    p7a at 52e6cbe047: approve, no debt from me. The line over each section is back, the unfolding is held by a browser test, and the duplicate-key warning is gone. playground/frame/places with its browser tests: 41 pass.

  Before it, at e3fac6322a:

    p7a at e3fac6322a: approve, no debt left from me. Sections now scroll at the ask; my browser probe reopens Files at the top (0 px, was 1322), and the debt line is rightly dropped. playground/frame with its browser tests: 195 pass, my throwaway probe included. Nit, take or leave: main-panels.test.tsx prints a duplicate-key warning, because the test draws the tab and its panel side by side under one key; the page does not.

  At 8f0fc0f1da (fixed in e3fac6322a):

    REVIEW: phase p7a, re-examined at 8f0fc0f1da
    VERDICT: approve with debt

    Good: the sections share one scroll, the note stays over the drawer, and the new browser tests hold the four widths. I ran `places.nightly.test.ts` (12 pass) and the quick tests of `playground/frame`, `kit` and `panels` (444 pass).

    QUALITY — filed as debt
    1. Local reasoning: `Section` (`side-place.tsx`) guesses "I was asked for" from "I am mounted unfolded". With two or more long sections, opening the side panel lands on the last one. Measured with a throwaway browser test on `placed.html?crowded`: Files shut and opened again stands 1322 px down of 2572. For the same reason, `open` on a section that is unfolded already does not bring it in sight (read from the code, not run).
       Direction: scroll at the ask (`show`, or the head pressed) and drop the effect on `isOpen`.
       It does not block: no panel of the page has two sections today, only a plug-in's could.
       -> I added a line at the end of debts.md, uncommitted in your worktree: commit it, or fix this now and drop the line.

    Note: I first ran `npm run test:nightly -- <files>`, which does not narrow: it ran the whole quick tier in this worktree for about 6 minutes before I stopped it. If something here was slow or timed out around then, that was me.

    A second witness, as before: judge it yourself.

  At 492d0db3ef:

    p7a at 492d0db3ef: approve, no debt left from me. A tab whose panel is gone is now drawn and closable, the panel lookup is written once, and the debt line is rightly dropped. Quick tests of playground/frame: 180 pass; no browser test run by me.

  At c612f62748 (fixed in 492d0db3ef):

    REVIEW: phase p7a, re-examined at c612f62748
    VERDICT: approve with debt

    Every finding is fixed:
    - One list of tabs, a union by kind, with one close rule. The `looked` counter is gone.
    - `RunButtons` throws outside a frame; `Alone` is gone.
    - One `TippedButton` and one `isText`.
    - An unknown panel name is said, and the fixture opens 'answer'.
    - The phone's bottom panel no longer keeps the dragged height, the empty heading is gone, two panels by one id are refused, and the docs match.
    I ran the quick tests of `playground/frame`, `view/pace`, `panels`, `src/playground/page` and `stand-ins`: 385 pass. I ran no browser test, so the phone height is read from the classes only.

    QUALITY — filed as debt
    1. A main panel's tab whose panel is listed no more stays in the list undrawn. While it is `front`, the code shows with no tab marked, and closing a file beside it can put it in front. Read from the code, not run. The same panel lookup is written twice, `atOf` (`panel-tabs.tsx`) and `drawn` (`main-panels.tsx`).
       -> I added a line at the end of debts.md. It is uncommitted in your worktree: commit it, or fix this now (it is small) and drop the line.

    As before, a second witness: judge it yourself.

  First, at aa881c93f3 (changes; fixed in c612f62748):

    REVIEW: phase p7a
    VERDICT: changes required

    Read this as a second witness: check each point yourself and decide. The place contract itself (`panelsPlaced`, `standingOf`, `panelNamed`, one `useStanding` for both kinds of panel) is clean. I read the phase's own commits (98b1cb79d9, aa881c93f3), not the p5a/p5b merge. I ran the quick tests of `playground/frame`, `view/pace`, `page/panels` and `stand-ins`: 214 pass. I ran no browser test and measured no size.

    QUALITY — must fix
    1. No double standards / plan drift — the main area has two tab models, where design-next.md § Where a panel stands says "a union by kind: a file, or a panel by its key and item". `frame/code/open-files.ts` (`shownIn`, `closedIn`) and `frame/places/main/main-tabs.ts` (`tabShown`, `tabClosed`) each write "open it once" and "a closed tab gives way to the one beside it", joined by a counter (`looked`) that the file store keeps only for panels.
       Already wrong because of it: with a file in front and a panel's tab beside it, closing the last file says "No file is open / Choose one among the files" while the panel's tab is still there. `closedIn` cannot see it.
       Direction: one list of tabs (file | panel at item), one tab in front, one close rule, and the file the editor shows held beside it. `lead` then changes the file and not what is in front; `look` changes both. `looked`, `MainTabs.shown` and the second close rule go. If you keep two stores on purpose, write why into design-next.md and still fix the close.
       cost if unfixed: P8c builds the database tabs on this, and every later tab rule is written twice.
    2. No double standards — `RunButtons` (`view/pace/controls/run-buttons.tsx`) has a second path, `Alone`, that makes its own actions with an empty map of places. No product code uses it, only its test kit. The two other frame contexts (`useDocked`, `useFrameOwn`) throw outside a frame, and `timeline.tsx` has a third answer for the same context (`actions === undefined ? null`).
       Direction: one `useRunActionsGiven()` that throws, given by the panels' test kit where a panel is tested alone. `Alone`, `none`, the `session` prop and the timeline's null branch go.
       cost if unfixed: P8a's Debugger tests would pass on buttons the product never draws.
    3. DRY — a button with a tooltip and its key is written twice: `view/pace/controls/control.tsx` and `frame/places/side/icon-bar.tsx` (same delay, portal, classes, key span, `aria-keyshortcuts`). One tooltip block for both; P8b's clock button would be the third copy.
    4. DRY (small) — `isText` is defined in both `stand-in.ts` and `panel-problem.ts`. Export one.

    QUALITY — filed as debt
    none: all of the above is this phase's own and cheap now.

    CORRECTNESS
    1. An `open` that names no panel does nothing and says nothing (`places-open.ts`, `show`). An `under` that names none is said. The fixture shows the cost: `src/playground/testing/fixture/host/held-panel.ts:33` opens 'answers', but the id is 'answer', so that button leads nowhere. The typo is older than this phase, but "every `session.open` caller lands on its panel's new place" is in its Done when. Fix the id, and say an unknown name in the page's messages as strays are.
    2. On a phone's width the bottom panel keeps the height dragged on a wide page (inline style, up to 60% of the page), and its edge is hidden there, so it cannot be put right. The old tracks had `small:h-[132px]!` for this; it was dropped with `Sized` in `tracks.tsx`.
    3. `PanelHead` draws an empty `<h2>` where the place names the panel and there is still something to say (`moved`, `ended`, buttons): a nameless heading to a screen reader. Leave the heading out.
    4. Question: two panels of one plug-in with the same id pass `standInOf`, though its comment says a bare id names one panel. They share a key, so one can never be opened. Refuse it there?

    ARCHITECTURE DOC
    `playground-plugins.md` is accurate. Needs these updates:
    - Six banners cite its section "Places"; it is called "Where a panel stands" (`panel-named.ts`, `panels-listed.ts`, `places-open.ts`, `sizes.ts`, `in-bar.tsx`, `place-given.ts`; `panels-placed.ts` too, across a line break).
    - `playground/README.md` says the browser keeps which sections are folded. It does not: `sections:folded` is page state. It also still gives `layout/` as where parts are sized; that is `places/sized/`.
    - `debts.md`: the 760/1100 px clause is paid (both are only in `places-open.ts` now), so delete it. R2 speaks of three edges and of Files at 140/220; there are two edges, at 180/272.

    ROOT CAUSES
    - The file tabs were taken as fixed and the panels' tabs fitted round them, so the join became a counter. The plan asked for the shape to change.
    - What happens when a context or a name is missing is decided at each place (throw, fall back, draw nothing, stay silent). One rule covers it: a missing frame throws, an unknown name is said.

RISK:
- Ran on the merge (23f8b7b489): quick tests of `playground` and `src/playground` (933), both typechecks, lint, cohesion, citations; once each by file, all passing: `playground/page` 2, `web/framed` 3, `web/end-to-end` 18, `web/files` 10, `frame/places/places` 13, `website/src/playground/page` 6, `local/dev-page.slow` 22. Not run: `examples/orm/page/page.nightly.test.ts`, any slow or full suite.
- Left: the changed dot stands about 14 px off a tab's name where the drawing has 8 (the reviewer's nit, `tabs.tsx` `ml-2` over the button's gap).
- "To answer" opened from Calls and the contexts tree: read in the code, not pressed in a browser (QA's UNCOVERED).
- `open` on a section brought in sight: held in happy-dom (the scroll asked for), in a browser only for a head pressed.
