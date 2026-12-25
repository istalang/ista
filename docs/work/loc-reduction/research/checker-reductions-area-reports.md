---
description: raw findings of the four area researchers (lifetimes, types, constructs, resolution) hunting checker reductions — X re-expressed through existing Y; includes spec-changing candidates the plan leaves out — read to check an item's evidence or LOC figure
owner: tech-lead
status: active
applies_to: istalang
last_verified: 2026-12-15
last_updated: 2026-12-15
tags: [research, checker]
---

# Area reports (reductions lens)

Each researcher read its spec chapters and checker folders, checked docs/work/done and the tracker,
and measured with `wc -l` (production `.ts`, no tests). A first pass proposed removals; the human
rejected removals, and these are the second-pass reductions. Spec-changing items are kept here for
the record and listed in design.md § Not in this task.

## Constructs (constructs/, surface/, wiring/body)

1. Function names as values → forwarding lambdas (§6.4). Deletes named-functions.ts 488,
   named-candidates.ts 37, most of function-values.ts 167, judgeNamed/admits of postponed.ts ~60,
   variant-as-value of structs/variants.ts ~30; adds ~100 desugar; chooseAsValue stays (witnesses).
   Caveat: a forwarding call converts arguments, so `fn(Int?)` would fit `fn(Int)` unless kept
   exact; equality needs "same target ⇒ equal" (lowering emits target directly). Medium.
2. `?.`/`??` desugared to `is None` cores (§10.4). Deletes access/optionals.ts 203,
   inside-optional.ts 30, rules/flow/build/expressions/chains.ts 128; adds ~100. Lowering reads
   flow IR. Never-none warning moves into the desugaring. Medium-high.
3. @AliasFor → .ista forwarding function — SPEC (drops annotation, formatter rewrite; reverses
   familiar-forms decision 2). ~500 incl. alias-rewrites 181 and editor ~60.
4. Declaration-site clash detection → call-site ambiguity — SPEC (error location). ~440.
5. Field-loop passes → one generic pass per instantiation — SPEC (per-field overload choice over a
   concrete struct becomes a `match`). ~700–800 (contexts/passes 478, pass-joins + joined-body 187).
6. Array comprehension → loop + push (§10.5). comprehensions.ts 107 + ~80 in flow literals.
   Element agreement may differ slightly. Medium.
7. Call patterns → struct-pattern core (§11.3). ~120–150 of walk/kinds/variant-calls.ts 411;
   equivalence already property-tested in variant-calls.test.ts.
8. Comparison items in struct patterns → `is`/guard — SPEC (syntax). ~100–150.

## Types (types/, rules/kinds)

1. Union conditions → union of type parameters — SPEC. ~650; adds a §8.1 rule-6 sentence.
2. Trait variance → witness fitting (§8.3/§8.5). ~300–450, needs a spike: closest-instantiation
   choice in met-instantiations/ (515 total; proposals for inference stay), trait variance in
   variance.ts, per-instantiation conversions in lowering/synthesized/trait-objects.ts; closes
   B189. "Users keep it, no spelling change": `any(Source<Int>)` into `any(Source<Int?>)` still
   works since `next() -> Int` fits `next() -> Int?`. Check unseen values and getters.
3. Packs → tuple-bounded type parameters — with proposal 12 R2 only. ~300–400, low confidence.
4. Nested conditions and `_` → `infer` (§8.5). nested-conditions.ts 65, nested-ownership.ts 44,
   NestedCondition kind and readers, 5870. The checker already implements each nested condition
   as an anonymous infer variable. Low risk. (Proposed as a spelling change; the plan keeps the
   spelling and desugars instead.)
5. Associated type body as one-case `match` — SPEC (drops §5.2 ban; FormBuilder writes a dummy
   `match S: case _:` to dodge it). ~80–120.
Checked, nothing to reduce: unions meeting traits (already conversion into any(C)), shape/struct
conditions as traits (already), join/inference (one join), literal types as enums (not workable),
built-in traits in std (needs reflection, §21).

## Resolution (resolution/, lookup, remaining rules)

1. Expansion rule → question budget — SPEC-ish (error moves to first instantiation). Deletes
   constructs/declarations/expansion/ 838 and rules/reach/ 399; adds 50–100.
2. Meet's repeated trait normalized at construction (§6.3, like §8.3 any(X) & any(Y)). Deletes
   meetRequirementAmong in choosing/choice.ts ~35 and the meet branch in known-requirements.ts.
   Behaviour identical. ~40–60.
3. Union-cover witnesses fall out of witness fitting (§8.2): owner parameter takes a value
   converted into a union naming no type parameter; most-specific does the rest. Deletes the
   second pass in chooseWitness, asMember, coveredUnion (witnesses/declared-witness.ts). 5141
   stays (reuses chooseWitness); isOwnFor stays. ~30.
4. Annotation placements declared in std (`@Places` meta-annotation) — adds std surface. ~50 net.
5. The §6.3 self vs &self bullet is redundant prose (0 LOC).
Rejected (behaviour changes): ranking-ladder trims, clash trials via type meets, keyed calls as
union calls, Never as empty union for meeting, codecs in .ista (blocked by §21), runtime constants.

## Lifetimes (rules/lifetimes, copies, lends, disposal, flow)

Most merges are already built: one engine serves cycles, visible copies, words and lends; one
callback mechanism; "may reach a disposable" reads the Inert trait.
1. Handles take `esc` → one grain instead of two — SPEC (more `esc` written). 350–500 est.;
   grains/policy.ts 149 plus per-grain branches; halves analysis CPU. Probe 572x/523x first.
- Fold "kept twice" into copy events — behaviour change (demands clone). ~190.
- any(Trait) conversion → one closure per witness through the escaping-closure rule (5722; 5723
  goes) — diagnostic code changes. ~120–150 net.
- Default as a hidden function of preceding parameters (ordinary call analysis). ~150–200
  (`withDefaults`, defaults in declared.ts, groups.ts, grain-run.ts). Barely a spec change: the
  semantics already say this.
- `WeakRef(x)` lets x escape; `deref()` gives any escaped value of its type, through the unseen-code
  result rule. ~120–150. Not a spec change; probably closes B202.
- `@Sends` derived from sendability — SPEC (drops annotation). ~30.
Rejected: confined as a mark, @Holds as extern fields, other @Keeps, dispose self-escape via words
(needs #1), lend folded into copies (different guarantees), drop via definite assignment (none
exists), disposables as @MustUse (already one line).
