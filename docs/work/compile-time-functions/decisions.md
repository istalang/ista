# Decisions made on autopilot

Each decision the lead made in the human's place while autopilot was on (from 2026-12-28, P23–P26 running), for review. One section per decision: the question, what was decided, why, the alternatives, and where it shows in the work.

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

## P25 · A type whose arguments nest past 100 levels is past the budget

- **Question (noka, P25):** the `refOf` crash: making it iterative only moves the overflow to the next recursive walk, as every walk over a 200-deep type recurses. Fixed by the budget: an instantiation whose type arguments nest past `nestsTooDeep` (the existing 100-level limit lowering already has) is past the budget, 5146 in `check` and `build` (+5 lines). So a chain like `W{i+1}<Array<T>>` deeper than 100 levels is refused in `check` too, where it passed `check` and crashed the build; 90 levels check and build. Accept?
- **Decided:** accept.
- **Why:** it reduces to a limit that exists, for five lines; the alternative is every type walk made iterative. No real program nests a type 100 deep, and `check` and `build` now agree.
- **Alternatives:** iterative walks everywhere (large); the crash left in the tracker.
- **Where:** commit `7e54577d67` in P25; spec §8.1 and the text of 5146.

## P23 · Negative number literals: no call resolved, within 1.5 times the positive ones

- **Question (neti, P23):** the plan said 500,000 negative Ints check as fast as positive ones; QA measures 1.4× CPU and 1.37× memory. The call resolution is gone; what is left is the Unary node each `-n` is in the tree. Restate the bound (a), or make a signed number one node of the tree (b: parser, formatter and every reader of Unary change)?
- **Decided:** a.
- **Why:** b is a change of the tree's shape across phases for a literal of half a million negative numbers; the defect the human ruled on (45 s against 7.6 s) is gone.
- **Alternatives:** b.
- **Where:** plan.md P23.

## P23 · A small folded literal is written by codegen as builder calls

- **Question (neti, P23):** a loop building one small folded literal is 150–180 ns slower than before P22 for `[(1, 2)]`, `[[1, 2]]`, `["a": 1]`, `[P{a: 1}]` (about 3.2 → 4.0 s over 5M passes); only flat arrays of up to 8 numbers or texts hold, by a 22-line arm in lowering. (A) codegen writes a fresh constant of few nodes as nested builder calls and lowering's arm goes (+45 −22); (B) a per-kind walk in `Lifetimes.fresh` (+15, narrows only); (C) restate the bound, no code.
- **Decided:** A.
- **Why:** the human ruled this slowdown be fixed in P22 or P23, and a 25% slower loop is a user-visible regression. A closes it for every shape and moves the choice by size into the one layer that owns layout (the project's principle), deleting lowering's special arm, so the number of ways does not grow; net about +23.
- **Alternatives:** B leaves 50–80 ns; C ships the regression with a debt line.
- **Where:** `codegen/`; lowering's 8-items arm deleted; plan.md P23.
