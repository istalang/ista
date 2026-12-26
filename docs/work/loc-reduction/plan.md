---
description: plan for loc-reduction — twenty phases in five waves removing duplicated mechanisms across the toolchain, cut by mechanism with one owner each; process, per-phase scope, gates and acceptance — read before forking or examining a loc-reduction phase
owner: tech-lead
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [plan, refactor, dry, loc]
---

# LOC reduction — plan

Target shape and decisions: `design.md`. Evidence: `research/<area>.md`, cited below as
`area #n`. Expected net: about 6k lines from the audits and 1.5–2k from the carried-over checker
reductions, to be re-measured.

## Process

**Start:** after `todo-backlog` is merged to main. The lead then rebases the task branch, and
re-checks every wave edge and file owner below against the new tree, once, before any fork.

**Cut by mechanism.** A mechanism has one owning phase, across folders; a phase leaves alone what
another owns (design.md § Ownership of shared files). Deletions run before the refactors around
the code they delete.

| Wave | Phases |
|---|---|
| 1 | P1 exhaustive defaults, P2 test kits; then P3 trait fields (after P1) |
| 2 | P8 lifetime defaults, P9 spike, P10 references, P11 runtime (these need only wave 1's P1 and P2); P4 scanner, P5 aliases, P6 desugaring, P7 conditions and witnesses (after P3) |
| 3 | P12 frontend repeats, P13 editor, P15 body records, P17 snapshot translation |
| 4 | P16 checker rules, P18 checker types |
| 5 | P19 resolution and constructs (after P18), then P20 indented values |

Phases of a wave run in parallel, each in its own worktree; `task.yaml` holds the exact edges.

**Every phase, first step:** re-validate each finding on its base (the audits predate
`todo-backlog`), and record in its report which were dropped and why.

**Every phase, report:** production and test LOC of its folders before and after, per item.

**Verification:**

- **Reviewer:** a cold reviewer on every phase.
- **QA:** P3, P4, P5, P6, P10, P11, P13, P18, P20: they change the spec, reach the runtime,
  change what is refused at load, or fix visible behaviour.
- **No QA:** P1, P2, P12, P15, P16, P17, P19 change no behaviour. P7 is covered by
  `types/conditions/**`, `resolution/**` and `test/computed/**`, which assert diagnostics on the
  cases touched, and changes no lowering. P8 is covered by `rules/lifetimes/**`,
  `rules/copies/**`, the corpus and the examples, and changes no lowering.
- **Checks:** a phase runs typecheck, lint, knip, cohesion and the quick-tier tests of what it
  changed, never the whole quick tier and never `npm run verify` (the human, 2026-12-25: verify
  is heavy and runs as seldom as possible). A phase merges on its reviewer's approval and those
  checks.
- **Merge review:** mandatory, since phases run in parallel.
- **Release:** incremental (the human, 2026-12-25), once a wave. When a wave's phases are merged,
  the lead runs `npm run verify` once on the task branch and, green, `herd task release` puts it
  on main; no waiting for the whole task. No other full verify runs.
- **Tracker:** the lead removes the closed rows at each phase merge (design.md § Tracker rows).

**Gates, every phase:** design.md § Invariants and § What may move. An item that breaks one is
dropped and reported, and the rest of the phase ships.

## P1 · Exhaustive defaults, one spelling

design.md § Decisions, "Exhaustive default". `runtime-and-apps #1`, `checker-constructs #2`.
- One `tsm grep` rewrite over `src/`, in one commit with nothing else in it.
- No five-line `never` block is left but the four that use the variable in a message
  (`calls.ts`, `instruction.ts`, `encoder.ts`, `decoder.ts`); the report's grep shows it.
- The one-way rule is in `docs/reuse/structures-and-invariants.md`.

## P2 · Shared test kits and the reachability generator

design.md § Decisions, "Test kits". `cross-cutting #1–#6, #8`, `checker-resolution-wiring #2`,
`runtime-and-apps #4, #5, #9`, `backend #9`, `editor #4, #7`; Q70, Q233, Q244.
- Each helper has one home in a `*.test-kit.ts` and one line in `docs/reuse/testing.md`; every
  hand-written copy the reports list calls it.
- The only production change: `nodesReachedFrom` (`reachable.ts`) replaces the hand-written
  reachability loops, `reachedAliases` included.
- `conformance.test.ts` asserts both matchers (design.md § Bugs).
- Not here: the flow lookups of `cross-cutting #9` (P16), and deleting redundant tests (the area
  phases).

## P3 · Trait fields are getter requirements

design.md § Spec changes 2. `frontend #5`.
- Lands alone, before wave 2: it reaches the parser, checker types, denotations and the editor's
  kind lists, which wave 2 and later phases own.
- QA: every trait in the std, the corpus and the examples reads the same.

## P4 · Scanner decides regex or division

design.md § Spec changes 1. `frontend #1`; Q153, P61.
- The spec states the whole rule, both halves; the parser's slash probing, rewind, template
  caching and recovery re-reads are deleted; the formatter asks the scanner's rule.
- A sweep test holds the rule to today's reading at every slash of the corpus, the std, the
  examples and the docs. The four changed spellings each get a test; any other spelling that
  changes, TypeScript test strings included, is listed in the report.
- QA probes hostile spellings: slashes after `>`, `)`, `]`, `}`, keywords, first on a line, in
  templates and in broken code.

## P5 · Function aliases as forwarding functions

`research/checker-reductions-design.md` reduction 8, with its deletion list.
- Async aliases forward too (decided; design.md § Checker reductions carried over). The report
  measures a call of `futures.every` before and after.
- `alias-rewrites/` and its checker and editor branches are deleted.

## P6 · Constructs through desugaring

Same design, § The desugaring contract and reductions 1–3; Q141.
- The contract change is the first commit, alone, with every suite green.
- QA exercises `?.`, `?->`, `?.[`, `?.(`, `??`, `!` over chains, and comprehensions, at run time.
- **Gate on reduction 2:** dropped if the element type decided by uses disagrees with today's on
  any test.

**Answer (2026-12-25): not taken** (`reports/p6.md`; the human's ruling). Desugared cores change
Definition bytes or what a wrong program reports, and a comprehension runs slower. Reductions 1–3
and the contract change are dropped; `constructs/desugaring/` stands as on the base. Q141 was
closed by the base. P21 takes the one inconsistency the probes found.

## P7 · Conditions and witnesses through existing rules

Same design, reductions 4 and 5.

**Answer (2026-12-25): not taken** (`reports/p7.md`). Owner exactness is the rule union-cover
witnesses lift, and a nested condition is already an `infer`-like key; neither is retried by P18
or P19.

## P8 · Lifetime defaults through the call path

Same design, reduction 6.

## P9 · Spike: trait variance through witness fitting

Read-only; answers go or no-go for reduction 7, with the failing cases listed.

**Answer (2026-12-25): no-go** (`reports/p9.md`). P14, trait instantiations met through witness
fitting, is closed and removed; P18 no longer waits on it.

## P10 · Definition references by the schema walk

design.md § Decisions, "References in a Definition". `backend #1–#8, #10, #11`; Q81, Q237, Q231,
Q232, Q238, Q243.
- First commit: failing tests for each out-of-range reference validation lets through today.
- `validation/references.ts`'s hand list is deleted; validation's own value walk and `ownIssues`'
  closure and handle rules stay; `references.test.ts` passes with no message edited.
- The walk gains the `object` and `value` leaf kinds and `objectId`'s own schema, with tests, for
  P17.
- No Definition byte changes: the release-size and golden tests pass untouched.
- QA loads hostile Definitions: each reference kind out of range, and values nested to the depth
  today's validation accepts.
- Not taken: dropping the std lowering cache.

## P11 · Runtime and apps

`runtime-and-apps #2, #6–#8, #10–#13`; Q60/Q155, Q235, Q236. Spec change: design.md § Spec
changes 4.
- The package schema codec is one field table read in both directions; every package fixture
  decodes and re-encodes to the same bytes.
- **Gate on the operator pair:** written in `.ista`; dropped if a 5003 message or the release
  size moves. QA runs each mixed operator both ways, on `Decimal`, `Float` and a user type.

## P12 · Frontend repeats

`frontend #3, #4, #6, #7` (not `#2` nor `#4`'s `parseBlockValue` row: P20; not `#5`: P3).
- A formatter or parser test is removed only when the report names the test that still covers its
  case.

## P13 · Editor

`editor #1–#3, #5, #6, #8` and its small double standards; Q132, Q170. design.md § Decisions,
"Argument binding" and "Completion scenarios".
- The two kind-list bugs get failing tests first, then the lists derive from the syntax tables.
- `research/editor-patches/` are a start (order: given-as-value, scenarios, literal-field); the
  scenarios patch is cut back to keep `place`.
- **Gate on `editor #3`:** the literal-field reader ships only with its two differing edge cases
  resolved to today's behaviour.
- `bindWrittenSoFar` returns its partial binding beside a failure; then `writtenParameter` is
  deleted. A test holds the parameter marked in each failing call.
- The slow tier of `src/editor` passes with no expectation edited.

## P15 · Checker body records

design.md § Decisions, "Per-node records". `checker-resolution-wiring #1, #3, #5`,
`checker-constructs #1`, `checker-types #7` (`Joining`, since it changes `fitOf`/`fitValue`).
- One `bodyRecords` per body; the per-table classes, interfaces and fact lambdas are deleted;
  `ProgramChecker`'s hand-written forwarders go.
- `architecture.md` is amended in the same commit.
- The checker bench does not regress.

## P16 · Checker rules

`checker-rules #2–#5`, the flow lookups of `cross-cutting #9` and `checker-resolution-wiring #9`;
Q127, Q256. design.md § Decisions, "Flow lookups".
- This area moved most under `todo-backlog`: the phase re-audits it first and plans from what it
  finds, with the report's items as leads.
- Language-level tests of `rules/copies` move to `test/conformance/` under their spec section,
  with no case lost (the report maps each).
- Not taken: `checker-rules #1`, removing lazy separation, `cross-cutting #7`.

## P17 · Snapshot translation by the schema walk

`runtime-and-apps #3`, over P10's leaf kinds.
- No persisted format changes: every snapshot fixture translates to the same bytes.
- What means more stays by hand: `execution`, a shared cell, context constants.

## P18 · Checker types

`checker-types #1–#6, #8`; Q219. Spec change: design.md § Spec changes 3. Owns
`resolution/meets/`.
- **Gate on `#1`** (value kinds through `walkedKindsOf`): bench before and after (B71); dropped
  if slower.
- The unifier follows the design's table; the report lists every test and corpus program that
  reads differently, and QA examines that list against the spec.
- **B936 (the human, 2026-12-25): §8.3 stands.** A trait parameter no requirement names is
  covariant where a trait type is met or converted too, as a struct holding it already converts:
  `any(Tag<Int>)` into `any(Tag<String>)` is refused, into `any(Tag<Int?>)` accepted. A failing
  conformance test first.

## P19 · Checker resolution and constructs

`checker-resolution-wiring #4, #6–#8`, `checker-constructs #3–#6` (less what P2 and P16 own);
Q140, Q245.
- One call request shape, with the trailing lambda apart from the arguments; `choose` takes a
  `Given`.
- A callee's name for reports has one home.
- `settledCall` is probed with a `members` requirement; fixed with a failing test first, or
  filed.

## P20 · Indented values are the literals they write

`frontend #2`. Last: it deletes a sugar entry of P6's contract and the node P13's literal-field
reader matches.
- Tree dumps may change by node name only (design.md § What may move).
- **Gate:** diagnostics, formatted text and Definitions are unchanged over the suites and sweeps;
  else dropped. QA runs the docs' and examples' indented values.

## P21 · `??` joins its sides as a `match` joins its arms

Decided by the human (2026-12-25). `a ?? b`, an `Int?` and a `String`, into `Int | String` is
refused (5001) where `match a: case None: b case t: t` is accepted. `??` takes the join the
`match` takes, by the rule `match` already has (no second join); every report `??` makes today on
a wrong program keeps its code, span and wording, 5406 included.
- A conformance test under the spec section stating `??`, and the spec's sentence if it says
  otherwise.
- Lands before P15, which refactors the body records around it.

## P22 · Minimum Node and the project test kit

Decided by the human (2026-12-25).
- `tempProject` leaves `src/project/project.test-kit.ts` for `test/`, since the website's tests
  import it; one kit, every importer updated.
- The minimum Node rises to the lowest release on which every suite passes with no workaround: its
  SQLite reads float literals right (B934) and `node:sqlite` prints no experimental warning. The
  report names the release and how it was found. `package.json` `engines`, README, AGENTS.md and
  the site's pages state it once each.
- With it `float_text` and its driver function go (B933's workaround), and B934 closes.

## P23 · A scope that fails to agree settles to the error type

Decided by the human (2026-12-25); tracker row B939. Producers left to a scope that fails to
agree (`match`, `if`, `??`) leave an unsettled type, `_`, which whatever reads it reports on again
(5100, 5002 "No 'sized' takes (_)", 5214 and 5060 on `_`). The result settles to the error type,
which later checks leave alone, so the report naming the side that disagrees stands alone.
- Failing conformance tests first, one per follow-up B939 lists, for `match` and for `??`.
- The report lists every test and conformance program whose reports move; each must lose only a
  follow-up on `_`, never the first report.
- With it B938's nested half is asked again; taken only if no fingerprint of a program accepted
  today moves.
- After P15, which refactors the body records around the scopes; P19 follows it in
  `constructs/agreement/`.


## P24 · Tracker rows: tests and tooling

Decided by the human (2026-12-26): the tracker's small rows that need no ruling are folded in.
Touches no production code P19 or P20 edits; runs beside them.
- P78: `test/documents.test.ts` is sliced as the sweeps are (`test/slices.ts`).
- Q263: `edit.bench.ts`'s 246-line case edits a call that stands, or derives the edit from the
  text.
- Q266: `npm run profile:check` loads; a test loads each `profile:*` entry.
- Q265: `demandsOf` refuses a case with any other error; the 20 cases are fixed.
- Q258: P9's `Two` and `Leaf`/`Tree` programs as conformance cases.
- Q233: `src/live`'s tests share `mainOf`, `sizeOf` and the minify options.
- Q261: `@types/node` on the 24 line.
- Q55: `docs/arch`'s stale citations fixed; it joins `npm run citations`.
- Q69: the lint's line rule counts as AGENTS' rule does (the rule only: a file it newly fails is
  listed as an exception with its reason, none is split here).

## P25 · Tracker rows: runtime, codegen, lowering, editor

Decided by the human (2026-12-26). No file under `compiler/checker/`, the scanner, the parser's
tables or the formatter; runs beside P19 and P20.
- Q259: `ista/live`'s `start` picks its fields.
- Q234: debug info goes through `literal`; `CompiledProgram`'s field names are tied to their type.
- Q230: a written instruction's label is a `{ kind: 'label' }` variant.
- Q229: a decoded snapshot's composites are built through `values/builders.ts`.
- B940: `X` of `X.Data` is highlighted as a type.
- B941: completion ranks a function for `confined fn`.
- B904: a stray `{ … }` after a one-line body keeps the binder's entities stable.

## P26 · Tracker rows: checker

Decided by the human (2026-12-26). After P19, which owns `resolution/` and `constructs/`; beside
P20. A failing conformance test first for each bug.
- Q249, Q250: reading a type or members records nothing for tools; the handler records.
- Q216: one outcome-codec lookup for the checker and lowering.
- B932: 5180's offered constant takes a free name.
- B945: `T: Tag<Int> & Tag<Int?>` meets `Tag<Int?>`.
- B942: tuple-literal branches that disagree report 5005.
- B931: a kept closure reading a parameter inside a template raises 5180.
- Q267: durable keys read the joined body; `checked-bodies.ts` is deleted. The keys change (the
  human, 2026-12-26: nothing built is in use, so no compatibility is owed).

**P24–P26, each row:** one that turns out bigger than half a day, or that moves behaviour beyond
its tracker row's text, is dropped back to the tracker with what was learned. QA on P25 and P26.

## P27 · Tracker rows: the checker's rules

Decided by the lead (2026-12-26) under the human's standing word: once the plan is done, take
further tracker rows (quality, correctness, performance) that need no ruling and no spec change.
A failing conformance test first for each bug.
- B947: no 5180 on a parameter nothing keeps.
- B929: a loop's item beside the collection spread into the same holder is kept twice (5232).
- Q268: every argument filling a rest parameter is read, by the lend rule and the copy demands.
- Q245: a callee with no name is named one way; a callable struct's failed call counts no
  receiver; 5308 names a member callee as written.
- B937: a top-level constant calling `some`, `every`, `any` or `all` with a named function has
  its value.

## P28 · Tracker rows: the checker's types

Decided by the lead (2026-12-26), as P27. A failing conformance test first for each bug.
- B935: a recursive trait's `any` type converts as a struct holding it does.
- B946: a trait object widened through variance lowers where a method's result nests the trait.
- B944: a generic body takes no `match` case its instantiation does not.
- P25: a type `match`'s place is read from its item, not the module's whole parent map (measured
  before and after, user CPU).

## P29 · Tracker rows: runtime and definition

Decided by the lead (2026-12-26), as P27. No file under `compiler/checker/`.
- Q155, Q60: the caches keyed by a value have one forget.
- Q77: `startLive` is `createRuntime` over a memory store, so a context's unheard panic is
  reported as the runtime reports it.
- Q260: the schema walk refuses a reference kind it has no translation for.
- Q62: natives say "maybe absent" one way, through one Ista helper.
- B912: register liveness on a function of thousands of registers (measured before and after).

## P30 · Tracker rows: editor

Decided by the lead (2026-12-26), as P27. After P20, which edits completion's literal reader.
- B26: semantic tokens ask the checker what a pattern's name names.
- P29 (the tracker's): references and rename skip std modules for a target that is not std, and
  compute ancestors once (measured before and after).
- Q170: a completion place carries the span being written.

**P27–P30, each row:** one that needs a ruling on the language, or turns out bigger than a day, is
dropped back to the tracker with what was learned; a row already fixed is pinned by a test and
closed. Reports stay readable (the human's rule). QA on every one.

## P31 · Tracker rows: calls and kept values

Decided by the lead (2026-12-26), as P27; the rows are bugs this task's phases found. A failing
conformance test first for each.
- B949: a function read out of an array parameter is a function input, so a lend to it is checked.
- B950: a callable struct's wrong call is reported against its own `op_call`.
- B951: a loop over a fresh spread of a collection already looped into the holder is kept twice.

## P32 · Tracker rows: traits, type matches, deep expressions

Decided by the lead (2026-12-26), as P27. A failing conformance test first for each.
- B952: a witness giving its own type where the trait gives an `any` of itself is checked as it
  runs.
- B953: a trait in a type `match` pattern's argument, on a subject holding a type parameter.
- B954: no 5007 on a requirement nesting an optional or union `any` of its own trait.
- B948: a 600-term `+` chain checks without overflowing the stack.

## P33 · Tracker rows: parser speed

Decided by the lead (2026-12-26), as P27. Each row is profiled again first (they date from
2026-11-06; the tracker's P25 turned out paid): one already paid closes with its measurement.
- P36: the cursor keeps the current token's raw view and line-break flag.
- P21: a clean parse does not walk bodies by reflection.
- Gate: tree dumps, diagnostics and formatted text unchanged over the corpus; user CPU before and
  after.

## P34 · Tracker rows: completion speed

Decided by the lead (2026-12-26), as P27. Profiled first.
- P19: a completion bench beside `edit.bench.ts`, with the breakdown.
- P15: detail and documentation behind `completionItem/resolve`.
- P16: `gives` only where a type is expected; insertion decided without the result where it can.
- P14: the placeholder parse takes the segment holding the cursor (tokens on the tree, a parser
  contract change, is left to its row).
- Gate: the items offered, their order and their edits unchanged over the scenarios.

## P35 · Tracker rows: guards

Decided by the lead (2026-12-26), as P27. Tests and checks only.
- Q114: corpus properties sweep every site with named exclusions, no random draw.
- Q108: a check fails on an exported name declared in more than one module, with its allow-list.
- Q116: only `types/type/answers.ts` reads an `Answer`'s kind or cause, held by a rule.
- Q121: its six files by the lint's count (AGENTS.md since P24); split what still fails, else
  closed.
- Q70: prelude service tests beside `prelude.ista`; packed assertions unpacked; `mainOutcome`
  the one main wrapper.

**P31–P35:** the rule of P27–P30 holds for each row.

## P36 · `esc` and `@HoldsAlive` told apart

Decided by the human (2026-12-26): the spec says explicitly that the two answer different
questions, and the std's annotation takes a two-word name saying which.
- Spec §6.1 (parameter words), §5.5 (annotations) and §16: `esc` is the copy analysis' word (the
  value may be held after the call, so the caller may need a `clone`; value types only; written by
  everyone, checked against the body); the annotation is the lifetimes analysis' claim (which
  handle parameter comes to hold which parameters, for cycles and disposal; any parameter, handles
  included; the std's only, trusted, standing for the body). Each section states the difference
  once and cites the other; the two examples that show they differ on purpose (`onAwait`'s `done`,
  a handle with no word; `resolve`'s `esc value` beside an empty claim) are in §5.5.
- `@Keeps` is renamed `@HoldsAlive` everywhere: `lifetimes.ista`, the std's 15 uses, the checker's
  well-known name, diagnostics, docs, the skill (`npm run skill-std`), the site.
- Q270: the conformance case pinning that a plain function parameter's result is judged by
  substitution at each call, and its sentence in §6.1.
- No behaviour moves; QA reads the spec text against proposal 25B.
