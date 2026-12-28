
[inform #216101] ropa -> hana: REVIEW: merge (compile-time-functions, P16–P27 in focus; main...feat/compile-time-functions)
VERDICT: changes required (small: items 1–4 below, about 1–2 h; nothing structural blocks)

Read: design.md, architecture.md citations, the source diff (199 files, +3833/−4996 non-test). Read only, no tests run.
A second witness, not an instruction: validate each point against the code and decide yourself. Line savings are estimates.

Overall: the branch removes more than it adds, and most of what it adds is a unification (`checkedReading`, `runners.ts`, `constructedOf`/`variantConstructed`, `agreedIn`, `directHolding`, `entryMarks`, `ClosedUses.over`, refused calls by one mark). The findings below are what is left.

QUALITY — must fix
1. clean-dev:dry — every consumer of `ClosedUses.over` writes its item's type mapping twice: once as `mapped` (given to `over`), once again by hand where an instantiation is applied.
   - `expansion/chains/left-conversions.ts`: `decidedBy` repeats the `mapped` lambda verbatim (`{ to: mapping.any(to), member: mapping.type(member) }`).
   - `expansion/chains/decided-reads.ts` `decided`: `substitutionFor` + `substitute` + `concreteQuery`, which is its own `mapped`.
   - `noted-checks/any-reads.ts`, `any-entries.ts`, `narrowed-traits.ts` `problem`: each substitutes the item's types again, then "find first failing, wrap a diagnostic".
   Direction: `over` returns the items at an instance too (`at(instance)` = `of(declaration).map(mapped(·, typeMappingOf(instance)))`); the three noted checks become three descriptors (`items`, `fails`, `diagnostic`) over one `problem`. Est. −35 to −45 lines, and one place where "an item at an instantiation" is defined.
   cost if unfixed: a sixth closed set copies the pattern; a change to how items map (e.g. `any` vs `type`) must be made in two places per file.
2. clean-dev:dry — "one budget" is counted in two walks with three pre-checks: `closed-over-uses.ts` `#reachesPast` (`adds`: cost, over-budget pre-check, key, seen set, running sum) and `chains/instance-chains.ts` `#passes` (same five steps, `left -= cost`), plus `followed`'s pre-check; the instance key is spelled twice (`instanceKey`, and inline in `adds`).
   Direction: one counter in `chain-budget.ts` (`counted(key parts, typeArguments) → 'past' | 'seen' | 'new'`, owning the seen set, the sum and "a key is spelled only within the budget"); both walks keep their own traversal. Est. −15 to −20 lines.
   cost if unfixed: the two counts drift (they already differ: `>` on a running sum vs `< 0` on a remainder), and the design's claim of one rule is only true by inspection.
3. clean-dev:single-source-of-truth — a built node has three price spellings and, I believe, two prices: `foundation/language/fuel-units.ts` `nodeUnits`, `codegen/control/built-units.ts` `recordOf`, `runtime/run/compiled/value-builders.ts` (`recordUnits + …`). See CORRECTNESS 1 for the two prices. Direction: `built-units.ts` and the builders read `nodeUnits`; est. −5 lines.
4. clean-dev:docs (code wins, then fix the doc) — see ARCHITECTURE DOC: design.md rule 9 and the `computed-values/index.ts` banner say the checker builds no value; `rules/flow/build/constants.ts` (296 lines) builds `ConstantForm`s, with its own reading of three conversions (`convertedAlone`: numeric, base, none; `heldIn`: into a union).

QUALITY — filed as debt (please file: I was told read only while verify runs)
1. `FlowBuilder.folded` emits, then retracts: `operations.length -= taken`, `#values.splice`, `#temporaries` counters decremented, `scopes.claimedNoneSince` asked; `temporary`'s doc says "a state either gains is undone there too". Any state `emit`/`temporary` gains later must be remembered in `folded` (clean-dev:local-reasoning; AGENTS "probes do not mutate"). A strange choice may be load-bearing, so a question first: could an item's expression give "a value or a constant" before anything is emitted, so nothing is taken back? If not, note the rejected alternative in the banner.
2. `expansion/types.ts`: the written-field resolver lambda is written twice (constructor, `usesOf`), and `usesOf` walks `typeUsesIn` again for fields whose edges entries already walked; edges derive from uses, so one `uses` table per stratum would feed both. Est. −8 to −10 lines.
3. `noted-checks/index.ts` `instantiated` → `leftToUser` scans every item of the module per check past the budget; fine today (only on the error path), worth a line saying so.

THE FOUR OPEN DEBT LINES
- `Constant.made`: do not derive it; close the line with the reason. It is not a function of the form: a duration literal is a struct form the pool owns (`expressions/index.ts` → `literalForm` → `compute`), and it reaches `folded` through `itemOf` and `copiedAs` with `made: false`. Derived from "has parts", it would become a `make`, a fresh copy and fuel each time it runs. Write that beside `Constant` as the rejected alternative. (Validate: I read it, I did not run it.)
- `fixingToward`: not now. No measured cost, and it sits inside the machinery ROOT CAUSES 1 questions; extract `onlyNear` into a named walk when that is decided, or when the function is next touched.
- `PostponedMember.judge(expected, advised)`: not now, same reason. The right fix is the debt's own (strength carried with the expectation read, one walk); a boolean two of three judges ignore is the smell (clean-dev E, behavior-selecting boolean), but paying it alone adds churn the root-cause decision may delete.
- Generic call result inside a part: do not patch it. It is the third debt of one class (P12, P24, P27: "two answers by where the values agree"); B.4: a bug class recurring in new places means the design is the bug. Move it to the tracker with ROOT CAUSES 1 as its question for the human.

CORRECTNESS (validate; read, not run)
1. One literal, two fuel prices by its size. `codegen/literal.ts` `builderCall` charges `nodeUnits` for every node, a fieldless variant or struct included; `runtime/run/holders/lifetimes/index.ts` `anew` returns the pool's own for a node with no part (not array or map) and charges nothing. The switch is `fewParts = 16`. So `[Red, Green, Blue]` built in place is about 6+3+3×6 = 27 units, and twenty such items through `fresh` about 26: a longer literal costs less, and fuel is the language's fixed number (§14). Either `builderCall` writes a partless node as the pooled constant at no cost, or `anew` charges it; one rule, stated once.

INTEGRATION
1. Seams across phases hold: the flow's `make` of `constant` → lowering `madeConstant` (`fresh`) → codegen in place or `fresh(...)` → runtime `anew`; `isNoneOf`, `entriesOf`/`namedParts`, `variantConstructed` are shared by both sides. The one double standard on this seam is the price above.
2. P16/P25 seam: `InstanceChains` and `ClosedUses` are built once in `module-rules.ts`, imports one way. The duplication is must-fix 2.
3. P12/P24/P27 each added a mechanism for the same sentence of §4.2; they compose, but see ROOT CAUSES 1.

ARCHITECTURE DOC
needs these updates:
- design.md "What holds, always" 9 ("The checker builds none itself") and `rules/computed-values/index.ts` banner: state the exception P22/P23 built (a literal with nothing to compute is folded in the flow, for run-time code, held equal to lowering by which tests), or the reader takes the folder for a violation.
- design.md rule 7 cites `expansion/closed-over-calls.ts` `ClosedCalls`; it is `closed-over-uses.ts` `ClosedUses`.
- docs/arch and docs/reuse: citations I sampled resolve (`npm run citations` is the check).

ROOT CAUSES
1. A language rule with no cheap home. §4.2's "a written literal a typed value beside it holds stays that literal, wherever values agree" has no single point in inference where "beside" is known, so each phase added a reading of it: `heldLiterals` (fillings), `written-literals.ts`, `settlesAsTaken` and its order (settle-order), literal guides in `aggregate-agreement.ts`, `isGuidedTo` in `writtenJoinOf`, `advises` in `withRelatives`, `isAdvisedIn` + `judge(…, advised)`, guides read in `fixingToward`, `baseMember` in two places. About 300 lines over P12/P24/P27, three of the four open debts, and one still-open inconsistency. Surfacing the spec option, as the human asked to be told: if a written literal kept its literal type only under a declared expected type (a parameter, an annotation, a `K` ranging over literals) and otherwise widened, as before P12, most of this goes, at the cost of `if c: level() else: "high"` being a `String` unless annotated. The human's call; until made, I would stop adding cases to it.
2. Performance bought with a second value builder. P21 deleted the checker's literal reader as a mirror of lowering; P22/P23 needed one flow value per table and rebuilt a smaller one over flow operations, by emitting and taking back. The shared primitives were factored well, so the mirror is thin, but the invariant it bends was never restated (must-fix 4) and its shape forced the retraction (debt 1).
3. "One X" claimed in prose before it is one in code (one budget, one price). Both are small; the pattern is worth watching at phase review: when a banner says "one", grep for the second.


