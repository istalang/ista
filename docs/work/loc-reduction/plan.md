---
description: plan for loc-reduction — sixteen phases in four waves removing duplicated mechanisms across the toolchain; process, per-phase scope, gates and acceptance — read before forking or examining a loc-reduction phase
owner: tech-lead
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [plan, refactor, dry, loc]
---

# LOC reduction — plan

Target shape and decisions: `design.md`. Evidence: `research/<area>.md`, cited below as
`area #n`. Expected net: about 6.5k lines from the audits and 1.5–2k from the carried-over checker
reductions, to be re-measured.

## Process

**Start:** after `todo-backlog` is merged to main; the task branch is then rebased on it and this
plan's numbers re-checked.

**Waves.** Phases in a wave run in parallel, each in its own worktree; they share no folder.

| Wave | Phases |
|---|---|
| 1 | P1 exhaustive defaults, P2 shared test kits (repo-wide, so they land before anything else) |
| 2 | P3 scanner, P5 editor, P6 backend, P7 runtime, P8 checker records, P9 checker types, P10 checker rules |
| 3 | P4 frontend repeats (after P3), P11 resolution and constructs (after P8), P15a spike (after P9) |
| 4 | P12, P13, P14, then P15: the carried-over checker reductions |

**Every phase, first step:** re-validate each finding on its base (the audits predate
`todo-backlog`), and record in its report which were dropped and why.

**Every phase, report:** production and test LOC of its folders before and after, per item.

**Verification:**

- **Reviewer:** a cold reviewer on every phase.
- **QA:** P3, P4 (trait fields), P7 (std operators), P9 (unifier), P12, P14, P15: they change the
  spec or reach the runtime. The others change no behaviour and are held by the existing suites.
- **Checks:** a phase runs typecheck, lint, knip, cohesion and the quick tier of its folders. The
  lead runs `npm run verify` before each phase merge.
- **Merge review:** mandatory, since phases run in parallel.
- **Tracker:** the lead removes the closed rows at each phase merge (design.md § Tracker rows).

**Gates, every phase:** design.md § Invariants. An item that breaks one is dropped and reported,
and the rest of the phase ships.

## P1 · Exhaustive defaults, one spelling

design.md § Decisions, "Exhaustive default". `runtime-and-apps #1`, `checker-constructs #2`.
- One `tsm grep` rewrite over `src/`; no hand edits beyond what the rewrite can't reach.
- No five-line `never` block is left (a grep in the report shows zero); the one-way rule is in
  `docs/reuse/structures-and-invariants.md`.
- One commit, nothing else in it, so later phases rebase over it cleanly.

## P2 · Shared test kits

design.md § Decisions, "Test kits". `cross-cutting #1–#6, #8, #9`,
`checker-resolution-wiring #2`, `runtime-and-apps #4, #5`, `backend #9`, `editor #4, #7`; Q70,
Q244, Q233.
- Each helper has one home in a `*.test-kit.ts` and one line in `docs/reuse/testing.md`; every
  hand-written copy the reports list calls it.
- `nodesReachedFrom` replaces the hand-written reachability loops (`cross-cutting #1`,
  `runtime-and-apps #9`), production code included.
- `conformance.test.ts` asserts both matchers (design.md § Bugs).
- No test is deleted here; removing redundant tests belongs to the area phases.

## P3 · Scanner decides regex or division

design.md § Spec changes, row 1. `frontend #1`; Q153.
- The spec states the lexical rule; the parser's slash probing, rewind, template caching and
  recovery re-reads are deleted; the formatter asks the scanner's query.
- A sweep test holds the rule to today's reading at every slash of the corpus, the std, the
  examples and the docs; each spelling that changes is listed in the report with its fix.
- QA probes hostile spellings: slashes after `>`, `)`, `]`, `}`, keywords, in templates and in
  broken code.

## P4 · Frontend repeats

`frontend #2–#7`. Spec change: design.md § Spec changes, row 2 (`frontend #5`).
- **Gate on `frontend #2`** (indented value built directly, medium–high risk): it ships only if
  the parser's and formatter's suites and the sweeps pass with no expectation edited; else it is
  dropped and the rest ships.
- A formatter or parser test is removed only when the report names the test that still covers its
  case.

## P5 · Editor

`editor #1–#3, #5, #6, #8` and its small double standards; Q132, Q170.
- The two kind-list bugs get failing tests first, then the lists derive from the syntax tables.
- `research/editor-patches/` are a start, applied in the order given-as-value, scenarios,
  literal-field. The scenarios patch drops the per-scenario place check: keep one test that every
  scenario's place is the one its snippet implies.
- **Gate on `editor #3`:** the literal-field reader ships only with its two differing edge cases
  resolved to today's behaviour.
- Signature help binds through `resolution/choosing/binding.ts`; `writtenParameter` is deleted.
- The slow tier of `src/editor` passes with no expectation edited.

## P6 · Backend and validation by the schema walk

design.md § Decisions, "References in a Definition". `backend #1–#8, #10, #11`; Q81, Q237, Q231,
Q232, Q238, Q243.
- First commit: failing tests for each out-of-range reference validation lets through today.
- `validation/references.ts`'s hand list is deleted; `operandsOf` reads the walk and the effects
  table.
- No Definition byte changes: the release-size and golden tests pass untouched.
- Not taken: dropping the std lowering cache (`backend`, "Measured, and not recommended").

## P7 · Runtime and apps

`runtime-and-apps #2, #3, #6–#8, #10–#13`; Q60/Q155, Q235, Q236. Spec change: design.md § Spec
changes, row 4.
- The package schema codec is one field table read in both directions; snapshot translation reads
  the schema walk (after P6's walk change if it needs it: then it rebases on P6).
- No persisted format changes: every snapshot and package fixture decodes and re-encodes to the
  same bytes.
- The operator pair is written in `.ista`; QA runs each mixed operator both ways.

## P8 · Checker body records

design.md § Decisions, "Per-node records". `checker-resolution-wiring #1, #3, #5`,
`checker-constructs #1`.
- One `bodyRecords` per body; the per-table classes, interfaces and fact lambdas are deleted;
  `ProgramChecker`'s hand-written forwarders go.
- `architecture.md` is amended in the same commit.
- The checker bench does not regress.

## P9 · Checker types

`checker-types #1–#8`; Q219. Spec change: design.md § Spec changes, row 3.
- **Gate on `#1`** (value kinds through `walkedKindsOf`): bench before and after (B71); dropped
  if slower.
- The unifier: the report lists every program the two unifiers read differently before one is
  deleted; QA examines that list against the spec.

## P10 · Checker rules

`checker-rules #2–#5`, `cross-cutting #7`; Q127, Q256.
- This area moved most under `todo-backlog`: the phase re-audits it first and plans from what it
  finds, with the report's items as leads.
- Language-level tests of `rules/copies` move to `test/conformance/` under their spec section,
  with no case lost (the report maps each).
- Not taken: `checker-rules #1` (design.md § Spec changes), and removing lazy separation.

## P11 · Checker resolution and constructs

`checker-resolution-wiring #4, #6–#9`, `checker-constructs #3–#6`; Q140, Q245.
- One call request shape, with the trailing lambda apart from the arguments; `choose` takes a
  `Given`.
- A callee's name for reports has one home.

## P12 · Constructs through desugaring

`research/checker-reductions-design.md` § The desugaring contract, reductions 1–3; Q141.
- The contract change is the first commit, alone, with every suite green.
- QA exercises `?.`, `?->`, `?.[`, `?.(`, `??`, `!` over chains, and comprehensions, at run time.
- **Gate on reduction 2:** dropped if the element type decided by uses disagrees with today's on
  any test.

## P13 · Conditions, witnesses and lifetime defaults

Reductions 4–6 of the same design.

## P14 · Function aliases as forwarding functions

Reduction 8, with its deletion list. Waits on the human's answer on async aliases (design.md
§ Checker reductions carried over).

## P15a · Spike: trait variance through witness fitting

Read-only; answers go or no-go for reduction 7 with the failing cases listed.

## P15 · Trait instantiations met through witness fitting

Reduction 7, only on P15a's go.
