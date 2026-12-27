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
