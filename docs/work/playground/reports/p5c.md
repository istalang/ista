---
status: done
---
PHASE p5c — done

SHIPPED:
- One written tree (`playground/kit/words/written.ts`) with two readers held to each other on a real program (`two-readers.test.ts`): a value from the record and from its JSON reads the same. A struct by its own name with fields in the order declared, a `Decimal` bare, `none`, a literal of a union as its literal, a struct opened field by field (`ValueRows`).
- Names: a context as `requestLeave, sara` with its own name beside, starts numbered per function, `block in main`, `library std` / `library orm 0.1.0`, awaited named bare, a future by how it stands (`no answer yet`, `answered`, `timer, due …`, `context X, returned`).
- The call stack as the person's code: a replay stands on statements only (`isStop`, `useStops`), one press a line, the caller's frames kept under library frames.
- Answer forms: an optional typed as text is one field (`String, optional`), a struct that is all a form asks stands as the form's own fields.
- Canvas words: `awaiting`, `awaiting, ended`, `at its last save`, `N awaiting`.

DEVIATED:
- Interface schema gained `propertyOrder` (approved, #226311) and `format: "decimal"` on a `Decimal` (review round, same seam); `docs/arch/boundary.md` says both.
- QA violation 3 (what a context returned, untyped JSON) was ruled P5f scope (#227189); with P5a and P5f merged into the phase branch it reads `Granted{…}` and its test passes, no `it.fails` left.
- An optional text field cannot hold the empty text (empty is none): the price of one field, stated in the banner of `value-fields.tsx`.
- A library is named by the last part of the path the code reaches it by (`/lib/orm`), not its manifest's name, an address. The rule was written nowhere; it is in the README now. The human may want to confirm it.

PLAN IMPACT:
- P5b: a replay's stops are `isStop` / `useStops` (`playground/frame/timeline/replay-steps.ts`, contracts.md §7.3); the timeline's Back/Forward use them.
- The phase branch holds the task branch with P5a, P5d and P5f merged (f59eea2758, cca4d54476). Resolutions: P5a's `Calls.madeByJob` (the last call not withdrawn) replaces my `lastOfJob`/`held`; `standingWords` reads through P5a's `standingState` (`awaiting`, `awaiting, ended`, `at its last save` kept); `two-readers.test.ts` compares a start's JSON input with the record's call input, a start's result being no JSON any more.
- Record protocol: `RecordedValue` gained `decimal` and `none`; `struct`/`variant`/`shared`/`object` types are own names (`Leave`), never keys; a union of types or literals arrives as its member. The page parses no type key (`typeName` is gone from `function-name.ts`).
- `RecordNames.types[]` carries `own`, `union`, a variant's `literal`, `declared` positions; `recordNamesOf(definition, program)`.
- New shared units: `compiler/program/declared-fields.ts` (`declaredFieldNames`, `inDeclaredOrder`, `variantName`), `definition/keys/type-names.ts` (`ownName`, `declaredName`), `things` in `foundation/text/counted.ts` (exported by the playground entry and the kit).
- Session/runtime touched outside my ownership: `runtime/run/compiled/recording/{events,shown,recorder}.ts` (an extern's payload; a delegated job's future told by its job), `session/record/shown-values.ts`, `build/workspace-build.ts`, `protocol/record/record-protocol.ts`, `foundation/language/values/decimal.ts` (`decimalText`).
- Page files other phases own or will meet: `view/ran.ts`, `frame/header.tsx`, `frame/timeline/{timeline.tsx,replay-steps.ts}`, `panels/debugger/{status.ts,contexts.tsx,frames.tsx,debugger.tsx}`, `panels/start/start.tsx` (selects the new start), `panels/{calls,logs}` and the ORM panel (`Elsewhere` takes `things(count, 'call')`), `kit/scripted.test-kit.ts`, `frame/{frame-driven,both-shells}.test-kit.ts`, `tsm.json`.

DEFERRED:
- A runtime reads `Runtime` where the canvas has `Store, open`; a future the run made no cause for reads `a future`; a `match` arm's bindings and a last statement's writes at a stop: P6 (debts.md).

DEBT FILED:
- P5c, the record (P6): match-arm bindings / last statement's writes not shown at a stop.
- P5c, the record (P6): `a future` where no cause is known; `Runtime` vs `Store, open`.
- P5c, reviewer: `useStops` asks `steps` on every growth of a live record.
- P5c QA: `Time{value: …}` and nameless structs in Variables; `main`'s stream ending in `_serve` when the program opens its `Runtime` itself.
- Paid in the phase: `decimalText` held to the oracle, `Elsewhere` plural, `functionName` on a folder's dots, a `Decimal` from JSON, the empty optional text settled.

QA (pima, r58), first verdict:
> P5c QA — VERDICT: fail (3 violations reproduced by tests, 2 more observed, 2 ambiguities). Test commit 15d6f78801.
> 1. B12 — a delegated call's future held in a variable: observed `reply: a future`, expected `no answer yet`, then `answered`.
> 2. B12 — a value of a union of literals: record writes `state: ="approved"`, the JSON reader `"approved"`.
> 3. B12 — what a context returned: `{cost: "84.8", days: 3, note: none, state: "approved"}`, expected `Granted{state: "approved", days: 3, cost: 84.8, note: none}`.
> 4. B9 — a library frame: `library github.com/istalang/ista/examples/orm/library 0.1.0`, expected `library orm 0.1.0`.
> AMBIGUITIES: a runtime, `Store, open` (canvas) vs `Runtime`; a library's name, which part of the address.
> UNCOVERED: "The answer form of `Decision` matches its artboard", and any state in a browser against the canvas: the canvas is not on this machine. A context's returned value end to end. Forward/Back across contexts (P5b).

QA, recheck:
> P5c recheck: approve, recorded. Violations 1 (reply: no answer yet, then answered), 2 (literal of a union as its literal) and 4 (library orm, rule now in README) are fixed; 3 is it.fails naming P5f per the ruling. Touched suites: 198 pass, 1 expected fail; lint clean. Still open, not blocking: Runtime vs the canvas Store, open (P6 debt); the Decision form against its artboard unverified, no canvas on this machine; library name not rechecked on the real shop run, only by the unit test and the interface keys seen earlier (/lib/orm).

REVIEW (rovi, r54), first verdict: changes required — a type's name had two readers and a third stripper; a `Decimal` written two ways (`84.8` / `"84.8"`); the declared order derived twice; two self-filed debts cheaper to pay than carry (`Elsewhere` plural, `decimalText`). Root causes: the page recovered meaning from mangled keys; one printer over two readers that each decided names and literals; gaps met on the consumer's side with a debt line.

REVIEW, recheck of ca1c5c962e:
> VERDICT: approve with debt. All four must-fix points are closed: one reader of a type name (definition/keys/type-names.ts, the record gives own name and union-ness, typeName/isUnion gone from the page), Decimal one way (format: decimal in the schema, a decimal kind in the record, useReturned removed), declared order in one home (compiler/program/declared-fields.ts, the playground -> compiler/syntax edge removed), Elsewhere over things() and decimalText held to the oracle. two-readers.test.ts holds both readers to each other on a real program; touched tests pass (76). Left, not blocking: isDeclared (record-names.ts) still tells a declared type from a table key by a leading slash, a fact the Definition entry could say; the runtime payload stays a generic mechanism with one reader (Decimal); useStops debt stays open in debts.md.

REVIEW, recheck of 15d6f78801, 7c4b40f738, 295850ca02:
> VERDICT: approve with debt. No new structural finding: the union literal is read from the record names (no key parsing), awaited/held share one #told in starts-and-contexts.ts, Calls.madeByJob/lastOfJob share #ofJob, the library name rule is stated in README and the banner; 123 tests of the debugger panel and the session pass. One thing filed (debts.md, my commit on your branch): real-run.test.ts has an it.fails deferred to "P5f", which plan.md and debts.md name nowhere on this branch or main (clean-dev: no untracked TODO) - the lead should write P5f into the plan with that test as its criterion.

REVIEW, recheck after the merges (cca4d54476, f59eea2758):
> VERDICT: approve. I judged the seams with P5c only, not P5a/P5d/P5f themselves (their own reviews). The conflict resolutions are the simpler side each time: Calls.madeByJob covers an ended call, so held/lastOfJob/#told are gone; standingWords reads through standingState; returned-words.ts is deleted and a returned value is one recorded shape (start and context alike), so the it.fails I filed is a passing test and P5f is in plan.md. No conflict markers left, no reader of returnedWords/resultWords left; 234 tests of kit/words, panels/debugger, view and session pass, tsc clean. Nit, not blocking: the last line of standingWords (playground/view/ran.ts) picks running/waiting by a ternary over standing.state where it could say the word directly.

QA, recheck after the merges:
> approve, recorded. On the merged branch the phase suites pass (191, no expected fail left: a context's return now reads Granted{state: "approved", days: 3, cost: 84.8, note: none}). The Decision answer form, rendered in Chromium at 1280 through the web shell on a real build, matches PanelAnswer: amber card, "Answer askManager", "Returns Decision", Answer/Crash, each field with its type in mono, true/false, "Choose true or false" in the error colour on an empty send, note as one field "String, optional", "Send answer" and "Leave it waiting". One difference, for the lead to rule: the artboard lists approved, by, note; the page lists by, approved, note, the order Decision declares them in (the canvas's own source declares by first too). Not checked: the phone width; the artboard itself could not be rendered (no support.js in the canvas folder), so it was held against its script, template and ista.css. Screenshots: /private/tmp/claude-501/s/585935140704/scratchpad/form-wide-1.png and /private/tmp/claude-501/s/585935140704/scratchpad/form-wide-card-sent-empty.png

RISK:
- For the lead to rule: the artboard lists the form's fields `approved, by, note`; the page lists them as `Decision` declares them, `by, approved, note`.
- Not run by me: `playground/local/dev-page.slow.nightly.test.ts`. The four other browser test files pass on the merged tree (25).
- `variablesOf` (frames.tsx) hides a variable whose name and written value equal an earlier one's (a name bound again in a `match`); two that read alike lose a row by design.
- A delegated future's cause is read off `future.execution.awaitsJob` at the moment its variable is told; a job delegated but not yet reached by its native would still read `a future`.
- Type names stay resolved in two places (interface shapes, record names), held together by one test program.

---

PHASE p5c, reopened (exploratory-qa-2: B1, B3, W5, W11, R8) — done
SHIPPED:
- B1: `ista dev` refuses, where it bundles a panel, a value imported from a module of a package the page shares that is not one of the shared modules (`src/cli/commands/dev/panels.ts`); the ORM's panel takes `untyped` from the kit, which now gives `counted`, `things`, `untyped`. Tests: `panels.test.ts`, `examples/orm/library/host/playground/panel-bundle.test.ts`; the nightly browser test of the shop's Database panel passes.
- B3: root cause in the runtime's recorder, not the session. `made` told a made future's matter to the nearest told library frame above the top; `once`'s serving loop is an async call begun under the first caller, so what it made for `leave-reza` was told as the future of the frame serving `leave-sara`. Now an async call's future is of what the call comes to await, read off who awaits whom (`Recorder.awaits`, from the `awaiting` primitive); `made` stays for plain calls only (`time.delay`). `FrameNote.isAsync` added. Rule in `docs/arch/playground.md`.
- W5: `futureWords` says `context leave-sara, returned "approved"`. Test for B3 and W5: `playground/panels/debugger/context-futures.test.ts` (a real run).
- W11: `failureWords` names each start and extern of the interface as written, in the status and in "Why it failed" (`failure-words.ts`, tests beside it and `failure.test.tsx`).
- R8: the answer form says `Returns Result<String, String>` (`to-answer.test.tsx`).
DEVIATED:     none
PLAN IMPACT:  none
DEFERRED:     none
DEBT FILED:   by the reviewer, both open in debts.md, for the lead to place (each changes a contract other open phases share):
- a type in words loses its arguments (`shapeOf` names by `ownName`); the interface giving a named type's arguments as data would delete `returnWords`' special case.
- `failureWords` reads a failure's free text; the failure carrying its function as data would delete the scanner. With it: its two callers read the interface two ways (`session.manifest`, `viewed.build.taken.interface`), and `qualifiedName` is a second name for `unbracketed`.
REVIEW (rovi, r54): "REVIEW: phase P5c, recheck of 22292e92b3..3b1f91413c. VERDICT: approve with debt. Sound: the panel import refusal (panels.ts) is a mechanical check at the bundler with the rule in the reuse doc; a context future reads the one recorded returned shape through recordedWords; 127 tests of the debugger and answer panels, view, dev panels and the record pass. Two fixes are patches on the reading side, filed in debts.md (my commit on the branch), not blocking: (1) step back / no special cases - returnWords in answer-form.tsx glues the two sides back onto Result by hand because shapeOf names a type by ownName alone, so typeWords drops arguments of every generic type (Box<Int> reads Box); the interface giving a named type its arguments as data fixes all of them and deletes the special case. (2) fix cause not symptom - failureWords scans a failure free text for qualified names because the runtime message spells a function by its key; the failure carrying the function as data removes the scanner. Also its two callers read the interface two ways (session.manifest vs viewed.build.taken.interface) and qualifiedName in function-name.ts is an alias of unbracketed. Same root cause as my first report: mangled keys reach the page and it recovers meaning from spelling. The recorder change (awaits) I judged by its tests and doc only. A second witness: validate and decide yourself."
QA (pima, r58): "P5c recheck: approve, recorded. The six commits break none of my findings: a literal, a delegated call future, a library name and a context return still read right (real-run.test.ts passes), and the Decision form still says "Returns Decision" (the Result change touches a Result alone). New: a context future reads "context leave-sara, returned "approved"", a failure names a function as written, a bundled panel is refused the whole entry; each has its test. Ran: playground panels, kit, view, frame, the session and recording suites, dev panels and the ORM panel bundle test: 494 pass; lint clean. Not rerun: the browser render of the form, the slow and nightly tiers."
RISK:
- The recorder change is in the runtime and the reviewer judged it by tests and doc only; runtime, playground, hosting and live quick suites pass (1220), the slow tier and full verify were not run.
- W11 and R8 are for the human to confirm in the page; B1 too, in a local `ista dev`.

---

PHASE p5c, reopened for its debts — done
SHIPPED:
- Debt 1: a named type's schema in the interface lists `typeArguments`, the schema of each (`json-schemas.ts`); `shapeOf` gives them on a struct and an enum shape; `typeWords` writes `Result<String, String>`, `Box<Leave>`; `returnWords` is deleted. Tests: `src/cli/program-interface.test.ts` (a real build), `playground/kit/words/values.test.ts`, `to-answer.test.tsx`.
- Debt 2, as the lead chose (D): the message is worded where it is written. The runtime's five messages of a host's extern and the session's "gave what doesn't fit" name the extern through `functionName` (`The host's askManager rejected: x`); `failure-words.ts`, its tests and the `qualifiedName` alias are deleted; the page shows a failure's message as told. `functionName`/`modulePath` moved to `src/definition/keys/function-names.ts`, exported from `@istalang/ista/playground`.
- Debt 3: `playground/panels/debugger` is back to 10 entries by that deletion; `npm run cohesion` passes.
- `contracts.md` §7.7 states both shapes; `boundary.md` and the reuse index amended; both debts ticked.
DEVIATED:     debt 2 was briefed as "a failure carries its function as data"; that meant a field through the runtime's persisted status and host API (~20 files), so the lead chose wording at the source instead. No field, no format change.
PLAN IMPACT:  a hand-written interface in a test lists `typeArguments` for a generic type to read whole (`leave-interface.test-kit.ts` does). A test matching "The host's /pkg/…" must match the bare name.
DEFERRED:     none
DEBT FILED:   none
REVIEW (rovi, r54): "REVIEW: phase P5c, recheck of c585d38528, bcbbf726e7, 77ff0a6202. VERDICT: approve. Both debts I filed last round are paid at the owner, with less code: the interface lists a named type its typeArguments as schemas, typeWords writes every generic type whole and returnWords is deleted; the runtime names a host extern through functionName (hostsOwn, host-natives.ts) and failure-words.ts with its text scanner is deleted (-124 lines in that commit); the function-name reader moved to src/definition/keys beside type-names.ts, one home for the runtime and the page, the qualifiedName alias gone. 326 tests of the touched areas pass, tsc clean; I did not run full verify. Nothing new to flag. A second witness: validate and decide yourself."
QA (pima, r58): "P5c recheck: approve, recorded. The three commits pay the two debts of the fourth recheck and break none of my findings: real-run.test.ts still passes (values, futures, names, stops, stacks). A type is written with its arguments from the schema (typeArguments), so the answer form drops its Result special case; a host failure names its extern as written at the runtime, so the page rewrites no message and failure-words is gone. Ran: playground panels, kit, view, frame, src/playground, the host boundary, recording, definition, the interface and run-host tests: 893 pass; lint clean on the touched folders. Not rerun: typecheck, the slow and nightly tiers (run-host-process.slow.test.ts changed its expected message), the browser render of the form. The to-answer test reads Result<String, String> from the hand-written leave interface; a real build is held by program-interface.test.ts alone."
RISK:
- The bare name in a host message is ambiguous where two modules declare an extern of one name (`functionName` has no form with the module); the trace under it has the module.
- "The host gave what doesn't fit: /pkg/main.charge.value: …" (`json.ista`) still spells the extern qualified: it is a path into the value, not in the brief.
- Ran by me: 2118 quick tests over cli, lowering/synthesized, definition, src/playground, playground, examples/orm, hosted-app, host boundary, website playground; `run-host-process.slow.test.ts` passes; tsc of root, playground, examples clean. No full verify.
