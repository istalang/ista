---
description: what loc-reduction removes and why — the merged decisions over nine area audits, the tracker's code-quality rows folded in, the spec changes taken, and the checker reductions carried over — read before building or examining a loc-reduction phase
owner: tech-lead
status: active
applies_to: istalang
last_verified: 2026-12-25
last_updated: 2026-12-25
tags: [design, refactor, dry, loc]
---

# LOC reduction — design

Goal: fewer lines and one home per rule, across the whole toolchain. Evidence is in `research/`:
one report per area (audited at main `a8302d188`), three editor patches, and the earlier checker
reductions (`checker-reductions-design.md`, written at `f29312e31`).

The reports are a second witness. Their line counts are estimates (about 1.2k was measured), and
main has moved under them: `todo-backlog` rewrote `rules/copies`, deleted the Definition's
`sharing`, and renamed the package. **Every phase re-validates its findings on its own base before
building, and drops what no longer holds.**

## Invariants

1. **Nothing observable moves**, outside the spec changes below: no diagnostic code, message, span
   or order, no Definition byte, no formatted text, no completion list. No existing test
   expectation is edited to make a change pass.
2. **Net lines go down.** An item that ends up adding lines, counting tests, is dropped and
   reported, unless it fixes one of the bugs below.
3. **The old mechanism is deleted in the commit that lands its replacement.** No item leaves two
   ways behind; that is the root cause most reports name.
4. **Unify, never wrap.** A finding is closed by one home that callers use directly, not by an
   adapter over the copies.
5. **No speed regression** on the checker's and the std's benches; an item gated on speed
   (value kinds, B71) is measured before and after.

## Decisions that cross areas

- **Exhaustive default.** One spelling: `default: return value satisfies never;`. It exists
  already (`failure-messages.ts`, `entries/programs.ts`), needs no helper and changes no behaviour.
  The five-line block (about 126 switches) goes by one `tsm grep` rewrite, and the rule gets one
  line in `docs/reuse/structures-and-invariants.md`. The runtime report's throwing `unhandled()`
  is not taken: it changes behaviour and adds a unit.
- **Per-node records.** Both checker reports found it: each record table has a class, an interface
  and a fact lambda. One `bodyRecords` table per body, typed by a record map, read and written
  directly. `architecture.md`'s "per-concern units" line is amended to say units own rules, and
  plain data is a table.
- **References in a Definition.** `definition/references.ts`'s schema walk is the one way to find
  them. Validation walks it and checks each range (closes Q81 and Q237, and the bug below);
  `operandsOf`'s function and constant lists and snapshot translation (`renumbered`) read it too.
- **Test kits.** A helper used by two test files lives in the `*.test-kit.ts` of the code it
  probes, and is listed in `docs/reuse/testing.md`. Shared kits land first, so later phases use
  them instead of adding copies.

## Bugs fixed on the way

| Bug | Fix |
|---|---|
| Out-of-range indexes pass validation in a type row's `defaults.runs` and a dictionary's captures (the third site, `sharing[].captures`, is gone after `todo-backlog`; re-probe) | validation by the schema walk |
| Completion after `shape` offers `or, and, in…` | the kind list derives from the syntax tables |
| Associated types highlighted as variables, `X` of `X.Data` as a namespace | same |
| `conformance.test.ts` joins two matchers with `&&`, so `'Point'` is never asserted | two assertions |
| `settledCall` leaves a `members` requirement's types unsettled (reported as a question) | probe; fix or file |

Each gets a failing test first.

## Spec changes taken

| Change | Spec | Net |
|---|---|---|
| The scanner alone decides regex or division, from the token before the slash. The parser's probing, rewind and recovery re-reads go. Same result at all 102 slashes of the corpus and docs; a spelling like `value<Int> / 2` needs parentheses. Closes Q153 (the formatter's rule becomes the scanner's query). | §2 lexical grammar | ~770 |
| A trait's `x: T` is a getter requirement, one spelling. | §8 traits | ~100 |
| One exact unifier. Where the two disagree today, the behaviour that accepts more programs wins unless it is unsound; the phase lists every disagreement it finds before choosing. | §8 inference | ~80 |
| Mixed `Int` operators of `Decimal` and `Float` are one generic overload pair in the std. | std docs | ~50 |
| A function alias is an ordinary forwarding function (carried over). | §5.5 | ~500 |

**Not taken:** "a future holds every transient its program may load" (rejects programs accepted
today; a restriction, not a reduction).

## Tracker rows folded in

| Row | With |
|---|---|
| Q81, Q237 | validation by the schema walk |
| Q153 | the scanner's slash rule |
| Q132 | editor: signature help reads `resolution/choosing/binding.ts` |
| Q170 | editor: a place carries its written span (the literal-field reader) |
| Q245 | constructs: callee naming, one home |
| Q140 | resolution: one call request shape, trailing lambda apart |
| Q141 | the `?.`/`??` desugaring (redundancy decided once) |
| Q219 | types: `mentionsAnyOf` takes any key set |
| Q127, Q256 | rules: summary fields and `ResultSource` relations, one table each |
| Q231, Q232, Q238, Q243, Q244 | backend: small double standards and the one compile path for tests |
| Q233, Q235, Q236 | runtime: `WorldProgram` assembly, `closureOf`, `src/live` test helpers |
| Q60, Q155 | runtime: one registry for value-keyed caches (the two rows are one item) |
| Q70 | test kits: `mainOutcome` owns the `runtime.run` wrapper |

Left in the tracker: rows that add capability or need a design of their own (Q47, Q111, Q174,
Q176, Q242, Q254, Q255, the narrowing rows Q143–Q149), and the file-size rows (Q69, Q121), which
split files without removing lines.

## Checker reductions carried over

The eight reductions of `research/checker-reductions-design.md` stand as designed and reviewed
(plan review approved at `abb9a94c8`), including its desugaring contract. They run last, because
they rewrite checker files the audit phases also touch, and each is re-checked against the new
main first. Open with the human: async aliases (`futures.every`, `futures.some`) gain a frame and
a future as forwarding functions.

## Ownership of shared files

- `docs/arch/architecture.md`: each phase edits only the section of its own folders.
- `docs/reuse/*.md`: a phase updates the lines of the units it adds, moves or deletes, in the same
  commit.
- `docs/work/tracker.md`: only the lead edits it, at each phase merge, removing the rows closed.
- `docs/spec/`: only the phases named under "Spec changes taken".
