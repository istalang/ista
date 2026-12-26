---
description: P3's state at its second review round, for whoever continues it — what is built and measured, the reviewer's open findings, one crash found and not fixed, and what remains before the report; read before touching P3 again
owner: p3 implementer
status: active
applies_to: docs/work/compile-time-functions P3
last_verified: 2026-12-27
last_updated: 2026-12-27
tags: [handoff, compile-time, p3]
---

# P3 handoff

Branch `feat/compile-time-functions--p3`, worktree `.work/compile-time-functions--p3`. Task branch merged in once
(P7 included). Reviewer `volo` (r37): two rounds, both "changes required"; QA not started; no `reports/p3.md` yet.

## Built

- `rules/computation/` deleted. A constant's and an annotation's value is its whole expression run
  (`rules/computed-values/index.ts` `computedValue`; evaluator's one request `{ owner, checkedClean }`;
  `lowering/functions` `valueLowering`/`lowerValue`; `SideCall` is `call` (read as JSON) or `value`).
- Literal reader (`computed-values/literal-value.ts`, `literal-variants.ts`): literals, negated numbers, tuples,
  arrays, maps, struct literals with defaults, a union member, a lambda capturing nothing, an enum variant of
  literal arguments. Human approved the lambda and the variant additions. Property test reads each both ways.
- Annotations (`rules/annotations/index.ts`, `value.ts`): type and value are entries apart (`annotation types`,
  `annotation values`, `annotation values at instances`); `AnnotationQueries.valueAt(annotation, at?)` is the one
  reader; the toolchain picks its own by struct head (`#namedAt`). One naming its declaration's type parameters is
  literal (types mapped per instance) or computed per closed instantiation; 5914 where nothing closes it.
  `cyclicAt` is the one cycle answer of the three tables and reports 5961.
- An item's check is two entries: code (`declarations.ts`, `checkCode`) and its own annotations
  (`declaration-annotations.ts`), statements' annotations among the latter; a run asks only the first.
- A value whose run reaches a body being checked is a cycle: `ExpansionRun.reachesChecking`,
  `CheckedClean.reachedChecking`, reported by `computedValue` (`cycleOf`). `untilStoodIn` (value.ts) stops a run
  once an annotation entry stood in for itself.
- A gone declaration is a `GoneRead` in a replay (`program-inputs.ts` `declarationModuleOf.isThere`): fixed an
  order-dependent crash of the ORM library tests (reproduce without it:
  `npx vitest run --project quick examples/orm/library --no-file-parallelism`).
- Diagnostics: 5026, 5976, 5977 deleted (human approved); 5970-5973 reworded as a value's; 5909 is "names a
  variable of the function it stands in"; 5961 reworded.
- Human-approved criterion changes, all in plan.md on the task branch: 5026 deleted; a local function's annotation
  calling the enclosing function computes; lambda and variant read with no run. Pending with the human, lead said
  go on: reading a SIBLING annotation is no cycle, only a true self-read is.

## Measured (for reports/p3.md)

- Builds: `ista build` of `examples/orm/shop` (main.ista) and `hosted-app/ista/showcase` (app.ista), JavaScript and
  interface JSON, byte-identical to the task branch's build (after P7's merge) and, before that merge, to the base
  `023b1492ca`: shop.js `96f777ca…` / showcase.js `e56f2b1f…` on the merge.
- Manifest commands (`examples/hosted-app/uikit`, 15 interleaved rounds, wall median): `verify` 699 ms before P1f
  (`653be92653`), 690 with P3; `fmt --check` 940 / 935. Before the variant reader: +147 and +121 ms.
- 60 tables against one line (3 rounds, load 14): task branch 10.6 s (13.9 times), P3 10.3 s (13.0 times).
  All 120 constants run, one program each (180 calls before P3); 0 annotation values run.
- Annotation values that run over the 11 example packages and the std they load: 2 of 204
  (`test/examples/annotation-values-run.slow.test.ts`); 35 of 204 before the lambda was read.
- Workspace recheck, `examples/orm/shop`, 8 edits of `@DefaultValue{fn(): 0}`: median 442 and 459 ms, base 455 and 531.
- `const w = Wide{}` (240 defaulted fields): 4.09 times for 4 times the fields; the run form is 5.85 over the whole
  check because of the code generator's register names (debt filed, old).
- Net source: about 440 non-test lines fewer at the first review; not recounted since.
- Checks: whole quick tier twice (14,318 passed on the merge; its two failures fixed since); after the rework only
  src/compiler, conformance, src/cli, src/project, examples (10,577 passed). Slow: the four touched files.

## Open

1. **A crash found, not fixed.** `ista check` of
   `struct Worded { @JsonName{name: worded()} age: Int }` then
   `fn worded() using{} -> String: json.stringify(json.encode(Worded{age: 3}))` (struct first, an explicit
   `using{}`) throws "A context is an anonymous struct once instantiated" in `lowering/calls/contexts.ts`
   `contextOf`, while the value's ROOT flow is written, before any clean question is asked. Without `using{}`
   (reviewer's `q2.ista`) it is 5961 + 5114, no crash. Probe: scratchpad `p3/probes/w1.ista`. Likely fix: ask the
   clean check (or `untilStoodIn`) before the root is written, or make the root's own call go through `read`.
2. Reviewer round 2, done in the working tree and committed with this file: its 1 (`#instances` reports,
   `cyclicAt`), 2 (5961 in both orders; 5559/5114 beside it remain), 3 (`cycles.ts` deleted), 4 (docs in
   `context.ts`). Not yet sent back: run `herd recheck p3 --role reviewer` after fixing Open 1.
3. Then QA (`herd qa p3`), then `reports/p3.md` from "Measured", then send it to the lead.
4. Debt filed in debts.md: the code generator's shared register names are quadratic. Two debts ticked: the old
   `ista run` crash, the `Wide{}` literal.
5. For P11 (it edits the same files): an annotation's value is no `RunCode` of the expansion graph;
   `ExpansionRun` gained `reachesChecking`; `annotation-reads.ts` now tracks `annotation` reads too and computes
   per-instantiation values (`computeValues`); 'noted checks' has a cyclic stand-in.
