---
description: a reviewer's read of why compile-time-functions grew the compiler by 6,451 lines where it was meant to shrink it — problems solved twice, double standards, speed-only code, each with files, a unification and an estimate; read before planning any phase that pays the task's size down
owner: tech-lead
status: active
applies_to: src/compiler, src/codegen, src/cli/commands/side-runs
last_verified: 2026-12-27
last_updated: 2026-12-27
tags: [review, simplification, compile-time, dry]
---

# Simplification review: compile-time functions

```
REVIEW: merge (whole task, 5868d8dbd2..HEAD -- src, main's merge left out)
VERDICT: changes required, if "simplify the compiler" is still a goal of the task
```

A second witness, not an instruction. Every finding was read in the code named, but the line estimates are
judgement, and three of them (1, 2b, 3) need a spike before anyone commits to them. Validate each and decide
yourselves. Nothing was run; no code was edited; no debt was filed (P16 and P17 are editing `debts.md` in their
own worktrees, so the lead decides which of these become debts).

## The short answer

- The part of the task that was a simplification did simplify, by half of what the design promised: the value
  walk (−1,196) was replaced by `rules/computed-values/` (+531) and `rules/annotations/value.ts` (+186), about
  −480 where design.md says −950. The difference is the literal reader, 392 lines where 130 were designed.
- The rest of the growth is not rule 1. It is five other things built in the same task, three of which are
  second solutions to a problem the compiler already solves:
  1. a cache of lowered code across programs, beside the entries that already cache across revisions (+1,400);
  2. a static, whole-program prediction of what lowering will instantiate, beside lowering (+1,900);
  3. a third answer to "may this code run", beside two others (+250).
- Reachable net growth: **about 4,700** with what is safe and already moving, **about 3,500** if the two
  design questions below (1 and 2b) are answered the simpler way. It cannot go negative: see the last section.

## Findings, by lines removed

### 1. Each constant is its own program, so shared code is renumbered three times (−400 to −700; spike first)

**Both sides.**
- `foundation/structures/memo/entries/`: the revision's entries. Reads logged, results verified or replayed
  in the next revision, let go of with what read them.
- `lowering/tables/kept/` (1,445 lines, +972 by the task): `KeptEntries` layers, `KeptReuse`, `SnapshotLowering`,
  `LoweringReads`, `named-modules.ts`; `lowering/tables/requests.ts` (`TableRequests`, `CleanQuestion`);
  `lowering/checked-reading.ts` `recordedIn` / `RecordedClean`.
- `definition/run/written-functions.ts`, `codegen/written-functions.ts` (226 lines): a function's JavaScript with
  its table numbers cut out between control characters and filled in per program.
- `cli/commands/side-runs/slot-numbers.ts`, `protocol.ts`, `runner.ts` `slots`: a third numbering, of the
  written slots, across the worker's port, let go of through a `FinalizationRegistry`.

**Why one problem.** All of it exists because a constant's call is lowered into a Definition of its own, numbered
its own way (`lowerSideProgram`, "new tables for each call"; constants-profile.md F). So the same function entry
must be: found by key and renumbered in IR (`KeptEntries.#adopted`, `#toKeys`, `#fromKeys`), found by key and
renumbered in text (`writtenOnce`, `ProgramNumbers`), and found by number again in the worker (`SlotNumbers`).
And because taking an entry over skips its lowering, everything lowering did on the side is recorded and replayed
by hand: the table requests (`TableRequests.record` / `#adopted`), the clean questions (`ask` / `again`), the
checker reads (`LoweringReads.during` / `again`, a table whose `compute` is a closure handed in through its
context), the modules read first so a replay ends (`readModulesSpelled`), the versions per answer of an `any`
type's variants (`#readers`, `taken`, `answersAlike`), the checker's objects kept for what isn't kept (`made`).
That is a record-and-replay memo built beside the one in `memo/entries/`.

**Proposal.** design.md rejected F ("one program all of a check's runs share") for three reasons. Each is already
true of the snapshot's layer: a failure and fuel are a run's, not a program's (`runner.run` gives one end per
start); what an edit lets go of is the snapshot, which is exactly `SnapshotLowering`'s lifetime. So: one set of
side tables per snapshot, each value a new start in it; the runner keeps the functions it has written, by the
key number a Definition already names them by (`keyNumberOf`); a run is keyed by its start's closure. Then the
snapshot layer, its versions, `made`, the request and question replays, the cut-and-fill text and the slot
numbers have nothing to do. The std's layer (431 lines before the task) stays as it was. design.md itself says
E "is what F would load", and estimates F saves more time than D+E did (6 s against 7.6 s left).

**What it costs, honestly.** A run's key is today the hash of its Definition's bytes; with shared tables it is a
hash over the start's reachable entries, new code. An entry reading an `any` type's variants must still be
lowered again when the variants grow (today's `unsettled`). I could not verify either without building it.

**Speed-only verdict for what stands today:** measured (reports/p2.md): 60 tables 16.8 s → 11.5 s, 25,140
entries lowered → 2,459. It earns its lines against nothing; it does not earn them against F.

### 2. What lowering will instantiate, predicted a second time in the checker (P16 moving; −250 moving, −150 more, −740 on a ruling)

**Both sides.**
- Lowering: `values/members/holdings.ts` `heldVariants`, the type table's `any` variants, the instances it makes.
  Exact, by construction.
- Checker (P9, P11, +1,870): `expansion/held-members.ts` (362), `held-closure.ts` (262), `held-types.ts` (118),
  `noted-checks/chains/instance-chains.ts` (389), `left-conversions.ts` (165), `chain-edges.ts`,
  `written-arguments.ts`, `annotation-reads.ts` (149), `rules/reach/carried-witnesses.ts`,
  `unwritten-instantiations.ts`, `expansion/functions.ts` `run()` (+119).

**Why one problem.** `HeldTypes.#held` (which types each `any` type holds, moved on through reads) is the type
table's variants of that `any`, computed again over a closure of code run (`HeldClosure.add`), which is the
closure lowering walks. held-members.ts's banner says so: "Lowering knows both ... this gives the checker the
same conversions." The cause is older than the task (expansion/functions.ts: "A check lowers nothing, so it
would pass what a build refuses"), but the task is where its price went from one graph to seven files.

**a. Moving (P16).** The edge analysis goes (`#edgesOf`, `#witnessEdges`, `#subjectEdges`,
`#receiverArguments`, `written-arguments.ts`, `chain-edges.ts`, `Written`, `Link.edges`, `MadeConversion.edges`):
about −330, less the budget. Check that these go with it, since only the edges need them:
`DecidedConversion.written`, `RunConversion.written`, `Link.asking` / `members`, `MadeConversion.isUnwritten`
/ `via` and `reportsEndless` (one error with one message has one reporter), `HeldClosure.#endless`,
`Found.endless`, `HeldMembers.endlessIn`, `EndlessFound`.

**b. Follows from P16's ruling, not yet planned (−150).** "The budget is one rule for every way instances
multiply; `check` never passes what a build refuses for the budget." Then:
- `HeldMembers.placingRun` / `#reportedByRun` (45 lines) and `Expansion.run`'s `placed`/`judged`/`foundByCode`
  bookkeeping exist so a build "names the place a check does". A run that reports at the value put in, always,
  needs none of it: one rule for runs, the three-tier rule (`#reportedAt`) for a module's check alone.
- `#readsAnywhere`, `stdReads`, `patterned`, `patternsIn`, `mayNameAny` (about 100 lines) are a speed-only
  pre-filter with a hand-kept cache outside the entries (keyed by the std's first tree, compared by
  `sameItems`). What it buys is stated for one test file only (6.6 s of 16 s of `functions/clashes`); design.md
  gives 1.5% and 3.4% on the examples with it, nothing without it. It reads syntax to guess what
  `body.heldReads()` and `conversionsReadBy` already say. If the std's answer must be kept, it is an entry of
  the std's layer, not a module-level `WeakMap`.

**c. The question under it, the human's (−740 more).** After P16 a check walks instances under a budget, as
lowering does. The expansion graph (`expansion/functions.ts`, `function-edges.ts`, `open-requirement-calls.ts`,
about 660 lines, older than the task) then answers "does instantiating end" a second way beside the budget, and
`held-*` answers "what does a read out of an `any` find" a second way beside lowering. If a mistake only an
instantiation shows through a type test (`x is any(B)`) were reported where the instance is made (a build, a
constant's run, the budgeted walk), `held-members.ts`, `held-closure.ts`, `held-types.ts` and the `read` half
of `left-conversions.ts` go. design.md §7 rejected "judging at the test"; it did not weigh "judging at the
instance, by whoever makes it", which is what `CheckedClean` already does for every constant.

### 3. The literal reader is the value walk, kept at a third of its size (−200 to −300)

**Both sides.** `rules/computed-values/literal-value.ts` (280) and `literal-variants.ts` (112) against lowering
plus a run plus `side-programs/result-forms.ts`. A property test holds the two equal, which is the receipt of
two producers (design.md, "What holds", 9: "One producer of values").

**Why one problem.** It reads struct literals with declared defaults, variants bound through `call.binding`,
maps with replaced keys, fits and numeric conversions (`fitted`, `convertedBy`): each a rule lowering owns
(`functions/fits/`, `values/struct-values.ts`, `variant-values.ts`). The deleted walk "mirrored five of
lowering's conversions"; this mirrors three.

**What it buys, as measured.** spike-no-value-walk.md: "The reader saves nothing measurable on these" (`ista
check` of the shop and the showcase). reports/p3.md: variants and lambdas were added because a manifest cost
+147 ms without; and a 240-field literal run meets a quadratic in `codegen/registers/names.ts` (debt 9), which
the reader hides.

**Proposal.** Keep what must be read with no run for a reason of meaning, not speed: an annotation of a
fieldless struct (already in value.ts, no reader needed) and primitives. For the rest, either (i) cut to the
design's reader (literals, tuple, array, struct of them: drop `literal-variants.ts`, maps, lambdas, defaults in
declarations) and pay the manifest's cost once by keeping runs across commands under the key they already have
(`requestKey` is a content hash); or (ii) let lowering be the reader: lower the body, and where it is one
constant returned, read it through `resultForm` with no code written and no run. (ii) deletes both files; I did
not verify that lowering folds a literal struct to one constant.

### 4. "May this code run" has three answers (−120 to −180 in the task's code)

**Both sides.**
- `used-code/index.ts` `UsedCode` (`use`, `isMistaken`, `#beside`, its own `WalkedEntries`), for a build.
- `constants/checked-clean.ts` `ReachedMistakes` (`newNotesRead`, `checkNoted`, `any`), for a constant's own entry.
- `module-checks.ts` `holdsCleanCode`, the `clean code checks` table, for a result constants share (P14).

and the glue between the last two: `Asking`, `CheckedClean.shared` / `ownSoFar`, `RecordedClean.before` /
`sharing` / `settled` / `again`, the `unsettled` list, the `clean` map; and two wrappers of one shape in
`lowering/checked-reading.ts`, `cleanCodeOnly` and `usedCodeOnly`, each overriding `bodyOf`, `constantOf` and
`keys.declaration` to throw `LoweredMistake`.

**Why one problem.** Each asks, of an item lowering is about to name or read: is its code checked and free of
error. P14 made that an entry of the item. An entry is read for free the second time, by anyone, which is what
`ReachedMistakes` (take notes once), the `clean` map ("a question answered clean is clean") and the
before/after moments each rebuild by hand.

**Proposal.** The constant's own check asks `holdsCleanCode` per item too, plus its own entry's notes; then
`ReachedMistakes`, the own/shared split and `RecordedClean`'s three moments reduce to one function, and
`usedCodeOnly` is `cleanCodeOnly` over questions `UsedCode` answers. P14's reviewer already judged the narrower
answer sound on 19 probes. Speed-only verdict: `holdsCleanCode` earns (22.1% → 2.2% of what a field adds); the
`clean` map's "a fifth of checking many tables" was measured before P14 and not since.

### 5. P17 moving: `@CompileTime` as a fourth notion of reach (−400)

`rules/annotations/compile-time.ts` (228), `rules/reach/run-calls.ts` (54), `types/written/names/layout-names.ts`
(36), `bodies/computed-aliases/named.ts` (69), `surface/declared/computed-aliases.ts` `namedBy`. Its first form
looked through callees, which is `RunCodeReads.callsReached` + `constantsRead` (run-code.ts) walked again. P17
deletes it whole; nothing to add but: `HeldClosure`'s `CodeRun.run` and `rules/reach/index.ts` `reachedCalls`
remain two graphs of "the code this code runs" (one with constants and witnesses carried, one generic per
function). After P16, ask whether one serves.

### 6. Annotations of an item found two ways (−80 to −100)

`constructs/declarations/declaration-annotations.ts` (152): a `Handlers` table over every declaration kind, each
arm calling `checker.annotations.check(module, node, somePlace(node))`, and then, in
`checkDeclarationAnnotations`, a generic walk (`nodesUnder` ... `node.annotations !== undefined`) doing the same
for statements. One walk over every annotated node under the item, with one `placeOf(node)` (the places are
already functions in `rules/annotations/placements.ts`), serves both; `annotatedNowhere` is a place like any.
What stays is what a function's annotations claim (`checkHoldsAlive`, `checkSuite`) and `checkFields`.

### 7. A run kept under two keys, for a trace's lines (−60 to −80; a spec change)

`side-programs/constant-evaluator.ts` `requestKey` (`code`, `cited`), `KeptRun.cited`, the second `runs.get`;
`SideEnd.traced`, `RunSeams.traced`, `HostBinding.traced`, `Traces`. All of it so that the one thing a run gives
that names lines stays right after a line is added. design.md already names the simplification and leaves it to
the language: an `Error` made by build-time code holds an empty trace, as a release build's does (§12). With
that, a run's result names no line, one key serves, and a failing constant stops running again at every edit
above it (reports/p13.md, RISK). Surfaced here because a small spec change deletes a mechanism.

### 8. Small ones (−50 to −70 together)

- **A cycle told twice.** `Entries.cutting` throws `ReachedRunning` and gives the cut's answer; beside it
  checked-clean.ts keeps a `reachedChecking` flag set through a `cyclic` callback at three `onCycle()` reads,
  so `computed` can turn `reachesMistake` into `{ cycle: true }`. The entry computing knows it is on a cycle
  (`onCycle()`), so `computed` can ask that once, after the evaluator returns.
- **An annotation naming `T`, valued two ways** (`rules/annotations/value.ts`): `shared` with its types mapped
  at each read (`withTypesMapped`) where it is literal, `perInstance` where it is not, and both kinds known to
  `rules/annotations/index.ts` and `described-annotations.ts`. Per instance is the general one and reads a
  literal with no run all the same (`checked.instantiated` then the reader).
- **Two runners composed** (`side-runs/in-process.ts`, `in-worker.ts`, `per-fuel.ts`): fine as they are; noted
  only because finding 1 removes `slot-numbers.ts` and the `written` half of `protocol.ts`.

## Speed-only code, and whether it earns its lines

| Code | Lines | Measured | Verdict |
|---|---|---|---|
| Snapshot layer of `kept/`, request and question replay | ~1,100 | 16.8 → 11.5 s, 60 tables (p2) | earns against nothing; see finding 1 |
| Written slots (`written-functions.ts` ×2, slot numbers) | ~300 | part of the same; JS writing was 3.1 s of 13.7 | same |
| `holdsCleanCode` entry | ~60 | 22.1% → 2.2% of a field's cost (p14) | earns |
| `recordedIn`'s `clean` map | ~25 | "a fifth", before P14 | measure again or delete |
| `#readsAnywhere`, `stdReads`, `patterned` | ~100 | one test file, 6.6 s of 16 s | weak; a hand-kept cache |
| Literal reader | 392 | nothing on `check`; 147 ms a manifest | does not earn at this size |
| `HeldTypes` kept as the closure grows | 118 | none cited ("n rounds over n²") | unmeasured |
| `InstanceChains.walk`'s `decided` / `carried` memos | ~15 | none cited | unmeasured; P16 keeps a walk's result anyway |
| `ChainEdges` as a set | 36 | none (2^n argued) | goes with P16 |
| `kept-twice/lives.ts` | 146 | 228.5 → 29.4 M blocks (p15) | earns |
| `layout/cut-fields.ts`, `collections/indexed.ts` | ~105 | 12.9× → 4.1× for 4× fields (p8, p10) | earns |
| A run's key with no location (`requestKey`) | ~70 | no rerun on a line added (p13) | earns for the editor; see finding 7 |
| `AskedRun` letting go of its program | ~15 | 480 tables ran out of heap | earns |

## Total

| | Lines |
|---|---|
| Net growth today | +6,451 |
| P16 and P17, as planned (findings 2a, 5) | −650 |
| Safe beyond them (2b, 4, 6, 8, the reader cut to its design in 3) | −650 to −800 |
| **Reachable without a ruling** | **about +4,900 to +5,100** |
| Finding 1, if a spike holds | −400 to −700 |
| Finding 3 (ii), finding 7 | −150 to −250 |
| **With those** | **about +4,000 to +4,500** |
| Finding 2c, the human's ruling | −740 |
| **Floor** | **about +3,300 to +3,700** |

**What cannot shrink, and why.** It is new language, not bookkeeping:
- computed aliases, their bound, reduction, failures carried to the use, cycle links (`bodies/computed-aliases/`,
  `surface/declared/computed-aliases.ts`, `types/traits/conditions/case-bounds.ts`, reach through types): ~550;
- annotations read by trait and valued per instantiation (`annotation-queries.ts`, `any-conversions.ts`,
  `lowering/flow/annotation-values.ts`, `annotation-reads.ts`'s judging): ~450;
- §4.2's held literals in every join (P12, `inference/`): ~390, a rule of the language;
- a run bounded in memory (`side-runs/` worker and supervisor, `fuel-units.ts`, `built-units.ts`): ~500. It
  shrinks only when `Int` is bounded (debt 8), which lets fuel alone bound a run;
- cuts in the entries layer (`cycles.ts`, `reached-running.ts`): ~130, and it replaced two older mechanisms;
- the linear-time fixes of P8, P10, P15: ~350, each measured;
- what is left of judging an instantiation's values put into an `any` (`left-conversions.ts` `put`, the walk
  under P16's budget): ~400, unless 2c.

## Root causes

1. **"Simplify" was one rule of six.** Rule 1 deletes; rules 2 to 7 add. No phase had a line budget, so nothing
   weighed a phase's additions against the goal. P11 alone (design §7) is larger than the walk the task deleted.
2. **Two enumerators of one program.** The checker must not lower ("A check lowers nothing"), so each thing
   lowering does per instance is predicted statically beside it: reach, endless instantiation, what an `any`
   holds, witnesses no call writes. The task then made the checker lower and run every constant, and kept the
   premise. Each new construct (a read by trait, a type test) is paid twice from here on, as P9 and P11 were.
3. **A program per value.** Lowering's unit of work is a whole numbered Definition, not an entry by key. Every
   cache above it (std layer, snapshot layer, written text, worker slots) is a translation between numberings,
   and every side effect of lowering an entry needs a recorded replay. The entries layer already does both
   jobs for the checker.
4. **Shortcuts sized by a time criterion, not by their reason.** The reader grew from 130 to 392 lines to meet
   a manifest's milliseconds; the std's pre-filter exists for one test file. A shortcut that must equal the
   real thing needs a stated reason of meaning or a measurement on a user's program, else it is a second
   implementation with a test holding it to the first.
5. **Decisions recorded as rejected, with reasons that later stopped being true** ("Not F", "a depth limit has
   no call to report at"). P2's snapshot layer and P16's budget each made one of them moot; nothing sent the
   reader back to the rejection.
