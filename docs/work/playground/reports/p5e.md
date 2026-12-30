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
