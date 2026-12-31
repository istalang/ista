---
status: done
---
PHASE p5e — done

SHIPPED:
- Calls (W12): a stand-in words its calls (`CallWords.quiet/noun/panel`): plumbing left out of the
  list and count, a group counted in the stand-in's noun, "See in <panel>" opening it at the call,
  `Stand-in: <id>`, a host named without a bundle scheme. The shop's Calls shows its statements.
- Clock (W11): the time in a card with "Started …", amount/unit labelled, a timer's "set …" and
  its link from where it was made (`session/record/timers-set.ts`), not where it is awaited.
- Database (W13): Tables list the program's declared tables (the library's hidden, as in Schema),
  a column headed by its kind in words (`integer, key, to orders`), `Time` cells stamped, an
  unmade or empty table as its columns; Statements with when, what it gave, `?1 = …` parameters,
  the refusal in red, opened at the call another panel leads from; Schema lines routed in the
  lanes, never behind a box, a sentence per reference; "From <package>. <summary>" caption.
- Local frame (W15, Half): open panels filled in the list, one tab marked under 1100 px, a long
  group name wraps. An edit in `ista dev` says "Build N, compiling build M" until it is made.
- R4/R6/R8, R5 (my part): a list row's number by its first line and its action beside its links;
  an error names `file:line`; "Why it failed" lists the trace's frames, each of the person's code
  a link; Source opens at `main`'s file and lists many files as a select.

DEVIATED (all additive, written in contracts.md §7.2):
- Approved by komu (#225651): `CallWords.quiet/noun/panel`; build `making`; timer `set`.
- Not asked beforehand: `clock.started`; `Standing.error.trace` is `readonly TraceLine[]` (was
  text), read once in the session by `runtime/run/compiled/traces/trace-lines.ts`, the reader
  beside the runtime's writer with a round-trip property (review finding 3).
- A build is given as one to make: `ProgramBuilds.pending()` / `ProjectBuilds.pending()` /
  `PageProgram.pending()` return `BuildToMake | undefined` (were `build`/`built` returning the
  build); a shell makes it inside `Session.building(make)`. `BuildMade.told` is the one identity:
  a build alike the one in use is counted and not offered (review findings 1, 2).
- Placeholders are written as the dialect's (`?1` SQLite, `$1` Postgres); the canvas shows `$1`.
- Kit additions: `Item.problem`, `stamp`, `useChosenUntil`, `hostName`/`hostWords`, `lineWords`;
  `functionName` reads a generic's frame without its type arguments.
- tsm.json: `trace-lines.ts` kept beside its writer; `times.ts` allowed 11 exports.

PLAN IMPACT:
- P5b: Source following the replay is yours (plan § P5e amended). A failure's frames are in
  `standing.error.trace`; `RunEnd` panicked still carries text, which no page reads.
- The branch holds the task branch with P5a, P5d, P5f and P5c merged. Seams settled there: P5c's `functionName` replaces mine (my `moduleOfKey` is gone, Source reads `main`'s module from the interface); a statement's parameters go through `writtenValue(…, untyped)`; the shop's nightly test reads the receipt's total as the `decimal` the record now tells (it fails on the task branch until this merges).
- Shell authors call `pending()` then `session.building(make)`; `Session.made` is unchanged.

DEFERRED: W14 → P5d; R5's replay clause → P5b (both ruled by komu, in plan.md).

DEBT FILED (debts.md):
- A timer has no identity but (of, at): two due at one instant share a making line.
- No kit `Select` block: header, example picker and Source each style a `<select>`.
- "Due now" beside "Move to it" for a timer seconds ahead (QA).
- A `quiet` call is still a step of a paused run, shown by the strip and Debugger, absent from Calls (QA).
- `functionName(start.key)` in start.tsx duplicates `start.name` (review).

QA (vure, r57), first verdict: "P5e QA verdict: fail (changes) — 2 defects, 2 items the plan names twice, 1 artboard mismatch. … Held in Chromium against the artboards, on the shop under `ista dev playground` (dist rebuilt at HEAD): PanelClock, PanelCalls, DbRows, DbEmpty, DbStatements, DbSchema, Half all match but for the points below. W11, W12, W13, W15, R4, R6 hold. … 1. R8 — a frame of a generic function is named by a piece of its type arguments. 2. R5 (Source does not follow the replay). 3. W14 — plan lists it under P5e and under P5d. 4. Db artboards, column heads."
QA, recheck: "P5e recheck: pass, approved. (1) functionName reads a generic frame as _begun: test green. (2) R5 replay ruled to P5b, (3) W14 to P5d, in plan.md. (4) Db heads read "integer, key, to orders" / "text, optional", DbEmpty lists columns, "No tables declared": seen in Chromium on a rebuilt dist. After the merges: 246 tests of the touched folders pass, times are in the own zone (stamp too), Source opens at playground.ista. Not rechecked in a browser: the crash trace (unit test only), the web shell."

REVIEW (nona, r53), first verdict: "VERDICT: changes required" — six must-fix (build under way paired by hand in two shells; build identity in two homes; a trace printed in the runtime and read by a regex in the page; "opened at X" solved twice; a host's name in two spellings; a key parsed in two files), one debt, four correctness notes.
REVIEW, after the merge: "VERDICT: changes required, one item, small … `moduleOfKey(build.main)` … parses out of the key what the interface says outright."
REVIEW, final: "REVIEW: phase P5e, re-examined 342b4af61a. VERDICT: approve. Source reads main`s module from the interface, moduleOfKey and its tests are gone, the reuse doc states the rule, the start.tsx note is in debts.md. Nothing further. Not run by me: verify, tests, browser."

After the merges of P5f and P5c, both examiners rechecked: REVIEW "VERDICT: approve. `cellWords` is gone; a statement`s parameters go through `writtenValue(parameter, untyped)`, both already of the package, so the kit grew nothing. Nothing further." QA "P5e recheck after the P5c merge: pass, approved. Session, dev, kit, panels, frame, Db panel and trace tests pass (429), typecheck clean. … No browser pass this time."

RISK:
- Not seen in a browser by me or QA: the Clock with timers waiting (unit tests and QA's
  timers-set test only), the web shell's `making` and group names, light theme, Postgres `$1`.
- `ista dev` yields once (`setImmediate`) before a build so the notice reaches the page; a slower
  transport could still deliver it late.
- Full verify not run (lead's); lint, cohesion, citations, tsc ×3, quick tests of touched folders
  and the nightly page tests (dev-page, dev-playground, database, web-shell) passed on my branch.

---

PHASE p5e, reopened (plan.md "Panels at the place looked at", P5e's half) — done
SHIPPED:      Logs, Calls, To answer, Clock, the Debugger's tree of contexts and the Database panel show the run as it stood at the place looked at, each tab counting the same; at the present, all of it. To answer keeps under what waits the calls the person answered, up to the place. Tabs in the order Start, Debugger, Logs, Calls, To answer, Clock, then plug-ins'. Final QA: B5, W4, W6, R4, R6, R11 and R5's first half (the filter under the levels) fixed.
DEVIATED:     - `BaseSession.viewed` is gone: `there` (the view at the place, `viewedThere` beside `runThere`, exported) and `now` (the present). Files p5b has open got one-line renames (`const { now: viewed } = session`).
              - `PageSession.looksBack` added (contract §7.4, playground-plugins.md).
              - P5a's files: the session keeps `toAnswer` on a call `unanswered` as its run ended (`session/run/calls.ts`, `run-there.ts`, contract amended), which is B5's cause; P5a's walked-run fixture extracted to `run-walked.test-kit.ts`.
              - Database panel, by komu's ruling (#230444): rows as published then, no other page asked while looking back; "No longer kept" where the state of then is not held. In design.md §4.2.
              - W6 touched `frame/code-pane.tsx` ("Checking…") and `debugger.tsx` (the empty words).
PLAN IMPACT:  p5b: read `session.now` where it read `session.viewed`; the tree of contexts is of the place (`there`), status.ts and the timeline are unchanged in behaviour. W8 is p5b's (ruled).
DEFERRED:     none
DEBT FILED:   - R5's second half: a `Decimal` among a log's fields reads quoted; the fields reach the page untyped (debts.md).
              - `Row` told how to fit by three booleans; the bare `<div>` around `Segmented` in Clock and the answer form (reviewer, 5f1ede078a).
QA:           "P5e recheck (reopened: every panel of the place looked at): pass, approved. Quick tests of src/playground, playground, the Db panel and dev pass (630), typecheck clean. In Chromium on the shop, rebuilt: tabs in the order Start, Debugger, Logs, Calls, To answer, Clock, Source, Database; at a place mid-run Logs 1 of 3, Calls and Database 12 of 28, the call open there reads "Answered, held", Clock reads "Due next" with no move forms and "Looking back: this is how it stood then", Database lists the statements up to the place. Not seen in a browser: To answer keeping answered calls and the Db paging note (the shop has neither; scripted tests hold them), the web shell. One note, not blocking: a panel head still badges "Ended" while its content is of a place where the run was live."
REVIEW:       Round 1 (ca00fbc6d0): "VERDICT: changes required" — two same-typed views picked by prose; answering a call decided three ways (Calls offering "Open in To answer" for a call answered since); a second cache beside `runThere`'s; `pages` misnamed.
              Round 2: "REVIEW: phase P5e reopened, re-examined b516558eb8. VERDICT: approve. The four findings are paid at the root: a panel`s session has `there` and `now` and no third name, so every read says its time and the Debugger`s tree is of the place; `waitsNow` is the one rule for answering a call, read by To answer, its tab and Calls; `viewedThere` sits beside `runThere` on `memo`; `canAskPage` says what it answers. One note, not blocking, yours to judge: a few hooks take `{ now: viewed }` and go on under the old name (`use-source.ts`, `history/code-looked.ts`), which keeps the neutral word the rename set out to remove; worth the rename when those files are next touched. Not run by me: verify, tests, browser."
RISK:         - Not merged with p5a's second merge (`moment.stood`, `startedBy`): `herd phase update p5e` may conflict in `run-there.ts` and the fixtures.
              - `dev-page.slow.nightly` "answers a held call" failed twice on ca00fbc6d0 (main's variables: "Earlier steps are no longer kept"), passed on b516558eb8 in the full file: flaky or order-dependent, not traced.
              - `web-shell.nightly` "opens the example picked last" and `library-lines.test.ts` each failed once in a full run and passed alone.
              - `npm run cohesion` fails on the branch: `playground/panels/debugger` holds 11 entries (none added here).
              - QA's note: a panel's head badges the run's end while its content is of a place where it ran.
              - Seen in a browser by me: the panels following the place in both shells; W4, the Logs layout and B5 in the web shell. W6, R4, R6, R11 and the Database panel looking back are held by tests only (QA saw the Database panel on the shop).

---

PHASE p5e, reopened, second round (komu #230985) — done
SHIPPED:      Merged with the task's branch (p5a's `moment.stood` and `startedBy`, p5c): 715ff4dccb, three conflicts (`entry.ts`, `page-events.ts`, `debts.md`). A panel's head says the run's end at the present alone (`endedThere`, beside `isOverThere` in `view/base-session.ts`, read by every panel and the dock). `Row` takes one `fit`; the two bare `<div>`s are gone. The hooks read `now` by its name (`use-source.ts`, `code-looked.ts`, `stack-asked.ts`).
              Flaky tests, traced:
              - `dev-page.slow.nightly` "answers a held call": the page. While a place's stack was asked the Debugger already said "Earlier steps are no longer kept" (an awaited answer and a refused one were both no stack), and the test read the variables in that moment. `useStack` now says whether it was answered; `steps-gone.test.tsx`, which passed on that moment alone, forces the refusal.
              - `web-shell.nightly` "opens the example picked last": the test read the editor as the picker named the example, before its code was shown. It waits for the code.
DEVIATED:     `debugger.tsx` and `stack-asked.ts` (p5b's area) changed for the first flaky test: `useStack` returns `{ stack, isAnswered }`.
PLAN IMPACT:  p5b: `useStack`'s shape, and `Row`'s `fit` in place of `wraps`, `valueWraps`, `titleCuts`.
DEFERRED:     A `Decimal` quoted among a log's fields, not done, as asked. What telling them typed would take: `log.info` encodes its fields in Ista (`json.encode(fields)`, `src/stdlib/log/log.ista`) before the extern `write(level, message, fields: json.Json)`, and a `Decimal` is text in JSON, so by the native it is already a string. Typed fields need `write` to take the value with its type (a generic extern, or the encoder keeping the type beside the JSON), the `NativeLogs` seam to carry it, the session to tell it as a recorded value, and the `log` event's `fields` to change shape: std, runtime, session, protocol and page. `total="84.8"` is also exactly what a host reads; leaving it is defensible.
DEBT FILED:   none new; the `Row` debt and the two flaky tests are ticked in debts.md.
QA:           "P5e recheck after c098ac8539 and the merges of P5a and P5c: pass, approved. The panel head now says the end at the present alone, held by at-the-place.test. Quick tests of src/playground, playground, the Db panel, dev, keys and traces pass (652), typecheck clean; my three tests are among them (the function-name one now in src/definition/keys). No browser pass this time."
REVIEW:       "REVIEW: phase P5e reopened, re-examined c098ac8539 and the merge 715ff4dccb (the merged phases` own commits were their reviews`, not re-reviewed). VERDICT: approve. `endedThere` beside `isOverThere` in view/base-session.ts is the one rule for a panel`s head, read by every panel and the dock; `Row` takes one `fit`, and the two bare `<div>`s are gone, so the debt I filed is paid; `useStack` tells asked from answered, so steps are said gone only on an answer; the leftover `{ now: viewed }` aliases are renamed. The merge resolves consistently (`viewedThere` kept beside P5a`s `Position` and `moment.stood`, the call`s `toAnswer` rule kept). Nothing further. Not run by me: verify, tests, browser."
RISK:         - p5b's merge is still to come into this branch: its edits to `debugger.tsx`, `stack-asked.ts`, `timeline.tsx` meet the `now` rename, `useStack` and `Row`'s `fit`.
              - Before the last move of `isOverThere` and `endedThere` (run.ts to base-session.ts) the whole floor and both shells' browser tests passed (713 quick, 45 web, 12 local); after it, cohesion, citations, the playground typecheck and the panel and dock tests only.
              - `library-lines.test.ts` failing once on a busy machine is not traced: it is p5b's debt already (debts.md).

---

PHASE p5e, reopened, third round (komu #231158: the merge with p5b) — done
SHIPPED:      Merged with the task's branch and p5b (128bc44497), thirteen conflicts. p5b's side taken for its files (timeline, debugger, stack, history), its reads of the present renamed `session.now`. One fix of the blink kept, p5b's (`useStack` undefined while asked, `view/history/stack-asked.ts`); p5e's `isAnswered` is gone. The tree of contexts reads the session's `there`, p5b's own view of the place inside `contexts.tsx` gone. No `{ now: viewed }` left under playground/ (bfcdf03b7a).
DEVIATED:     - p5b's browser test "steps by the keys in the past and at the end…" changed: it answered the mail while looking at a place before the mail was asked. To answer is of the place, so the call is not listed there; the test now goes to the end, selects `main` again (the end selects the last context, which does not cover the call), answers, and steps from the present by the key.
              - The first-build words of the Debugger (W6), dropped by p5b's `debugger.tsx`, restored.
              - A lint error of the task's branch fixed: `src/playground/testing/fixture.test-kit.ts`, a sort with no compare.
PLAN IMPACT:  For the lead and the human to watch: looking at a place before a call was asked, To answer lists nothing and its tab counts none, while the timeline's words still say "Waiting for you"; the person returns to the present to answer. It is the plan's rule (counts of the place), seen here for the first time against stepping.
DEFERRED:     none
DEBT FILED:   none
QA:           "P5e recheck after the P5b merge and bfcdf03b7a: pass, approved. Quick tests of src/playground, playground, the Db panel, dev, keys and traces pass (700), typecheck clean, my three tests among them. In Chromium on the shop, rebuilt at HEAD: tab order, Calls (28 statements, See in Database), Database (heads in words, times to the minute), Clock (Started, Was due) and Source opening at playground.ista all hold. Not rechecked: Source following a place (P5b), the web shell."
REVIEW:       128bc44497: "VERDICT: approve. The seam I looked for is closed one way: both phases had fixed "a stack still being asked said gone", and the merge keeps P5b`s shape alone (`useStack` undefined while asked, no frame where none is held, in view/history/stack-asked.ts), p5e`s `isAnswered` gone, no second mechanism left. P5b`s timeline reads `session.now`, as the frame should. One note, not blocking: the merge brought `{ now: viewed }` back in 13 places…"
              bfcdf03b7a: "REVIEW: phase P5e reopened, re-examined bfcdf03b7a. VERDICT: approve. A rename alone: no `{ now: viewed }` is left under playground/, the frame and the Debugger read the present as `now`, and the local that shadowed it is `standsNow`. Nothing further. Not run by me: verify, tests, browser."
RISK:         On 128bc44497: lint, cohesion, citations, the three typechecks, 761 quick tests, 47 web and 14 local browser tests passed. After the rename bfcdf03b7a: lint, the playground typecheck, 675 quick tests of playground/, 46 web and 13 local (dev-page alone). Full verify not run (the lead's).

PHASE p5e, the refactor (plan.md § P5e "Panels against their artboards", komu #233618) — done

SHIPPED:      324d43982f..6df4dc051e.
              - One scoped list (D11): `scoped(selecting, items, by)`, `reportOf` and `scopeOf` in the package (`src/playground/page/panels/scope.ts`), the kit's `ScopedList` drawing it; Calls, To answer, Clock and Logs on it, each tab's report by `reportOf`; the fixture's two panels count by it (`sameRan` against the selection is gone).
              - One call item (D12): the kit's `CallItem` (number, links, the mark where opened), under `CallRow` and To answer's waiting call; exported for P3.
              - `resultOf`, `refusalOf` beside `Answered`; `thrownMessage` exported; used in Start, the answer form, Clock and the kit's `Form`.
              - Nits: `draftOf` is the tests' (`draft.test-kit.ts`), out of the kit; a `defaulted` draft is a `FieldDraft`, no `Draft`, so nothing reads one as a missing value; `second` and `capital` once.
              - A person sees: Clock's words, badge and "Move to it" read the timer's `due` once ("In 2 seconds" where it is ahead); the record tells a `Time` as `{kind: 'time', at}` by its identity (the session, as a `Decimal`), written as `2026-12-29 10:00`; a struct no declaration names reads `struct{…}`; Start names by `start.name`. Each has a test that went red first.
DEVIATED:     none of the plan. Outside the files I own, each the least that the change needed:
              - `src/playground/protocol/record/record-protocol.ts`, `src/playground/session/record/shown-values.ts` (+ its test): the `time` kind, at the reviewer's must-fix (a guess by name in the page read a program's own `struct Time` as a date).
              - `src/playground/page/panel-session.ts` moved to `page/panels/` beside `scope.ts`, and `kit/blocks/list.tsx` to `kit/blocks/lists/`: cohesion's 10 entries a folder left no room for one more file; imports alone changed.
              - `playground/panels/debugger/status.ts`, `use-now.ts`: one import line each (`capital`, `second`).
              - `playground/view/calls.ts`, `frame/timeline/timeline-model.ts`, `frame/code/line-marks.ts`, `examples/orm/.../statements.ts`: the import of `scoped`/`scopeOf` and its new argument order.
              - `src/cli/commands/dev/dev.test-kit.ts`, `panels.test.ts`: the fixture's copy carries `scope.ts`.
              - `src/playground/page/view.test.ts`: the fixture's counts now follow the one rule (a selection covers what it started).
              - `tsm.json`: `scope.ts` the contract in place of `panel-session.ts`; export limits of `times.ts`, `written.ts`, `draft.ts`, `page-commands.ts`, each with its reason.
PLAN IMPACT:  P5f: `panel-session.ts` is at `src/playground/page/panels/`, `scope.ts` beside it; `RecordedValue` has a `time` kind. P3: `CallItem`, `ScopedList`, `scoped(session, items, by)`, `reportOf` are the kit's; `StatementRow` and the Statements list are still written by hand. P5b: `resultOf`, `refusalOf`, `thrownMessage` are exported; `String(error)` is left in `playground/view` and `playground/frame` (debts.md § P5b, filed by the reviewer).
DEFERRED:     "a `Time` reads as a date everywhere" is not met for a `Time` that crossed as JSON (a call's arguments and answer, a start's result): its schema is `{type: "string"}`, nothing marks it. Needs a `format` in the compiler's schema; the line is in debts.md § P5e, for the lead to place.
DEBT FILED:   debts.md § P5e: the `Time` as JSON (above). Paid and deleted: the five lines of § P5e, and under § P5b the two `second`s and the `defaulted` draft.
QA:           vure, #234516: "P5e recheck at 6df4dc051e (the refactor and its fixes): pass, approved. - Quick tests of src/playground, playground, the Db panel, dev, keys and the compiled run pass (868); typecheck clean. My three tests are still there; timers-set.test now reads the wait's `set`, and asserts the same. - Chromium, the shop, dist rebuilt at HEAD: at the timer's place Clock reads "In 2 seconds, set …" with purchase.ista:26 and no "Move to it" while looking back; Calls 28 statements; See in Database lands on its statement; tables with heads in words and times to the minute, "No rows in customers" once migrated; a selection counts "2 more lines in other contexts"; one tab underlined at 800 px. No console error. - `due` cannot lag the clock: each clock move is followed by the `timer` event in the same turn (pacing/index.ts). Not seen in a browser, held by tests only: "Due now" and "Move to it" on a live timer (a breakpoint stops the shop before its timer is made, and a step fires it), the web shell."
REVIEW:       nona, #234067 (changes, one item): "a `Time` is recognised in the page by a guess, where a `Decimal` is recognised in the session by its identity … Direction: a `time` kind of `RecordedValue`, told by the session's `struct` reader as `decimalOf` does for an object". Two notes, both applied: `scoped` gives all its items with nothing selected; `TimerRow` reads `timer.due` alone. Root cause, verbatim: "The fix was made where the wrong words showed (the page's writer), with the identity it needed one layer below, already used for the same purpose. Same pattern as this phase's first review."
              nona, #234228: "re-examined 86f7c11eeb. VERDICT: approve. The session tells a `Time` by its identity as it does a `Decimal`, over a real run both ways (the std`s, and a program`s own struct of that name); the guess and its debt are gone; `scoped` does what its banner says and Logs lost its workaround; Clock reads `due` once. One nit, not blocking, yours to judge: `timeOf` lets through up to 2^53, but a JavaScript `Date` ends at 8.64e15 ms … Still for the lead to place: a `Time` that crossed as JSON …" (the nit fixed in 6df4dc051e).
              nona, #234261: "re-examined a2afe45f1b and 6df4dc051e. VERDICT: approve. `timeOf` is bounded by the last date JavaScript holds, and docs/arch/playground.md says how the record tells a `Time`. Nothing further. Not run by me: verify, tests, browser."
RISK:         the nightly browser tests of both shells were not run by me this round (QA drove the local page in Chromium; the web shell is held by quick tests alone). The fixture's tab counts changed with the one rule: a selection now covers what it started. The merge with P4a and P5f: `entry.ts` export lines, and the moved `panel-session.ts`.
