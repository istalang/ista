---
description: LOC and quality audit of the checker's resolution, lookup, wiring, surface, contexts, diagnostics and check.ts at a8302d188; read before planning a reduction in any of them
owner: audit-kamu
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [audit, checker, resolution, wiring, surface, contexts]
---

# Audit: checker-resolution-wiring

A second opinion, not an instruction: check each finding against the code and decide for yourselves.

**Coverage.** I read every production file of the seven folders and `check.ts` (about 30k lines), and
the tests inside those folders. Of the tests beside `check.ts`, I read about the first half
(`broken-programs` to `numeric-constants`); `order*`, `patterns`, `revision*` and `values` are unread.
I ran `tsm unused`, a clone detector (jscpd, 45 tokens) and `rg`. I ran no tests and changed no code.

**Baseline.** The area is in good shape. The clone detector found no cloned production block, only 10
test fragments of 6 to 9 lines. No diagnostic template is unused, and `tsm unused` lists only exported
types plus two functions outside the area. What is left is structural.

**LOC figures are estimates** from counting the lines named, less what replaces them, comments
included. None was measured by making the change. The findings total about 750 lines.

## Findings, by net LOC

### 1. Per-node records: a class, an interface and a fact lambda around each table (~300)

**Principle:** deep modules (shallow wrappers), no double standards.

**Where:** `contexts/body/unit-records.ts`, `wiring/body/body-records.ts`,
`wiring/body/facts/{body-facts,recorded-body}.ts`, and the unit classes `CollectionForms`,
`Iterations`, `CheckedPatterns`, `FieldReads`, `StructLiterals`, `CallRecords`, `FlowDecisions` and
`VariableScope`.

**Evidence.** A body keeps records of its nodes in two ways:

- `bodyRecords(passes)` declares nine as one-line tables: `givenFields: passes.table<…>(…)`.
- Some twenty more are each a private `PassTable` in a unit class, with a setter and a getter that only
  forward, an interface in `unit-records.ts` repeating both, and an entry in `body-facts.ts`.

`FieldReads` is the whole pattern: `set(r, read) { this.#reads.set(r, read) }` and
`of(r, pass) { return this.#reads.get(r, pass) }`, over `FieldReadRecord { set; of }`. In
`body-facts.ts`, 31 entries spend five or six lines on `at: ({ units }, pass) => (x) => units.y.of(x, pass)`.
`PassTable.at(pass).get` already is that function.

A second split sits inside this one. `BodyChecker.#keep` calls itself "the one way a record holding
what a scope settles later is written, so no table or unit holds the scope's handler". `VariableScope`
and `Iterations` take that handler in their constructors all the same. So each needs a `.recorded`
view without it (`VariableRecords`, `IterationsRecorded`), `VariableScope` forwards six methods to its
view, and `unitsRecorded` copies 16 units by name to swap those two.

**One home:** `bodyRecords`, moved to `contexts/body/` so constructs can name its type. It holds every
table; constructs write through `#keep` or `set`. A fact's `at` becomes a one-line `fromTable(…)`.
Classes keep only behaviour: `FlowDecisions.testJoined`, `ValueCalls.localUses`, `OptionalChains.target`,
the frames of `FunctionScopes`, `VariableScope`'s passings and warnings.

**Risk:** medium. It is mechanical but wide (17 files import `unit-records.ts`). Keep three defaults:
`CollectionForms.of`'s `'array' | 'map'`, `candidatesAt`'s `[]`, and `targetsOf`/`assignedOf`'s `[]`.
A checked body must still hold nothing that reaches the checker (`revision-lifetimes.test.ts`).

### 2. The same small test helpers, written per file (~110)

**Principle:** DRY.

**Evidence:**

- **Messages of a program.** `messagesOf` is defined in 9 checker test files, three of them in this area
  (`open-locals.test.ts`, `call-messages.test.ts`, `constraint-scope/index.test.ts`). `check.test-kit.ts`
  already exports `reportedMessages`.
- **A function found by name.** `item.kind === 'FunctionDeclaration' && item.name.text === …` is in 10
  test or test-kit files. `resolved-call.test.ts` and `witness-closing.test.ts` also share the next
  step, the one call its body makes. `decisions.test.ts` rebuilds what `checkedSubject` in
  `rules/flow/build/flow.test-kit.ts` gives.
- **A generic body instantiated.** `instantiation.test.ts` repeats program, checker, tree, declaration,
  body and `instantiated(substitutionFor(…))` in five tests.
- **A denotation's declaring node.** `denotations.test.ts` has the same expression four times, and the
  `at(name, nth)` helper once per `describe`.

**One home:** `check.test-kit.ts` (`functionNamed`, `callMadeBy`, `instantiatedBody`) and
`lookup.test-kit.ts` (`described`, `declaringNodeAt`).

**Risk:** low.

### 3. `ProgramChecker` forwards by hand what its units answer (~90)

**Principle:** deep modules, no double standards.

**Where:** `wiring/program/program-checker.ts`, `contexts/context.ts`.

**Evidence.** 44 members only call a unit: `variantsOf = (type) => this.#layouts.variantsOf(type)`,
`checkNoted(module) { this.#notedChecks.checkNoted(module) }`. The same class already has the shorter
way: `programDisposals`, `programKinds`, `programFlows` and `standardNames` return the query functions,
and the constructor assigns them by destructuring. `CheckerContext` also redeclares `fitOf` and
`fitValue`, which it inherits unchanged from `Checker`.

**One home:** each unit gives its queries as a `Pick<CheckerContext, …>`, taken the one way.

**Risk:** medium. The arrows are lazy because units read each other before all are built, so the order in
the constructor matters.

### 4. Three shapes for "a call to make", and two recorders (~75)

**Principle:** no double standards (one shape per concept, converters owned on both sides).

**Where:** `resolution/applying/{applied-call,implicit}.ts`, `resolution/calls/resolve/index.ts`.

**Evidence:**

- `CallApplication`, `CallRequest` and `ImplicitRequest` each carry candidates, arguments, expected
  type, node and name. `applicationOf` and `applyImplicitCall` convert the last two into the first.
- `WrittenArgument` differs from `CallArgument` by holding its name as an `Identifier`, not a `string`.
  `appliedArgumentOf` converts, and `viewedBy` must therefore return each argument list twice.
- `recordChosen` and `recordImplicitCall` both run `judgedCall`, record, then `fillCalleeContext`.
  `recordChosen` already has the implicit branch: `role === undefined ? calls.record : implicit.record`.

**One home:** `CallApplication` with an optional `role` and `receiver`, arguments keeping their name's
node, and one `recordCall` in `applying/`.

**Risk:** medium. An implicit call captures its context's providers after choosing and a written one
before; that difference is deliberate and stays.

### 5. `BodyLocals` wraps an `OpenLocals` that may not exist (~55)

**Principle:** step back (delete the case), deep modules.

**Where:** `wiring/body/scopes/{body-locals,open-locals,body-scopes}.ts`, `constraint-scope/index.ts`.

**Evidence.** `OpenLocals` is made only once a local is left open. Every reader then handles
`undefined`: `this.#locals?.holds(type) === true`, `this.#locals?.settle() ?? new Map()`,
`locals?.asLender`, `this.#locals()?.held() ?? new Set()`. `BodyLocals` is mostly those guards, plus the
initializer being declared. An `OpenLocals` holding nothing would answer each the same way.

**One home:** `OpenLocals`, made with the body, also holding `declaringLocal`.

**Risk:** medium. `asLender` must stay `undefined` while nothing is held, or every scope would start by
copying an empty system. Check the cost of making one `Inference` per body.

### 6. `choose` restates `Given` field by field (~45)

**Principle:** DRY.

**Where:** `resolution/choosing/choice.ts`, `binding/applicability.ts`.

**Evidence.** `choose` declares an option type repeating eight of `Given`'s fields with their comments,
destructures them, and passes each on under the same name. `chooseAsValue` does so for three more.
Callers name the type as `Parameters<typeof choose>[3]`, in three places, for want of an exported one.

**One home:** `Omit<Given, 'binder' | 'callArguments'>`, exported, and spread.

**Risk:** low.

### 7. Three requirement kinds with one shape (~35, double standard)

**Principle:** DRY, no double standards.

**Where:** `surface/calls/call-requirements.ts`, `surface/calls/witness-closing/index.ts`,
`wiring/body/facts/settling.ts`.

**Evidence.** `MembersRequirement`, `ComputedRequirement` and `KeyedRequirement` are all
`{ kind, on, through, member }`. `closedInside` substitutes `on` and `through` in two branches that
differ only in how a witness is sought, and lowering treats `computed` and `keyed` as one.

**One home:** one `ThroughRequirement` interface whose `kind` is the three-way union, and one
substitution of it.

**Question, not a confirmed bug:** `settledCall` substitutes `on` and `through` for `computed` and
`keyed`, but returns a `members` origin unchanged. If a union's type can hold a local's open variable
when the call is recorded, that origin keeps it. A test should decide.

**Risk:** low.

### 8. A witness search's goals and getter path, written side by side (~30)

**Principle:** DRY.

**Where:** `resolution/conformance/conformance.ts`, `witnesses/{meetings,witness-contexts}.ts`.

**Evidence:**

- `getterWitness` and `witnessOf` run the same steps: the depth bound, `candidateBoundGoals`, a choice,
  `witnessChosen`. They differ in the choice, and `witnessOf` then asks `witnessMisfit`.
- `searchGoalsAt` and `candidateBoundGoals` build the same four-field `ArgumentGoals`.
- `misfitReport` words a 5101 as `lacks` does, by a copy of its last lines, and leaves out the `subject`
  that `lacks` attaches for hints.

**Risk:** low to medium. Search modes and depth differ between the two goal builders on purpose.

### 9. Small duplicates, each with an obvious home (~50 together)

- **A candidate's signature.** `signatureOf(checker, declaration, requirement?.substitution)` is written
  five times (`keyed-indexes.ts` three times, `receivers.ts`, `own-choice.ts`) beside
  `candidateSignature`, which also passes `inferred`. Check that adding `inferred` changes nothing there.
- **Keyed indexes.** `keyedIndexes` and `keyedWrites` differ in an operator name and a predicate.
  `metSelfInference` repeats `selfTaking`'s judgment.
- **A flow's block.** `flow.blocks[b] ?? unreachable('No block …')` is written eight times across
  `surface/flow`, `rules/flow` and `lowering/flow`, three of them as a local function. Home:
  `flow-graph.ts`.
- **A parameter's denotation.** `parameterNamed` (`denotations/index.ts`) and `keptParameterDenotations`
  (`key-denotations.ts`) build it with the same lines.
- **Two instances compared.** `sameCode`'s `named` case and `sameOwner`'s `defaults` case in
  `constant-form.ts`.

**Risk:** low.

## Looked at and left alone

- **`exactly` (`meets/relations.ts`) and `collect` (`meets/inclusion.ts`)** walk types through the same
  sequence of cases. One walk by variance may be possible, but one binds with backtracking and the other
  collects bounds first. I did not establish that they agree, so I claim nothing.
- **`sameForm` and `formSemantics`** are two equalities on purpose: emitted alike, and `==`.
- **`joinedFacts` and `listedFacts`** mirror the facts table by name, but the compiler holds them to it.
- **SPEC:** I found no reduction by changing the spec that I could support.

## Correctness, seen on the way

- `conformance.test.ts` expects
  `expect.stringContaining('Point') && expect.stringContaining('Stringable')`. `&&` gives the second
  operand, so `'Point'` is never checked.
- Comments describing nothing: a docstring for a removed member in `body-context.ts` ("Records the
  literal the indented value…"), one above `Lender` in `settle-now.ts`, one above `ExplainedCall` in
  `explanations.ts`, one in `cut-names.sweep.test.ts` ("`text` parsed as module…"), and the last comment
  in each of `conformance.test.ts` and `bounded-witnesses.test.ts`.

## Root causes

1. **A unit per concern became a class per table.** "A feature adds a unit, not methods on the context"
   is sound for behaviour. Applied to plain records, it costs a class, an interface and a fact lambda
   each. Records are data and want one declaration (1).
2. **Contracts restate their one implementer.** `contexts/` keeps layers apart by interfaces, each with a
   single class behind it, both documented. The layering is worth keeping; the second copy of thin
   members is not (1, 3, 5).
3. **Laziness is handled by whoever reads.** "Not made yet" shows as `?.` and `?? new Map()` in callers,
   and as arrows in the checker, rather than inside the unit that is lazy (3, 5).
4. **Written and language-made calls were unified at the bottom only.** Choosing and completing are
   shared, but the request and the recording kept both histories (4).
5. **Test kits aren't searched first.** The kits hold most of what is needed, yet helpers are rewritten
   beside each test (2).

**Suggested order:** 6, 7 and 9 (low risk), then 1, which clears the way for 3; 4 and 5 each as a change
of its own.

## Seen elsewhere

- `rules/disposal/must-use.ts` `heldType` and `types/fitting/fit/conversions/conversion.ts` `madeValueOf`
  are exported but, by `tsm unused`, used in no other production file.
- `constructs/expressions/access/optionals.ts` keeps `#carried` beside `#links`, whose `ChainLink` holds
  the same `carried`.
- `x => checker.fitOf(a, b) !== undefined` is written some 15 times across the checker; a `fits` on the
  checker would name it.
