---
status: done
---
PHASE p8c — done

SHIPPED:
- The shop's database is listed under Files (`databases`, `{ at: 'side', under: 'files' }`), opens as a tab of the main area on Schema (`database`, `{ at: 'main', icon: 'database' }`), a table's rows by its tab or by its box in the schema; in the web page and under `ista dev`.
- Its statements are lines of Logs in the run's order, a refused one red, none listed in Calls: `CallWords.listed: 'calls' | 'logs' | 'nowhere'` (replaces `quiet`), `CallWords.failed`, one rule `listedOf`; a run-wide `order` on `call` and `log` events.
- Logs' filter, select and Clear stand in the bottom bar (`InBar`).
- Contract additions, ruled by the lead (#239843), in design-next.md § Where a panel stands and docs/arch/playground-plugins.md:
  - `session.isInFront(panel, item)`: the open database's row is marked, and the explorer marks a file only while a file's tab is in front.
  - an optional `icon` on `{ at: 'main' }`, drawn on the tab.
  - `session.opening`: the opening a panel was last shown by, another at each `open`; the database goes back to Schema at each press of its row. Calls and To answer read it in place of `now.opened`.
  - `itemName` (package): the one rule of an item's identity.
- Kit: `Picked`, `Icon`, `PanelIcon` exported; the text field moved to `kit/blocks/fields/`, `TextInput stands: 'form' | 'beside' | 'bar'`; `useChosenUntil` holds a choice while nothing leads and forgets one another lead ended.
- `tabs.tsx`: the changed dot 8 px off the name. The debts.md line "P7a, for P8c to pay" paid and deleted.

DEVIATED:
- The noun stays "statement", shown in the kind column, its plural offered by the select; no database name in the row (ruled #239096, design-next.md amended).
- A statement's parameters and duration, the level filter and "who ran it" are no longer shown: as drawn (ruled #239843, recorded by the lead for the human).
- Logs' site column is 160 px, wider than drawn, so a site of the shop is not cut.
- By the lead's word (#240160) `canPace` moved to its one reader, `frame/timeline/pace-words.ts`: the task branch failed cohesion once P8a and P8b met.
- `useChosenUntil` changed for Calls too: opened with no call named, a call chosen by hand holds while it still waits.

PLAN IMPACT:
- A plug-in's stand-in says `listed`, not `quiet`; a panel reads `session.opening`, not `now.opened`.
- The source edits of `session.opening` sit inside the merge commit 7afdf6cd19, with the conflict resolutions (a slip; the reviewer read them there).

DEFERRED: none

DEBT FILED (debts.md, all open):
- P8c, found, older than it: a statement that read no row is worded "nothing written" (`gaveWords`).
- P8c's review: `CallWords.failed` is read by Logs alone; a call listed in Calls whose stand-in says it failed reads as answered. Not drawn: the lead's to rule.
- P8c's review: a side panel's row is styled by hand in `databases-panel.tsx`, beside the explorer's own.
- P8c's QA, older than it: an insert or update with `returning` is worded "1 row read".
- P8c's QA, for P8a: after a run whose calls are all in Logs or nowhere, Calls says "This context has not called the outside."
- P8c's QA, older than it: opening a library's file from a row of the Debugger turns the build into "behind your code" and the line is not marked; two tests of `examples/orm/page/page.nightly.test.ts` fail on it, at `e10ab3dd91` too. Cause unknown.

QA (bulo, r116, at 473cb8f259):
> P8c QA at 473cb8f259: VERDICT pass, approve recorded. No open violation. In a browser, web page and ista dev: a table left by reopening the database stays gone after the next run. Web page: a table chosen and not reopened still holds into the next run. ista dev: the open database is marked, no file is, and its tab has the icon. Quick tests of playground, src/playground and the ORM host: 1016 pass. Not re-run at this commit: page.nightly.test.ts, whose two older tests fail as on the base (in debts.md). Nothing uncommitted from me.

REVIEW (vine, r115, at 473cb8f259):
> p8c: approve with debt. 473cb8f259 is right, and it fixes a hole in the rule I suggested: with the lead gone, a choice already let go came back. The effect only forgets what reading already treats as none, so no frame shows it, and the new test line covers it. Quick tests of panels, kit, places and the ORM panels pass. For the lead: the new debt line (a library file opened from the Debugger turns the build into "behind your code", and two tests of page.nightly.test.ts fail, by your QA at the base commit too) is older than P8c, so it does not block this phase, but the cause is unknown and a person meets it in the shop, so it should be looked into before the task closes.

RISK:
- Browser tests run once by file: `page.nightly.test.ts` cases "shows the shop on a database…" and "refused…" pass (before the last two `useChosenUntil` commits); `dev-playground.slow.nightly.test.ts` passes at 473cb8f259. The other two cases of `page.nightly.test.ts` fail as on the base (debt above). `database.nightly.test.ts` (Postgres) had one expectation reworded and was never run.
- `useChosenUntil` forgets an ended choice in an effect: a panel not drawn during the opening that ended it would bring the choice back once no lead stands.
- The full floor (build, typechecks, lint, depcruise, cohesion, citations, knip, 1016 quick tests of playground, src/playground and the ORM host) last ran whole before the last two commits; after them the touched folders only.

---

REOPENED (the human's ruling over the drawing, and the fifth exploratory test's R4) — done

SHIPPED:
- Logs lists every context's lines at the same time, whatever is selected. A column after the kind names what ran each line (`ranWords`; empty of a stand-in's own words), and the filter's text finds a line by it. With a context selected, the lines outside it are dimmed (`opacity-50`), none hidden. Logs says nothing of "this context" and counts no lines elsewhere.
- After Clear, Logs' tab counts what is left (R4). Clear's bound moved from the panel's own page state to the session of the frame's own panels (`FrameGiven.logsCleared`, `clearLogs`, made once by `useFrameGiven`, `playground/frame/places/panel/frame-given.ts`): a `report` reads its session alone.
- `playground/local/dev-page.slow.nightly.test.ts` waits for "Nothing has run yet." where it waited for the old "Nothing logged".
- design-next.md § A call shown as a line of Logs amended.

DEVIATED: none. Chosen where the ruling left it open: how the selected context's lines are told apart (the others dimmed), and where the column stands (after the kind, 120 px; under the words on a phone).

PLAN IMPACT: a test building a `BaseSession` by hand gives `logsCleared` and `clearLogs` too (`nothingGiven`, `playground/panels/testing/given.test-kit.ts`).

DEBT FILED: none

QA: none started, by the lead's word (#240473).
REVIEW: none started, by the lead's word (#240473).

CHECKS: typecheck of the root and `playground`, `biome ci playground`, depcruise, cohesion, citations, knip; 954 quick tests of `playground` (with `src/playground`'s) pass. `dev-page.slow.nightly.test.ts` run once: 22 pass.

RISK:
- Browser tests that read Logs' rows by their whole text (`examples/orm/page/page.nightly.test.ts`, the shop's `dev-playground.slow.nightly.test.ts`, the site's) were not run: a row now holds its context's name too.
- The reopened worktree's own install lacked the packages the task added (`monaco-editor`, `playwright`, `pathe`): `npm run own-install` copies the main checkout's. I ran `npm install` after it.
