---
description: the final shape checker-reductions builds — eight checker mechanisms re-expressed through ones that already exist (checker-decided desugarings, the struct-pattern core, `infer`, witness fitting, the call path), seven with the spec and every observable result unchanged, plus function aliases as a spec change — read before building or examining a checker-reductions phase
owner: tech-lead
status: active
applies_to: istalang
last_verified: 2026-12-15
last_updated: 2026-12-15
tags: [design, checker, desugaring, refactor]
---

# Checker reductions — design

The checker is 101k lines, 56% of `src`. This task deletes the dedicated code of eight constructs
by making each one a case of a mechanism the checker already has. Seven keep the spec. Reduction 8
(function aliases) changes it; the human chose to include it.

Research: `research/area-reports.md` (raw). The LOC figures are the researchers' `wc -l` of the
files that go (no tests), less what is added; shares of partial files are estimates. Each
reduction says whether the receiving mechanism's contract can take the construct as it stands,
and what changes if not.

## Invariant: nothing observable moves (reductions 1–7)

For every program in the corpus, std, FormBuilder and the test suites:

- the same diagnostics: code, span and message;
- the same Definition semantics (the behaviour tests pass unchanged) and a release size no larger
  than today (`src/live/release-size.test.ts` limits stand);
- the same editor results (hover, navigation, completion, quick fixes) at the same spots.

A test's expectation is never edited to make a phase pass. Tests of a deleted module go with it,
and its properties move to the mechanism that now carries them.

## The desugaring contract: checker-decided sugars

Today a sugar is a node kind (`surface/body/sugars.ts`: `sugarKinds`, `isSugar` reads syntax,
`CoreExpression = Exclude<Expression, Sugar>`), and a core holds no sugar. Neither optional
operators nor `??` is a kind of their own: `?.`, `?->`, `?.[` and `?.(` are an `isOptional` flag
on MemberAccess, Index and Call; `??` is a Binary operator; and whether a link really is one is
the checker's call (`syntax/expressions/access/chains.ts`). New syntax kinds would not help,
since the parser can't decide what is a link.

So a sugar becomes **a form the checker recognizes**:

- Each entry of `desugars` is keyed by a `SugarForm` and owns `recognizes(context, node)`. The
  seven kind-keyed entries recognize by kind, as today.
- `isSugar` is gone. What checking desugared is what `coreOf` answers for: `checkedChildrenOf` and
  `childrenRunning` already ask `coreOf`, and now ask nothing else. The other `isSugar` callers do
  the same, so a form is recognized once, at check: `rules/flow/build/index.ts`,
  `rules/computation/index.ts`, and `wiring/body/scopes/scope-protocol.ts` (`standingOf`). Because
  `standingOf` may run before a core is recorded, its ordering is confirmed first.
- A core may hold sugars. They are checked, and desugared, where they stand. `CoreExpression` goes;
  what every later phase is promised is that it walks checked children (`coreOf` first), so it
  never meets a sugar it would have to understand. `unwrap.ts`'s core is a `??`, which is then
  itself a sugar, and that composes.
- The banner of `constructs/desugaring/index.ts` and `docs/arch/architecture.md` state the
  contract.

This contract change is P1's first commit (structural, before any behaviour). Nothing else in this
task consumes it.

## Reductions

### 1. Optional operators are desugared (§10.4) — ~260

Receiving contract: desugaring, as changed above.

```
a?.b.c   ⇒ { const t = a; if t is None: none else: t.b.c }     (nested at each ?. link)
a ?? b   ⇒ { const t = a; if t is not None: t else: b }
```

- The entry recognizes a link the way `optionals.ts` decides one today, and the chain ends where
  it ends today (parentheses, a prefix `*`).
- Wrapping once, never nesting, falls out of the `if` join of `None` and the link's type.
- A chain is no place, because a block's value isn't one. A `&self` call through a chain is
  refused by the core's own rule, and the entry rewords that to today's diagnostic.
- What `besidePossibleNone` admits (an optional, a type whose `any` member took `None`, a type
  parameter) is what `is None` narrows. Where narrowing doesn't do that yet, narrowing is extended
  as the one home; the operator keeps no case of its own.
- The never-`none` warning (proposal 19, Rule 4) is the one refusal the entry keeps, because no core
  rule catches it.
- Goes: `constructs/expressions/access/optionals.ts`, `access/inside-optional.ts`,
  `rules/flow/build/expressions/chains.ts`, and lowering's chain-specific code, if any.

### 2. Array comprehensions are desugared (§10.5) — ~190

Receiving contract: desugaring (it already is a node kind).
`[for x in xs if c: e]` ⇒ `{ let acc = []; for x in xs: if c: acc.push(e); acc }`. `acc`'s element
type comes from the expected type, else from the uses (§7.1), and must agree with today's
comprehension element agreement on every test, or the item stops (plan § P1 gate). Struct and
field comprehensions are untouched.
Goes: `constructs/expressions/collections/comprehensions.ts` and the comprehension branch of
`rules/flow/build/expressions/literals.ts`.

### 3. Call patterns are struct patterns (§11.3) — ~120–150

Receiving contract: the struct-pattern walk takes it as it stands. `Variant(p1, p2)` is checked
as the struct pattern over the variant's declared fields in order, and a rest item as its sequence
pattern. `variant-calls.test.ts` already holds the equivalence as a property; it becomes the
translation's test.
Goes: the walking of its own in `constructs/patterns/walk/kinds/variant-calls.ts`.

### 4. Nested conditions are anonymous `infer` variables (§8.5) — ~150–250

Receiving contract: `infer` takes them as it stands, since the checker already makes an unnamed
`infer` variable for each one. A nested condition (`Box<within Int?>`) and `_` in a condition
resolve to that variable when written. The `NestedCondition` kind of `Type` and its readers go
(29 references), with `types/written/names/nested-conditions.ts` and
`constructs/declarations/conditions/nested-ownership.ts`. A diagnostic only a nested condition
causes keeps its code and wording through its origin.

### 5. Union-cover witnesses come from witness fitting (§8.2) — ~30–45

Receiving contract: witness fitting takes it as it stands. A function declared for a union naming
no type parameter is a witness for each member, because its owner parameter takes a member
converted into the union (§4.2). Most-specific already prefers a member's own function and the
narrower union, and two overlapping unions tie at a member.
Goes: the second pass in `chooseWitness`, the `asMember` flag, and `coveredUnion`'s use in
choosing (`resolution/conformance/witnesses/declared-witness.ts`). Coherence (5141) keeps reusing
`chooseWitness`, and a generic union stays the union's alone (`isOwnFor`).

### 6. Lifetimes: a default is a function of the parameters before it (§6.1) — ~150–200

Receiving contract: the ordinary call analysis takes it as it stands. The lifetime analysis reads
a parameter or field default as what the spec defines it to be, a hidden function of the preceding
parameters. Goes: `withDefaults` in `rules/lifetimes/declared.ts` and in
`rules/lifetimes/analysis/calls/given.ts`, and the default branches in
`rules/lifetimes/{grain-run,groups}.ts`, `analysis/calls/dispatched.ts`, `analysis/operations.ts`
and `analysis/state/bindings.ts`. The check-time `withDefaults` (`wiring/program/program-checker.ts`,
`constructs/declarations/functions/parameters.ts`) stays.

### 7. A trait instantiation is met through witness fitting (§8.3, §8.5) — ~300–450, gated

Receiving contract: witness fitting (§8.2) already honours variance. Whether it decides every case
trait variance decides today is the P5a spike's question. An `any(A)`, or a type parameter's
bound, meets `Tr<X>` when its required functions fit `Tr<X>`'s as witnesses, so trait variance
becomes a consequence and stops being a second rule. Goes: trait-variance derivation in
`types/variance`, the closest-instantiation choice in `resolution/conformance/met-instantiations/`
(proposing instantiations for inference stays), and lowering's per-instantiation conversions in
`lowering/synthesized/trait-objects.ts` where the witnesses are the conversion.

### 8. A function alias is an ordinary forwarding function (§5.5) — ~500, spec change

Receiving contract: ordinary functions take it as they stand. `@AliasFor` leaves the language,
and each second spelling in std (10 of them: prelude, strings, collections, futures) becomes a
one-line `.ista` function calling the original:

```ista
@AliasFor{"includes"} fn contains(self: String, search: String) -> Bool    # before
fn contains(self: String, search: String) -> Bool: self.includes(search)   # after
```

What users lose (accepted by the human; it reverses familiar-forms decision 2):

- The formatter and editor no longer rewrite an alias call to the main spelling.
- An alias no longer shares its target's defaults, `@Warn`, witnesses or identity as a value; the
  forwarding function writes what it needs.
- A forwarding `async fn` (`futures.every`, `futures.some`) adds a frame and a future to the run,
  where today the rewrite removes the alias. That is accepted, and QA covers a snapshot taken
  while waiting through one.

**Spec:** delete §5.5 "Function aliases" and the `@AliasFor` sentence of §6.1, and update the
cheat sheet and §19's listing.

**Goes:**

- `src/compiler/alias-rewrites/` and its entries in `dependency-layers.mjs`;
- `declarations/functions/{function-aliases,alias-signatures}.ts`, and the alias branches in
  `resolved-call.ts`, `declarations.ts`, `check.ts`, `compile.ts` and `rules/annotations/*`;
- diagnostic 5916 and hint 5146 `aliasSpelled` (`diagnostics/calls.ts`);
- the well-known `AliasFor` entry and `struct AliasFor` in `prelude.ista`;
- the editor's `quick-fixes/alias-calls.ts`, `navigation/alias-renames.ts` and
  `participatesInAlias` (`navigation/references.ts`);
- the reuse lines `sameAliasSignature` (types-and-fitting), `participatesInAlias`
  (modules-and-names) and `aliasRewriteOf` (calls-and-resolution);
- `architecture.md`'s alias-rewrites folder line and its arrow in the compile pipeline.

## Ownership of shared files

- `surface/body/sugars.ts`, `constructs/desugaring/`: P1.
- `resolution/conformance/witnesses/`: P2, then P5 after P2 merges.
- `rules/lifetimes/`: P3.
- `rules/annotations/`, `diagnostics/calls.ts`, `prelude.ista`, the editor's alias modules: P4.
- `docs/arch/architecture.md`: P1 (the desugaring contract) and P4 (the alias lines), in different
  sections.

## Dropped after the plan review

- **Function values as forwarding lambdas.** Named function values already choose through call
  choosing (`chooseAsValue`) and join the constraint scope as a call does (`postponed.ts`). What
  remains in `named-functions.ts` is name lookup, argument-dependent lookup, variants and written
  type arguments, which a lambda's inner call would need just the same. Equality (§6.4) and mock
  targets (§18) would also need "a reference to F" as a meaning of its own, so the lambda saves
  nothing.
- **A meet's repeated trait normalized.** A trait bound of the meet's parts is a declaration
  fact, not part of the `Type`, so a constructor can't normalize it. Moving the tie-break into
  candidate gathering would relocate the rule, not remove it, for ~40 lines.
- **`WeakRef` as unseen code.** It is a different decision from tracker B202's decided fix (A),
  and it would refuse programs that compile today. It belongs to B202.

## Not in this task

These keep the capability but change the spec, so they go to the human separately:

- union conditions as unions of type parameters;
- handles taking `esc`, making the cycle and copy analyses one pass;
- packs as tuple-bounded parameters (with proposal 12);
- field-loop passes as one generic pass;
- comparison items in patterns as `is` or a guard;
- the expansion rule through the question budget;
- overload clashes moved to the call;
- `@Sends` derived from sendability;
- annotation placements declared in std;
- the §5.2 associated-type self-reference ban (a spec inconsistency: FormBuilder works around it
  with a dummy `match`).
