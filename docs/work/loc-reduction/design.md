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

1. **Nothing observable moves** but what § What may move lists per item: no diagnostic code,
   message, span or order, no Definition byte, no formatted text, no completion list. No other
   test expectation is edited to make a change pass.
2. **Net lines go down.** An item that ends up adding lines, counting tests, is dropped and
   reported, unless it fixes one of the bugs below.
3. **The old mechanism is deleted in the commit that lands its replacement.** No item leaves two
   ways behind; that is the root cause most reports name.
4. **Unify, never wrap.** A finding is closed by one home that callers use directly, not by an
   adapter over the copies.
5. **No speed regression** on the checker's and the std's benches; an item gated on speed
   (value kinds, B71) is measured before and after.

## What may move

| Item | Moves | Held fixed |
|---|---|---|
| Spec changes (below) | what each row states | everything else |
| Indented values (`frontend #2`) | tree dumps, by node name only (`NewStructLiteral` → `StructLiteral`) | diagnostics, formatted text, Definitions |
| Validation by the schema walk | Definitions with an out-of-range reference missed today are refused at load | every message `references.test.ts` asserts, word for word |
| Editor kind-list bugs | the two wrong answers | every other completion and token |
| Package schema codec (P11; the human, 2026-12-25) | a manifest program whose name and entry are both wrong reports 6006 and 6007, where it reported 6006 alone: one `mapOf` reads an entry's value whatever its key, as links and lock entries did | every other package diagnostic; every fixture's bytes |
| Trait fields (P3; the human, 2026-12-25) | a trait's `x: T` is an error (2402) naming the getter to write, where §8.2 accepted it and `ista fmt` rewrote it; completion inside the refused field offers nothing; the outline shows a getter requirement as a method | every other trait member |
| `??` joins as `match` (P21; the human, 2026-12-25) | `a ?? b` is accepted as its `match` twin is, under a written type and wherever a scope takes its sides: sides that join only as a union (`Int?` and `String` into `Int \| String`) and sides whose join misses the expected type (`"a"?` and `"b"` into `"a" \| "b"`); each was refused with 5001. A wrong program whose sides are left to a scope gains its twin's follow-ups beside the 5001 it keeps: 5100, 5002, 5214, 5060 on `_` (B939). Limit: joined sides passed to a call keep their join (B938) | the report naming the side that disagrees, 5406; Definition bytes of every program accepted today |
| Formatter after the scanner's slash rule (P4; the human, 2026-12-25) | nothing: it prints every operator at its line's end already | every formatted text |
| A function needs a body (P5; the human, 2026-12-25) | a bodyless `fn f() -> Int` is parser error 2027, "Function 'f' needs a body", where the checker reported 5917, which is gone; `fn noBody` reports once, not 2001 and 5917; `ista fmt` refuses such a file as it does any syntax error | every other function diagnostic |
| Second names (P5) | the std's nine second names are declarations: the std pages and the skill's `std.md` list each; hint 5146 and 5916 are gone with `@AliasFor`; `futures.every` and `futures.some` gain a frame a call | what each name does |
| Unclosed regex after `>` (P12; the human, 2026-12-25) | 1015 at a slash that follows a `>` says to parenthesize the left side to divide | 1015 everywhere else |
| Minimum Node (P22; the human, 2026-12-25) | the package's `engines` ask for Node 24 from 24.19.0, or 26.4.0 or later (npm warns on an older one); Node 22 is dropped; the orm writes a `Float` as SQLite reads it, with no `float_text` | every program's result |
| Unused trait parameter (P18, B936; the human, 2026-12-25) | a trait parameter no requirement names is covariant in meeting and conversion, as §8.3 says: `any(Tag<Int>)` into `any(Tag<String>)`, and `T: Tag<Int>` for a `Tag<String>` asked, are refused where they were accepted | every trait whose requirements name its parameters |
| Slash first on its line, reports and commas (P4; the human, 2026-12-25) | 1015 at a slash first on its line after an operand says to end the line before with the slash to divide; the formatter writes no comma before a regex item of a broken list, since a slash first on its line is no division | every other formatted text and report |
| Follow-ups on `_` (P23, B939; the human, 2026-12-25) | a `match`, `if` or `??` whose sides fail to agree in a scope reports the side that disagrees and nothing on the `_` it left: the 5100, 5002, 5214 and 5060 that followed are gone | the first report, word for word; every program accepted today |
| What P23's settling moves besides (the lead, 2026-12-26, under the human's rule that reports read well) | `sized(if c: n else: b)` says 5005 at `b` where an overloaded call made it 5001; `(if c: 1 else: b).toString()` and the same in a template report 5005 where nothing was reported and `ista run` threw | `??` keeps its 5001 word for word; no program loses its only report; a collection literal's items |
| Inference under the one exact unifier (P18; the lead, 2026-12-26) | members with variables at an exact position take the given members as a `match` pattern does: `fn pick<T, U>(x: &(T \| Array<U>))` given `Int \| Bool \| Array<Float>` infers `T = Int \| Bool`, `U = Float`, where it was 5001; variables standing whole that can't split what is left wait for the variables (`fn two<A, B>(x: &(A \| B))` given three members: accepted where the expected type gives them, else 5100 where it was 5001) | every program accepted today; never order-dependent |
| A type `match` on a subject not known yet (P18; the lead, 2026-12-26) | a pattern pairing the subject two ways stays unreduced in a generic body: `fn undecided<T>(x: T) -> OfTree<Tree<T>>: x` with `type Tree<T> = T \| Array<Tree<T>>`, `case Tree<infer T>: T` is 5001 "Expected OfTree<Tree<T>>, found T" where the first pairing by order was taken; taking it checked clean a program that crashed in lowering | every known subject |
| A `&` place under a settled call (P18 QA; the lead, 2026-12-26) | a `&` argument's place is held to the parameter's type exactly once the call's type arguments are settled: `&(T \| String)` given a `String` place and `&(T?)` given a `None` place are 5001 at the place, where they checked clean and the run died (`Unreachable`) | a place of the parameter's own type |
| One trait at several instantiations in a bound (P18 QA; the lead, 2026-12-26) | `T: Tag<Int> & Tag<String>` meets `Tag<Int>`, where it was 5101 "needs a single 'name'" | every program accepted today |
| Hint 5235's related clones (P16; the lead, 2026-12-26) | a value written on two branches (`let b = if c: clone(xs) else: clone(ys)`) lists each clone once, `clone(xs)`, `clone(ys)`, where it listed `clone(xs)`, `clone(xs)`, `clone(ys)` | every code and its own span |
| A callee that is a member holding a function (P19, Q245; the lead, 2026-12-26) | `s.f(…)` where `f` is a field of function type is named `'f'`, as a method call is (`calleeNameOf`), where 5004, 5215, 5020 and 5641 named its type (`'fn(Int) -> Int' takes 1 argument`) and the call-mark and context reports said "a function value" | every code and span; a bare name; a callee that is no name (`make()(1)`); 5506, 5122; a callable struct's `op_call` reports |
| A function writing an indented value (P20; the lead, 2026-12-26, under the human's rule that keys owe no compatibility while unreleased) | its fingerprint, and so its program's hash: the sugar was spelled at two places (itself and its synthesized literal), the literal at one. Tree dumps: `IndentedValue` is the literal it writes, `QuotedEntry` a `MapEntry`, `IndentedItem` its value beside an `ItemDash`, each literal carrying `leftOut`; `NewStructLiteral` stays. Completion on a half-typed block (a bare name on a line under an item) offers the block's fields where it offered general names | every report, every formatted text, every other byte of a Definition |
| 5004 on a method call (P27, Q245; the lead, 2026-12-26) | the receiver is no argument the call writes: `c.m(1, 2)` and a callable struct's `c(1, 2)` say "takes 1 argument, found 2" where they said "takes 2 arguments, found 3"; 5308, 5316 and a callable struct's reports name the callee as written | every code and span; a call written with its receiver as an argument |
| Reports P27's fixes add or remove (the lead, 2026-12-26) | 5232 newly on a loop's item beside a spread of the same collection (B929) and on a result of a rest parameter's later argument (Q268); no 5180 on a parameter beside a `deref()` that keeps nothing of it (B947); a constant calling a marked function with a named one has its value where lowering crashed (B937) | every other report |
| A type `match` in a generic body (P28, B944, B935, B946; the lead, 2026-12-26) | a case is neither taken nor skipped while a type parameter of the subject could still decide it: the use stays an undecided `match` (5001), where the body took or skipped the case and its instantiation crashed lowering (`Box<T?>` against `Box<infer R \| None>`, `case Box<Int>` on `Box<T>`, a shape, `extends`). A recursive covariant trait's `any` converts to a wider instantiation (`any(Tree<Int>)` into `any(Tree<Int?>)`) where it was 5001 | what a known part rules out is skipped as before; a taking or invariant recursive trait is refused as before |
| A witness giving its own type where the requirement gives an `any` of its own trait (P32, B952; the lead, 2026-12-26) | refused, 5114 ("Finding how Leaf satisfies Tree doesn't end"), at every site asking, where it checked clean and panicked when run; `fn act(self: A) -> A \| any(MyTrait)` likewise. Writing the result as the requirement does meets it | a requirement nesting an optional or union `any` of its own trait with a written result is no 5007 (B954) |
| Reports P31's fixes add (the lead, 2026-12-26) | 5316 and 5313 for a closure writing the lent place's holder passed inside a rest parameter, a collection, a tuple or a struct (B949); 5232 for a loop's item whose collection holds the value by a keep, a spread or a part (B951); a callable struct's wrong call is 5004 or 5001 against its own `op_call`, where it was 5002 naming every `op_call` in sight (B950) | `ista check` of the repo's 25 projects |
| Completion over the protocol (P34; the lead, 2026-12-26) | items are listed without detail and documentation, which `completionItem/resolve` gives (`resolveProvider`; each item carries `data {list, index}`); at `case Rounding‸.Floor:` the variant the case itself names is no longer ranked as covered | the items, their order elsewhere and their edits (63,964 corpus cursors, detail and documentation included) |
| Highlighting of a bare pattern name (P30, B26; the lead, 2026-12-26) | a type where it is a primitive, `Self`, a type parameter in sight or a type of the module; an `enumMember` where the module declares that variant, and a call pattern's callee; a variable before | every other token; an imported name |
| Validation's refusals of a hostile Definition (P29, Q260; the lead, 2026-12-26) | three texts lose a repeated word, an instance reference being renamed whole: "start main's target: dictionary 9 is outside the table's 0." where it read "start main's target dictionary: dictionary 9 …"; likewise "dictionary 0 slot 0:" and "type 0 (H) dispose:" | what is refused; no language report |
| Completion of a function value (P13) | where `fn(Int) -> Int` is expected, a function with a `using{}` context no longer ranks as fitting nor is preselected, as the checker refuses it (5560) | every other ranking |
| Signature help | nothing: see "Argument binding" | the parameter marked in a call that fails to bind |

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
  them, and the references phase owns that file:
  - Validation calls `referencesIn` per table entry and checks each range (closes Q81, Q237 and
    the bug below). Its labels come from the walk's path, so messages keep today's text
    ("type 0 (S) field x").
  - Validation keeps its own walk over values, on a stack of its own (Q81: the schema walk
    recurses, and validation reads outside bytes). The closure and handle rules of `ownIssues`
    stay; they are more than range checks. So the low figure (about −170) is the target.
  - `operandsOf`'s `entries`, `constants` and `dictionaries`, read only by validation, go.
  - The walk gains two leaf kinds for snapshots: `object` (a snapshot's object id) and `value` (a
    whole value, handed over and not entered). `objectId` gets an `indexSchema()` of its own,
    since the walk tells kinds apart by schema identity and it shares `bindingId`'s today
    (`table-ids.ts`). A weak reference's `target` is not reached, and `instance` renaming is not
    applied twice. The references phase adds these; the snapshot phase only uses them. The
    `value` leaf also hands each value to validation's own stack walk, so one mechanism serves
    both.
- **Argument binding.** `resolution/choosing/binding/binding.ts` `bindWrittenSoFar` returns the partial
  binding beside its failure (too many arguments, an unknown or repeated name). Signature help
  reads it and `writtenParameter` is deleted (closes Q132); a failing call still marks its
  parameter.
- **Flow lookups** (`producersOf`, `writesOf`, the argument filling a parameter, a flow's block by
  number) have one home in the flow contract, owned by the checker-rules phase. The shell of the
  per-function rules is `functionRule` (`checker-rules #3`, trialled); `cross-cutting #7`'s
  `functionReports` design is not taken.
- **Completion scenarios** keep `place`: a snippet does not state its place, so the field is the
  expectation. Only `id` and `where` go (about −330, not −618).
- **Cut by mechanism.** A mechanism seen by several reports has one owning phase (plan.md says
  which); the other phases leave it alone.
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
| `settledCall` leaves a `members` requirement's types unsettled (reported as a question) | probe; fix or file (resolution and constructs phase) |

Each gets a failing test first.

## Spec changes taken

**1. The scanner alone decides regex or division** (§2.1 "Continuation", §3.1 "Regex literals",
§8.1 "Parsing"; about −770). A slash is a regex when the token before it ends no operand
(`endsOperand`), or when it stands first on its line (the human, 2026-12-25: with a space after it too, so a list's item on its own line is a regex as its first is). Otherwise it divides; a division continued past a line break ends its line with the slash.
The parser's probing, rewind, template caching and recovery re-reads go. Same reading at all 102
slashes of the corpus, examples and docs. Four spellings change:

| Written | Today | After |
|---|---|---|
| `value<Int> / 2` | divides | regex; write `(value<Int>) / 2`, which the formatter keeps |
| `xs[12⏎/3]`, `xs[12⏎/ 3]`, `` `${12⏎/3}` `` | divides | regex; end the line before with the slash |
| `0..10 by /x/.pattern.length()` | regex | division; parenthesize the step |

Closes Q153 (the formatter asks the scanner's rule) and P61.

**2. A trait's `x: T` is a getter requirement**, one spelling (§8; about −100). It reaches the
parser, checker types, denotations and the editor's kind lists, so it lands early and alone.

**3. One exact unifier** (§8 inference; about −80), taking `{ variableOf, bind, meetError, same }`.
Order-independence beats acceptance:

| Case | Decision |
|---|---|
| Several open union members | the only possible pairing. With several possible: not yet while the subject isn't known, **no** once it is (the rule `relations.ts`'s banner states for two whole variables), so a known subject never waits. Patterns matched today by first-match stop matching; the phase lists them (B126) |
| `any` trait bounds | as a set |
| Two sides with no variable | one comparison; the phase shows the two never differ, or lists where |
| Nothing left for the open member | stays a parameter of the caller (`infer T \| None` must bind something) |

**4. Mixed `Int` operators are one generic overload pair in the std** (about −50). Language
visible: every user type with those traits gains the mixed operators, not only `Decimal` and
`Float`. Gated: dropped if any 5003 message or the release size moves.

**5. A function alias is an ordinary forwarding function** (§5.5; about −500; carried over).

**Not taken:** "a future holds every transient its program may load" (rejects programs accepted
today; a restriction, not a reduction).

## Tracker rows folded in

| Row | With |
|---|---|
| Q81, Q237 | validation by the schema walk |
| Q153, P61 | the scanner's slash rule |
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
(plan review approved at `abb9a94c8`), including its desugaring contract; the table says which were taken. They delete code, so
they run **before** the phases that refactor around it. That document's phase names map to this
plan's:

| There | Here |
|---|---|
| P1 (reductions 1–3) | P6 (not taken: `reports/p6.md`) |
| P2 (reductions 4, 5) | P7 (not taken: `reports/p7.md`) |
| P3 (reduction 6) | P8 |
| P4 (reduction 8) | P5 |
| P5a, P5 (reduction 7) | P9 (no-go: not taken) |

Decided by the human (2026-12-25): async aliases (`futures.every`, `futures.some`) become
forwarding functions too, and gain a frame and a future per call.

## Ownership of shared files

- `docs/arch/architecture.md`: each phase edits only the section of its own folders ("a feature
  adds a unit": P15; the alias-rewrites lines: P5).
- `definition/references.ts`: P10. `lowering/synthesized/trait-objects.ts`: P10. `resolution/meets/`: P18. `fitOf`/`fitValue` on the checker
  context: P15. `constructs/desugaring/`, `surface/body/sugars.ts`, `scope-protocol.ts`: P21 (the `??` entry only), then
  P20. The flow contract's lookups: P16.
- `docs/reuse/*.md`: a phase updates the lines of the units it adds, moves or deletes, in the same
  commit.
- `docs/work/tracker.md`: only the lead edits it, at each phase merge, removing the rows closed.
- `docs/spec/`: only the phases named under "Spec changes taken".
