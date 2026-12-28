# Decisions made on autopilot

Each decision the lead made in the human's place while autopilot was on (from 2026-12-28, P23–P26 running), for review. One section per decision: the question, what was decided, why, the alternatives, and where it shows in the work.

Questions left for the human, not decided here:

- §4.2's "a written literal stays one beside a typed value" has no single home in inference (tracker B974; the last-but-one section here).
- Should two anonymous structs beside each other agree as two tuples do (tracker B972)?
- A type parameter nothing tells becomes `Never` with no report (`only("s")` for `fn only<T>(v: T | String) -> Array<T>`); P27 makes typed literal values reach it too. Should it be 5100?
- The stack overflow of a build on about 250 structs chained through fields (tracker B971): a phase of stack-safe walks, +60 to +150 lines.
- 20,000 computed rows in a function-body literal miss the old bound, the price of not slowing every check by 4 to 10% (tracker B967).

## P26 · A bare lambda as a further assignment target reports the comma, not the lambda

- **Question (golo, P26):** on invalid code `a, fn x: x = v`, the old parser gave an Assignment plus 2018 at the lambda. With further targets decided before they are parsed, the statement ends at `a` and the comma is reported (2039). Keep the old diagnostic or accept the new one?
- **Decided:** accept 2039 at the comma.
- **Why:** the code is invalid either way and still reported at the same statement; keeping 2018 needs telling a lambda's colon from a body's colon by the `fn` token, which reopened the exponential through `fn` types (`if x as fn(): …`), the very defect P26 removes, and costs lines. The human's rulings: fix the parser (D4 A), no accumulated complexity.
- **Alternatives:** keep 2018 with a lambda-colon rule (more code, the exponential back on `fn` types).
- **Where:** `grammar/statements/statement.ts` `parseMoreTargets`; P26's report.

## P26 · The further targets stay a guarded guess

- **Question (golo, P26):** once the look ahead says further targets follow, (A) keep parsing them as a guess that can fall back (+27 net, no further behaviour change), or (B) parse them for real, dropping `parseMoreTargets`' fallback (about −8 more, net about +19)?
- **Decided:** A.
- **Why:** B moves a second set of diagnostics on invalid code (`a, b c = 1` reports at `c`) and rests on "a failed guess after the look ahead is always invalid code", which is shown by a sweep over the `.ista` files and not proved; 8 lines do not pay for that risk (the human's earlier ruling: 60–80 lines were not worth a comparable one). The exponential is gone either way, since the look ahead bounds the guess to once.
- **Alternatives:** B, as above.
- **Where:** `grammar/statements/statement.ts`; P26's report gives the +27 and its reason (the look ahead is new knowledge, nothing became dead).

## P24 · A right side of `??` that cannot join reports at the whole right side

- **Question (ruto, P24):** for `x: Array<Int>?`, `x ?? (if c: ["a"] else: [])` used to say "expected Int, found String" at `"a"`. With the left only advising, the `if` agrees on `Array<String>` first, so the report is 5001 "Expected Array<Int>, found Array<String>" at the whole right side. Accept (A), or re-check the right side on failure to get the old place (B, about +15 lines)?
- **Decided:** A. The plan's P24 text is amended to this report.
- **Why:** it is what `if c: ys() else: (if d: ["a"] else: [])` reports already, so one rule; B is a second check, which the plan review ruled out for `??` (no probe).
- **Alternatives:** B, the finer place for more code and a second pass.
- **Where:** `checkNullish` in `access/optionals.ts`; plan.md P24.

## P24 · A generic call's result is a part written in place for numbers too

- **Question (ruto, P24):** under the general rule, `pick(arr(1), arr(half()))` (was 5100) and `if c: arr(1) else: arr(half())` (was 5005) both become `Array<Float>`, as `[1]` beside `[half()]` already was. Keep (A), or restrict call results to held literals (B)?
- **Decided:** A.
- **Why:** the human's ruling was "every covariant part written in place, any depth"; B is a special case and a double standard against `[1]` beside `[half()]`.
- **Alternatives:** B, the two errors kept by a narrower rule.
- **Where:** `settling/aggregate-agreement.ts`, `heldLiterals` in `fillings.ts`; conformance cases in P24.

## P23 · The lifetimes relation keeps dense rows; sparse rows are not built

- **Question (neti, P23):** sparse rows (`NumberSet`, +146 lines) make a function-body table of 20,000 rows with a computed part each check in 4.9 s / 1.03 GB, but cost ordinary checks CPU: form builder +10%, std tests +5%, every std +4% (about 3% of it the reverse rows). Keep them (1), drop them and keep the reverse rows (2), or keep and spend more on the set (3)?
- **Decided:** 2. The plan's P23 bound for computed rows becomes 5,000 rows within 3 s and about 1 GB; 20,000 computed rows go to the tracker.
- **Why:** every ordinary program would pay 4–10% and the compiler 146 lines for a literal of 20,000 rows that each compute something inside a function body, which no code has; pure tables, the measured case, are unaffected (1.9 s, no temporaries). The human's standing rules: net lines must really be saved, lifetimes stay conservative and simple, and ordinary speed matters ("keep the caches, they make a difference in bigger codebases"). The reverse rows stay: few lines, they remove the quadratic delete (5,000 computed rows 7.0 → 2.9 s) for about 3%.
- **Alternatives:** 1, every plan bound but +4–10% on all checks; 3, unknown gain after two tries that gave nothing.
- **Where:** `lifetimes/analysis/state/reach-state/node-relation.ts`; plan.md P23 bound; `docs/work/tracker.md` B967 restated.

## P25 · A type past the budget is reported once, at its use

- **Question (noka, P25):** `W0..W24`, each `struct Wi<T> { a: Wi+1<(T, T)>?, b: Wi+1<Array<T>>? }`, and `const w = W0<Int>{...}`. `W0..W13` are past the budget. Report 5146 at every place naming a past type (A: 28 on the fields + 1 at the literal), or keep a field of a declaration itself past silent (B: 1 at `W0<Int>{...}`)?
- **Decided:** B.
- **Why:** the human's ruling on the budget was "5146 at the use", one cause one report; it is the rule functions already follow (an open call of a past function is silent because its caller is refused). 29 errors for one cause is noise.
- **Alternatives:** A, no special case and about 10 lines fewer, but 29 reports; with B a past type nobody names outside its chain reports nothing, which is harmless since nothing is built of it.
- **Where:** the noted check of a type's use in P25; conformance case for the chain.

## P24 → P27 · The union-with-an-open-member gap gets its own phase

- **Question (ruto, P24):** for `fn first<T>(value: T | Int | String, other: T)`, a branching value holding a written literal (`first(if c: "s" else: "t", true)`) is 5100 today; `first(n ?? "s", true)` only checked because the old `??` never made its right side a fresh part. With `??` agreeing as an `if` does it fails too. Fix the general rule in P24 (A), keep `??` = `if` and fix the gap in its own phase (B), or keep the `??` right side unfresh for a literal (C)?
- **Decided:** B, and the phase is added to this task as P27 (plan.md, task.yaml), not left as a debt.
- **Why:** C brings back the two answers P24 exists to remove. The rule's home is inference, not P24's files, and its size is unknown, so it gets a reviewed phase of its own; but the human accepts no shortcoming and a program that checked must not stop checking when the task ends, so it is fixed before the task is done.
- **Alternatives:** A (P24 grows outside its home); C (double standard); B with only a debt line (a regression shipped).
- **Where:** plan.md P27; P24's marked-invalid conformance case, which P27 turns valid.

## P24 · With an expected type nothing fits, `??` reports the misfitting side at its own place

- **Question (ruto, P24):** `fn f(a: Int?) -> String: a ?? true` now reports `a` and `true` (was `true` and the whole `a ?? true`); `x ?? [0.5]` expected `Array<Float>` for `x: Array<Int>?` reports only `x`. Five conformance marks move. Accept?
- **Decided:** accept.
- **Why:** it is how an `if` branch reports, the one rule P24 makes `??` follow.
- **Alternatives:** keep the old places by a `??`-only report.
- **Where:** `checkNullish` in `access/optionals.ts`; the five moved marks.

## P24 · Parts in invariant positions are held too

- **Question (ruto, P24):** for `fn slotOf<T>(item: T) -> Slot<T>`, `pick(slotOf("high"), slotOf(level()))` was 5100 and is now `Slot<"low" | "high">`. Keep (A) and drop "covariant" from §4.2, or restrict to covariant positions (B)?
- **Decided:** A.
- **Why:** sound, since the call is written in place and built at the agreed type; B is more code to bring an error back.
- **Alternatives:** B.
- **Where:** `heldLiterals` in `fillings.ts`; spec §4.2.

## P24 · The left of `??` settles first

- **Question (ruto, P24):** `opt(Box{v: "high"}) ?? Box{v: level()}` is `Box<String>`, the other order `Box<"low" | "high">`, because whether the left is an optional decides what `??` does. Keep and say it in §10.4 (A), or make the left join the agreement (B, the optional test on an unsettled type)?
- **Decided:** A.
- **Why:** the human's ruling on `??` was "the left guides, a right that does not fit is joined"; B is a design change for a case with a one-word workaround.
- **Alternatives:** B.
- **Where:** spec §10.4, one sentence.

## P24 → P27 · A lambda beside a typed function joins as other parts do

- **Question (ruto, P24):** `fnOpt() ?? fn(): "other"` is 5001 at `"other"` (`pick`, `if`, arrays the same, old behaviour), where `Box{v: "other"}` beside a typed `Box` widens. Leave with a debt line (A), or fix in P27 (B)?
- **Decided:** B; P27 gains the bullet and its budget goes from +40 to +70.
- **Why:** the human's ruling on held literals named lambda results among the parts written in place, and two answers for one question is the double standard he asked to remove; no shortcoming is left for later when a phase for the neighbouring rule is already open.
- **Alternatives:** A, a debt line.
- **Where:** plan.md P27.

## P24 · Many `??` in one array are slower, left to the tracker

- **Question (ruto, P24):** 1,600 items of `maybe() ?? "high"` in one array check in 15.4 s (9.5 s before; 400 items 2.9 vs 2.3 s; superlinear before too), each `??` now a scope member as an `if` is. Look at it in P24?
- **Decided:** no; it joins tracker B969 (600 inline `if`s in a list take 16 s), the same cause, with these numbers.
- **Why:** one cause in the checker, unprofiled, old for `if`; P24 only makes `??` share it. A separate piece of work.
- **Alternatives:** profile in P24.
- **Where:** `docs/work/tracker.md` B969.

## P25 · A past type named with a generic function's own parameter reports at the parameter too

- **Question (noka, P25):** `fn f<T>(w: W0<T>?) -> Int: 1`, `f<Int>(none) + f<String>(none)`, `W0` past the budget. Report 5146 at the parameter and at each call (A, 3 reports), or at the calls only (B, 2 reports, one filter line less, but a generic function never called says nothing in `check`)?
- **Decided:** A, as built.
- **Why:** the plan's criterion from its review: a generic function never called still reports in `check`, so a library author sees it before a user does; B saves one line and loses that.
- **Alternatives:** B.
- **Where:** P25's noted check of a type's use; its conformance case.

## P27 · P24's two QA leftovers are fixed in P27

- **Question (P24's QA, via ruto):** two old gaps P24 did not change: a call result `T?` inside a part keeps no literal (`[wrapOpt("high")]` beside `[maybe()]` is `String?` inside, while `pick(wrapOpt("high"), maybe())` is narrow), and an empty `[]` takes its sibling's type in a tuple or an `if` of structs but is 5300 in `pick(Box{v: []}, …)`, `[[]]` beside `[[1]]`, `arr([])` beside `arr([1])`. Leave as debts, or fix?
- **Decided:** fix in P27, whose budget becomes +100 lines, each bullet's net reported apart.
- **Why:** same cause as P24's rule (a part reached by the shape of its type), and each is two answers to one question, which the human asked this task to remove; he accepts no shortcoming while the language has no users.
- **Alternatives:** two tracker lines.
- **Where:** plan.md P27.

## P25 · Its growth of +198 lines is accepted, and the `refOf` crash is fixed before it merges

- **Question (noka, P25):** P25 is ready at +198 net lines of non-test source (447 added, 249 removed): `closed-over-uses.ts` +22 over the file it replaces, `types.ts` +74 (a type's uses for the count, the cut of a past type), `module-checks.ts` +23, `noted-checks` +15, seams +38. QA also filed an old crash: a build of 200+ structs chained at `Array<T>` ends in a RangeError in `spelled-parts.ts` `refOf` while `check` passes. Merge as is?
- **Decided:** the +198 is accepted; the crash is to be fixed in P25 before the merge if it costs about +15 lines or less, else it comes back for a ruling.
- **Why:** the growth buys what the human ruled (D3 A): one budget over calls and types, a build that ran out of memory now refused under 512 MB (600 chained functions 4.5 GB → 5146), and the clean-code crash gone; reviewer and QA approved after the DRY pass. A compiler crash is not a debt to leave ("I do not accept any flaws").
- **Alternatives:** send the growth back for cuts (the reviewer found none left); leave the crash in the tracker.
- **Where:** reports/p25.md, NET LINES; the crash fix as its own commit in P25.

## P25 · The stack overflow on long chains of structs goes to the tracker

- **Question (noka, P25):** the `refOf` crash is not about nesting: `struct S0 { a: S1? }` … `S250`, no generics, ends a build in RangeError (150 build; `check` overflows at 1,500), the same before this task and on `main`. The walks over a type's fields recurse on the host stack one after another (`spelled-parts.ts` `refOf`, `type-keys/keys.ts` `keyWith`/`ownKeyOf`, `types/parts/substitution.ts`, likely more). A first fix (the budget refusing types nested past 100 levels, `7e54577d67`) was refused by QA and reverted, and with it the decision recorded here earlier to accept that limit. (A) merge P25 and give stack-safe field walks their own phase (4–6 walks, +60..150 lines, unknown until followed to the end), or (B) hold P25 and do it there?
- **Decided:** merge P25; the crash is filed in `docs/work/tracker.md` with the repro, the walks found and the two shapes of a fix, and is not made a phase of this task.
- **Why:** it is old, on `main`, independent of the budget and of compile-time functions, and of unknown size; the human's standing rules: old bugs left for later go in the tracker, and tracker work is not started without his say. The earlier condition (fix here if about +15 lines) is not met.
- **Alternatives:** a phase P28 for one shared deep walk (growth of 60–150 lines in a task he wants smaller); B.
- **Where:** `docs/work/tracker.md`; named in the final report for his ruling.

## P27 · An empty `[]` in two anonymous structs beside each other stays 5300

- **Question (fazuna, P27):** every form of the plan's empty-`[]` bullet works but `if c: struct{v: []} else: struct{v: xs()}` (and its `pick` twin). Cause: §8.1 rule 3, a `struct{…}` gives no type of its own, so only typed siblings tell it anything. Leave it (A), or change rule 3 so a `struct{…}` judged with nothing expected counts as typed for its siblings (B: settling order and shapes, two tries of about +20 lines did not get there, risk to inferring a nominal struct from a shape)?
- **Decided:** A; the plan's bullet drops that one form and the tracker gets a line with the cause.
- **Why:** it follows from a rule built on purpose, not from a part left unwalked; B is a change of that rule of unknown size. `struct{v: []}` beside a typed value works.
- **Alternatives:** B.
- **Where:** plan.md P27; `docs/work/tracker.md`. Named in the final report: it is a language question for the human (should two anonymous structs agree as two tuples do?).

## P27 · An advised lambda infers its result from its body

- **Question (fazuna, P27):** the lambda fix: a lambda whose expected type only advises infers its result from its body, so `const f: fn() -> "low" | "high" = id(fn(): "other")` reports 5001 at the whole call (found `fn() -> String`), where it was at `"other"`. Also found: any value of a literal type, typed ones too (`first(level(), true)`), was taken by the open member `T` before the base member `String`; fixed where a union picks its member, 0 lines. Accept?
- **Decided:** accept both.
- **Why:** the moved report is the same one a typed call result gets; the wider cause is the root, fixed in its one home.
- **Alternatives:** a lambda-only report at the literal.
- **Where:** P27's fitting and relating changes.

## P27 · Empty literals at crossed positions, and in two lambdas, stay 5300

- **Question (fazuna, P27):** QA found two forms still 5300: `pick(Two{a: [], b: [1]}, Two{a: ["x"], b: []})` with its tuple twin `pick(([], [1]), (["x"], []))` (the tuple form old), and `pick(fn(): [], fn(): [1])`. Cause: an empty literal is told by a whole value beside it, and two values that each wait on the other tell nothing. Tracker and a narrowed §4.2 sentence (A), or a phase for telling empty literals per position (B, a redesign of the agreement rule, well past the budget)?
- **Decided:** A.
- **Why:** rare shapes with a one-annotation workaround; B redesigns a rule P24 just settled, for growth the human has asked this task to stop. The spec says what holds.
- **Alternatives:** B as P28.
- **Where:** `docs/work/tracker.md`; spec §4.2.

## P27 · A value of a literal type takes a union's base member before its open one

- **Question (fazuna, P27):** following the new §8.1 sentence, for `fn only<T>(v: T | String) -> Array<T>`, `only(level())` was `Array<"low" | "high">` and is now `Array<Never>` with no report, as `only("s")` always was; `only(x)` for `x: "low" | Int` is `Array<Int>`; `pick(typed(), fn(): 1)` is 5100 for `R` where it was 5001 at the `1`. Accept?
- **Decided:** accept: one rule for written and typed literal values.
- **Why:** the old answer differed between `only("s")` and `only(level())`, the double standard P27 removes.
- **Alternatives:** keep typed literal values going to `T`.
- **Where:** fitting, where a union picks its member. Named in the final report: a `T` nothing tells becoming `Never` without a report is old, and is a question for the human (should it be 5100?).

## The release module's size budget is restated: 614,200 raw, 56,400 brotli

- **Question:** `src/live/release-size.slow.test.ts` failed on the task branch: the supplier form's release module is 614,140 raw / 56,316 brotli bytes against 606,800 / 55,800. Measured by the lead at seven commits: P22 (literals as constants) added 3,948 raw, P23 (the fold moved, small constants built in place) 3,479; no other phase moved it. Restate the budget or cut the growth?
- **Decided:** restated, with each phase's share in the test's banner.
- **Why:** +1.2% raw and +1.0% brotli, the cost of two things the human ruled in (the fold; small literals as fast as before P22). The file is a ratchet of measured sizes, each restated with its cause.
- **Alternatives:** a size threshold below which nothing is folded at all (the form's literals are small), which would undo P22 for ordinary code; not measured.
- **Where:** `src/live/release-size.slow.test.ts`. Named in the final report.

## P28 · The merge review's findings become a phase

- **Question:** the merge review of P16–P27 (ropa, `research/merge-review-p16-p27.md`) asks for four fixes (an item at an instantiation mapped twice in five files; the one budget counted by two walks; a built node priced in three places; docs claiming the checker builds no value), one correctness point (a literal's fuel differs by whether it has more than 16 parts) and two debts; `verify` stops at 8 cohesion violations from P23's moves. Fix now or file?
- **Decided:** all of it is P28, with a budget of net −40 lines or better. Of the four open debt lines: `Constant.made` is closed with its reason (not derivable: a duration literal is a struct form the pool owns); `fixingToward`, `PostponedMember.judge` and the generic call result inside a part go to the tracker under the review's root cause.
- **Why:** the human asked for exactly this pass (DRY, functions generalised to merge, fewer lines), and a different fuel for one literal by its size is a defect in a number the language fixes.
- **Alternatives:** tracker lines.
- **Where:** plan.md P28.

## Left for the human: §4.2's "a written literal stays one beside a typed value"

- **Question (the merge review's root cause 1):** the rule has no single home in inference; P12, P24 and P27 each added a reading of it, about 300 lines, three open debts and one inconsistency still open (`pick([res()], [Ok("other")])` is 5001 where the `if` twin checks). The spec option: a written literal keeps its literal type only under a declared expected type (a parameter, an annotation) and widens otherwise, as before P12; most of that code goes, and `if c: level() else: "high"` is a `String` unless annotated.
- **Decided:** not decided on autopilot. It reverses the human's own rulings (P12; debts plan D1 A). No further case is added to the rule meanwhile.
- **Where:** the final report; tracker lines point here.

## P28 · A node of no parts is the pool's own at no cost, on every path

- **Question (deho, P28):** the review found one literal priced two ways by its size. A first ruling (Y: `fresh` charges every node, partless ones too) was refused by QA with a measured case: `[Red, Green, Blue]` cost 27 units and `[Red, Green, c]` (`c = Blue`) 9, because lowering writes a bare fieldless variant as a constant at no cost, and that instruction price is the spec's number (§14). (X) a partless node is free in `fresh` and built in place alike, so written equals computed; one gap: a bare fieldless struct is lowered as a `struct` instruction (6 units), so `[Nil, Nil, Nil]` would be 9 written and 21 computed.
- **Decided:** X, and the gap is closed here if it is small (lowering writes a fieldless struct as a constant too, about +10 lines or less), else a tracker line; plan.md P28 amended. Y is withdrawn.
- **Why:** the price of a literal must not depend on how it was written; "a node of no parts is the pool's own" is one rule for three places.
- **Alternatives:** Y (two prices by written or computed); X with the struct gap left.
- **Where:** `lifetimes/index.ts` `anew`, `codegen/literal.ts` `builtInPlace`, lowering's struct literal; `budgets.test.ts` with QA's case.

## P28 · Two cohesion limits are raised by one and two exports

- **Question (deho, P28):** six of the eight cohesion violations were paid by moves; two by raising `tsm.json` counts: `surface/flow/flow-ir.ts` 17 → 18 exports (what a `make` makes) and `surface/flow/flow-graph.ts` 14 → 16 (how the parts of a made value read). Accept?
- **Decided:** accept.
- **Why:** both files are the flow's vocabulary, already excepted for that reason; the new exports belong to it, and splitting a vocabulary file to hold a count would scatter one contract. Reviewer and QA approved.
- **Alternatives:** split each file.
- **Where:** `tsm.json`, each entry with its reason.

## P29 · The slow tier's 12 failures are a phase

- **Question:** the full `verify` after P28 is green up to the slow tier, which fails 12 tests in 7 files: hover over a bare annotation shows nothing (8), a type parameter is not offered at a forbidden `is` test (3), and `futures-live.ista` ends differently in real time (1). No phase ran the editor's sweeps. Fix or file?
- **Decided:** P29, budget +30 lines.
- **Why:** the task is done when `verify` passes; these are the editor not following constructs this task added.
- **Alternatives:** none that ends the task green.
- **Where:** plan.md P29; `research/verify-slow-failures.txt`.
