---
description: catalogue of the static rules the compiler hard-codes (type operators, field loops, annotations read by name, derived traits, struct sugar), each with its spec section, files and size, whether inference or generic-body checking goes through it, its use in std, examples and website, and whether a compile-time function over reflected fields could replace it; read before designing compile-time functions or macros, or before moving a built-in rule into the std
status: active
applies_to: docs/spec (§4.3, §4.6, §5.2, §5.5, §7.4, §8.1–§8.6, §10.2, §10.4, §10.5, §11.1, §11.2, §17.4, §18), src/compiler/checker, src/compiler/lowering, src/foundation/language/well-known, src/stdlib
last_verified: 2026-12-26
last_updated: 2026-12-26
tags: [orm, research, compile-time, macros, annotations, types, derived-traits, field-loops]
---

# Static built-ins: what could move to library code

Research at `017343408b` (branch `feat/orm`). No source changed. Builds on `type-level-annotations.md`, `macros.md` and `prior-art-compile-time-types.md` in this folder. Probe files are in `/private/tmp/claude-501/s/406181031551/scratchpad/cat/` (`p1.ista`–`p7.ista`), run with `node dist/cli/main.js run`.

## How sizes and uses were counted

- **Lines** are `wc -l` over non-test `.ts` files (`*.test.ts`, `*.test-kit.ts`, `*.sweep.ts` left out). They include banners, comments and blank lines: in `src/compiler/checker` 24% of lines are comments and 6% blank, so code is about 70% of every figure.
- A mechanism's figure is the sum of the files or folders that exist only for it. Rows it adds to shared per-kind tables are not counted; for a computed type kind that is about 21 more files with one row each (`type-level-annotations.md` §3).
- Reference sizes: `src` 215,887; `compiler/checker` 118,001; `compiler/lowering` 19,548; `checker/types/inference` 6,055; `checker/types/fitting` 3,408; `checker/resolution/conformance` 3,853.
- **Uses** are `grep -E` line counts over `.ista` files, comment lines dropped: std = `src/stdlib` non-test (23 files), examples = `examples/orm` / `FormBuilder` / `hosted-app` (292 files), website = `website/**/*.ista` (111 files) and, apart, `website/**/*.md`. The website's `.ista` programs use almost none of these; its pages do.

## Headline

1. **Inference already goes through none of the computed types.** `equal.ts`: "A type standing for what its parameters make it (an associated type, a field, keys, a mapped type, a type `match`) tells nothing while one is to be found: not yet, matched as it is once the variables settle." So at a call site a compile-time function would lose nothing: the checker already waits until the inputs are known, then reduces.
2. **What the checker does do with them is reason while they are opaque, in generic bodies** (§8.1 "Checked once"). `fn read<R, K: keyof(R)>(r: R, k: K) -> R[K]: r[k]` and `struct{for F in keyof(Pick<R, K>): [F]: r[F]}` are checked once, with `R` unknown. A function's result over an unknown input is only "equal to the same call", so this is what would be lost.
3. **Field loops, `S[K]`, `keyof` and `annotation<A, S, K>()` are the reflection API** a compile-time function would use. They are the base, not candidates.
4. **A derive already works in library code for plain structs.** A generic witness over a shape meets a trait for every struct today (probe `p1`, `p3`): nested structs, an anonymous struct, and a type's own witness winning over it. It fails on a recursive struct (error 5134, `p4`) and on enums (`p5`). The std uses it nowhere: non-test std has 0 field loops, and JSON codecs are written as IR by lowering.
5. **The largest removable block is JSON derivation**, about 1,300 lines (1,550 with JSON schemas), with no inference lost. The largest block with a real trade is type `match`, about 2,500 lines.

## A. Type operators

Shared core of the five computed kinds: `checker/types/type/computed/` (228), their rules in `checker/wiring/program/program-type-rules.ts` (398), plus one row in about 21 per-kind tables. Lowering never sees one (`lowering/tables/type-table/index.ts`: `unreachableInLowering`).

| Mechanism | Spec | Where, lines | What it does | Opaque reasoning or inference through it | Uses (std; orm/form/hosted; web .ista/.md) |
|---|---|---|---|---|---|
| `keyof(S)`, key differences | §5.2 "Key types", §4.2 | `types/written/keys/` 622, `types/traits/fields/struct-keys.ts` 223, `types/conditions/condition/keys.ts` 103 | union of field names as literal types | Opaque over a shape-bound parameter, "holding the literals of the fields the shape names". Conditions decided by it (§11.1: "a struct's keys not known yet but those its shape names") | `keyof` 4; 27/13/3; 0/21. Differences: 1; 2/0/0 |
| Key sets `K: keyof(S)`, member parameters `K in keyof(S)` | §8.1 | `resolution/choosing/members/keyed-indexes.ts` 201, `types/fitting/member-arguments.ts` 208 | a parameter standing for some, or one, of a struct's keys | **Inferred**: `pick(row, "id", "name")` gives `K` the union (`key-sets.test.ista`). `t.eq("persn", "u1")` is refused once `R` is known from the receiver, and under an open `R` the error says the keys are not known yet (`member-parameters-inferred.ista`) | `<…: keyof` 1; 14/0/0; 0/1 |
| `S[K]` | §5.2 | `types/traits/fields/field-types.ts` 245, `field-reads.ts` 253 | type of the field a key names | Opaque in a body: `r[k]` has type `R[K]` and fits a result `R[K]` (`key-sets.test.ista` `read`). A result `S[K].Scope` reduces after inference and feeds the next call's inference (`computed-results.ista`). A shape entry gives inference a bound through it (`inference/settling/condition-bounds.ts:177`) | `x[K]` forms 5; 14/7/3; 0/14 |
| Mapped struct types | §5.2 | `types/traits/fields/mapped-fields.ts` 158, entry parsing in `written/keys/key-types.ts` | anonymous struct with a field per key | Opaque until keys are literals; a struct comprehension is checked against it in a generic body (`checkOpaqueComprehended`, `key-sets.test.ista` `pick`, `omit`). Sendability reads "a mapped one's named fields and the type each field its keys give" (§7.4) | `{ [F in` 2; 3/5/0; 0/4 |
| `Pick`, `Omit` | §19.1 | **already library**: 2 lines, `prelude.ista:992,996` | aliases of mapped types | as mapped types | 2; 5/0/0; 0/5 |
| Type `match`, `infer` | §4.6 | `types/written/matches/` 427, `resolution/type-matches/` 623, `types/written/patterns/` 673, `types/algebra/patterns/` 152, `constructs/declarations/expansion/type-matches.ts` 243, `noted-checks/reduction-requirements.ts` 395: **2,513** | picks a type by the first matching case, binding parts | **Inference never goes through it** (§8.1). In a generic body it reduces early only when the first case that could match matches whatever the parameters become, by apartness (`case-matching.ts`); otherwise it is "equal only to the same alias with the same arguments". Tests: `known-subjects.test.ista` (`undecided<T>` is 5001), `invalid-match-on-shape-of-parameter.ista`. Endless reduction is refused statically (`expansion/type-matches.ts`) | aliases 5 (`_attempts`, `testing._ArgsOf`); 10/6/4; 0/8. `infer` 8; 0; 0/12 |
| Associated types | §5.2, §8.2 | dedicated 215 (`types/traits/associated-types.ts`, `syntax/declarations/associated-types.ts`, `conformance/shortfalls/associated-types.ts`); the word appears in 113 files | a type a struct or trait member names, `T.Data` | **Inference never looks through one** (`relate.ts:112`), but "a variable found where one is expected … is bounded by it whole". Opaque in bodies, with bounds that give it a kind (`data-kind.ts`) | declarations 3; 2/24/0; 0/7 |
| Type conditions (`within`, `exactly`, `extends`, `in`, shapes, traits) | §8.5, §8.6 | `types/conditions/` 1,441, `types/type/conditions/` 273, `types/traits/conditions/` 633, `constructs/declarations/conditions/` 2,195, `resolution/meets/` 1,263: **5,805** | what a type must be; what a body knows of a parameter | This **is** the checker's reasoning about open types: implication, bounds joining inference ("Bounds join inference", §8.1), emptiness, narrowing | `within`/`exactly` 7; 1/0/0; 0/25. Inline shapes 1; 12/23/11; 0/29 |
| Packs `<...A>` | §8.1 | dedicated 251 (`diagnostics/packs.ts`, `choosing/binding/packs.ts`, `rules/words/pack-forwards.ts`, `lowering/calls/packs.ts`); the word appears in 77 files | a parameter standing for a tuple of types | **Inferred** from the arguments a rest collects or a function argument's parameters (`packs.ista`). Opaque inside; no loop over one | 2; 1/0/0; 0/4 |
| Literal types and unions of them | §4.3, §4.2 | dedicated 329 (`types/type/literals.ts`, `parts/literal-types.ts`, `written-literals.ts`, `applying/literal-settled-on-bound.ts`, `fit/literal-advice.ts`, `constructs/expressions/literals/literal-types.ts`); unions in `types/algebra/` 2,475 | a type of one value; unions as sets | **Inferred** ("as it gives any parameter within a union of literals", §8.1 rule 3); narrowing, exhaustiveness and decided conditions run on them | everywhere |

**Judgment for A**

- **Stay:** `keyof`, key sets, member parameters, `S[K]`, type conditions, packs, literal types. Inference binds through them or generic bodies are checked against them. A function over a list of fields has no value to work on while `S` is a parameter.
- **Mapped struct types: stay as they are; add no new kinds.** The existing kind is small (158 lines) and generic bodies depend on it. The value of compile-time functions here is the §21 list that is not built yet: key filters, renames, optional per field, annotations carried over, annotated key sets. Each as a new computed kind costs 350–600 lines and a row in about 21 tables (`type-level-annotations.md` §3, §6). As functions they cost none of that, and they are opaque over an open `S` either way. What is lost against a built-in kind: a generic body cannot be checked against the result (it is only equal to the same call), so `struct{for F in keyof(Filtered<R>): …}` in a generic function would be checked per instantiation or not at all.
- **Type `match`: replaceable in principle, with a real trade.** Call sites lose nothing, since inference already skips it. Lost: early reduction in generic bodies by apartness, the static verdict on endless reduction (replaced by fuel), union distribution and `infer` conditions as language rules. It needs reflection of every type, not just fields: `case Fn<...infer A, infer R, infer M, infer S>` (`testing.ista:132`) matches a function type's pack. About 2,500 lines for that.
- **Associated types: stay.** Small, used 24 times in FormBuilder, and a trait requirement's bounds read them.
- **`Pick`/`Omit` show the pattern that already works:** a prelude alias over a general primitive.

## B. Field loops, comprehensions, decided conditions

| Mechanism | Spec | Where, lines | What it does | Opaque reasoning | Uses |
|---|---|---|---|---|---|
| `for k, v in ...x`, `for K in keyof(S)` | §11.2 | checker: `constructs/loops/field-passes.ts` 141, `contexts/passes/` 564, `contexts/body/pass-records.ts` 56, `constructs/declarations/body-passes.ts` 184, `wiring/body/facts/pass-joins.ts` 114; lowering `flow/field-loops/` 753; parser `grammar/parts/field-headers.ts` 140: **1,952** | the body written out once per field, each pass choosing its own overloads | Over a shape-bound parameter the body is checked "once per field the shape names, and once for the other fields", with opaque `S[K]` meeting the `[_]` entry (`type-field-loops.ista`, `examples/hosted-app/ista/appkit/tables/tables.ista:38` calling `json.encode(value)` under `R: { [_]: Encodable }`) | value form 0; 2/7/8; 0/10. Key form 0 (1 in a std test); 4/2/0; 0/5. Conformance: 173 and 65 |
| Array and struct comprehensions over fields | §10.5 | `constructs/expressions/structs/struct-comprehensions.ts` 372, part of `collections/comprehensions.ts` 107, `lowering/flow/field-loops/comprehensions.ts` (counted above) | an array item or a struct field per field | Over a generic `S` a struct comprehension is never inferred, only checked against an expected type, keys proved equal (`givesKeysOf`) | struct form 0; 2 in examples. Array form 0; 3 |
| Conditions decided by types | §11.1 | `constructs/expressions/operators/decided-conditions.ts` 257, `surface/body/decisions.ts` 56, `wiring/body/facts/instantiated-decisions.ts` 43, `instantiation.ts` 142: **498**, over `constructs/narrowing/` 1,540 | a test its operands' types fix rules out a branch, which is neither checked nor lowered | Decided at check, and again per instantiation by the same rule (`decidedByRoutes`); this is what makes a pass skip another field's code (`field-loop-pass-types.ista`) | implicit in every field loop with `if key == …` |

**Judgment for B: stay.** A field loop is already a built-in macro: "the body written out once per field". A code-generating function could expand the same text, but only once `S` is known, so a generic function with a loop would be checked per instantiation, against §8.1 "Using a generic function therefore never reports an error inside its body". Also lost: one report per mistake across passes, the run-time re-rolling that keeps code size flat (`aligned.ts`), and editor features inside the body. Decided conditions are narrowing, which inference and exhaustiveness share.

## C. Annotations with built-in behaviour

Infrastructure: `checker/rules/annotations/` 1,093 (check, placements, hints, cycles), `checker/surface/declared/annotations/` 365 (the model and `annotation<…>()` answers), `rules/computation/annotation-calls.ts` 45, `lowering/flow/annotation-values.ts` 38. Names are listed in `foundation/language/well-known/index.ts` and again in `known` (`checked-annotation.ts`). No annotation is read by name in `runtime/`, `codegen/`, `formatter/` or `documentation/`; the formatter prints them as syntax.

| Annotation | Declared | Read where | Built-in behaviour | Uses (std; examples; web .ista/.md) |
|---|---|---|---|---|
| `@JsonName` | `json.ista:58` | `rules/annotations/index.ts:165` `jsonNameOf`, called by `rules/boundary/json-forms.ts:334` | a field's key in derived JSON | all three Json: 1; 5 (orm); 0/11 |
| `@JsonSkip` | `json.ista:62` | `json-forms.ts:335`; placement needs a default (`placements.ts`, `maySkip`) | field left out; read back from its initializer or `Default` | |
| `@JsonBigInt` | `json.ista:68` | `json-forms.ts:346`; placement: an `Int` field only | written as a string of digits | 0 uses |
| `@Warn` | `prelude.ista:1575` | `rules/annotations/hints/` (287) | warning 5915 at each use of the function | 6 (4 real: `strings.ista:61`, `prelude.ista:1070,1101,1226`); 0; 0/4 |
| `@BlocksRelease` | `prelude.ista:1581` | `hints/index.ts:143`; placement needs `@Warn` beside it | a release build refuses the use | 1; 0 |
| `@OnEmpty` | `prelude.ista:1584` | hints: rewords 5001, 5002 | message when an alias use gives `Never` | 1 (`_attempts.ista:20`); 0 |
| `@OnUnmet` | `prelude.ista:1591` | hints: rewords 5101 | message when a type does not meet the trait | 0 |
| `@MustUse` | `prelude.ista:1599` | hints (5025) and `rules/disposal/must-use.ts:46` (198) | a value left unused is an error | 2; 3 (orm); 0/3 |
| `@Waypoint` | `prelude.ista:1602` | `annotations/index.ts:170` `waypointOf`; `lowering/flow/waits/waypoints.ts` 29; `body-checker/index.ts:358`; editor `completion/places/annotation.ts` | names a wait for tests and operators; only on a statement that waits | 3; 1; 0/5 |
| `TypeName` | `prelude.ista:1630` | `annotation-answers.ts`; placement: never written | the compiler answers it for every struct and enum | 2; 1 |
| `annotation<A, S, K>()`, `annotation<A, S>()` | `prelude.ista:1613,1623` | `annotation-answers.ts` 200, `annotation-calls.ts`, `annotation-values.ts`, `cycles.ts` 42 | the call's value decided from its type arguments | 7 lines in std (its own declarations); 9 (orm); 0/6 |
| `@Suite` | `testing.ista:53` | `suiteTitleOf`: `compile.ts:399`, `declarations.ts:133`, `functions/contexts/contexts.ts:234`; `rules/testing/index.ts` 216 | marks a suite function, with rules on its body | 3 + 58 in std tests; 37; 16/19 |
| `@Holds<T>` | `lifetimes.ista:36` | `rules/lifetimes/type-facts/externs.ts` (188, all five) | what an extern struct's value holds; std only | 3; 0 |
| `@HoldsAlive` | `lifetimes.ista:46` | `externs.ts`; `lookup/key-denotations.ts:73` (go-to-definition on the parameter names in its strings) | which parameter keeps which; std only | 15; 0 |
| `@UnboundedSize` | `lifetimes.ista:53` | `externs.ts:71` | container changed in place | 2; 0 |
| `@Takes` | `lifetimes.ista:59` | `externs.ts:84` | function hands out what it removed | 2; 0 |
| `@Sends` | `lifetimes.ista:67` | `externs.ts:95` | function sends its function arguments to another instance | 5; 0 |
| any other annotation | user code | `lowering/synthesized/boundary/program-interface/{description,declaration-annotations,described-annotations}.ts` (658); `lowering/tables/type-table/layouts.ts:235`; `tables/constants.ts:132` | described to the host in the program interface; kept in the type table | 139 annotation lines in orm |

Also by name, not annotations: `testing.mock` and `testing.handle` (`rules/testing/`, `mock-fits.ts` 207), `clone` (`surface/declared/language-functions.ts`), the json helpers (`well-known/codecs.ts`, 17 names).

**Not found:** a deprecation annotation other than `@Warn` with `@BlocksRelease`; any annotation read by the runtime or the formatter.

**Judgment for C**

- **Placements and hints could be library code, with no inference lost.** `placements.ts` (188) is a table from annotation name to "where it may stand"; with compile-time functions each annotation struct would carry its own check over a reflected target. `hints/` (287) rewords diagnostics by code. Needed first: a reflected declaration (kind, extern or not, std or not, the other annotations beside it) and a way for library code to report a diagnostic at a span. Up to about 475 lines; the generic checking in `index.ts` (381) stays.
- **The JSON three move with the codecs** (section D).
- **`lifetimes`' five stay.** They are data the std gives the analysis, already written in `.ista`; nothing is computed from them. Their reader is 188 lines.
- **`@Suite` and `mock`:** the rule reads a checked body's calls, not fields. It needs body reflection, so it comes with macros, not with type functions.
- **`@MustUse`, `@Waypoint`:** behaviour sits in flow rules and lowering; only the name is library data. Stay.
- **`annotation` and `TypeName`:** these are the reflection primitive. A general "fields of `S`, each with name, type and annotations" value would subsume them at about the same size (325 lines), so no gain by itself.

## D. Derived and built-in traits

| Trait or rule | Spec | Derived by | Where, lines | Opaque reasoning | Uses |
|---|---|---|---|---|---|
| `Sendable`, `Inert` | §7.4, §8.4 | compiler | `types/traits/derived/sendability.ts` 188, `sendability-entries.ts` 22, `resolution/conformance/derived/derived-traits.ts` 111, `types/traits/trait-implication.ts` 159, over `types/properties/value-walk.ts` 289 | Yes: a parameter is sendable by what its conditions imply; implication edges between traits; a function's `Send` parameter; a closure's captures; "depends" relevance for lifetimes; recursive types assumed while decided | bounds in every generic library |
| `DataKind<M>` | §8.4, §9 | compiler | `derived/data-kind.ts` 133, `kind-bounds.ts` 134, `properties/value-kinds.ts` 147, `kind-entries.ts` 35; the data rule `rules/kinds/` 539 | Yes: associated types and `S["k"]` take their kind from bounds | |
| `Disposable` | §8.4, §16 | declared (`dispose`), found by rule | `derived/disposable.ts` 69, `rules/disposal/` 678 | Yes: "a type known by its constraints whose traits require a `dispose`" | `fn dispose` 18; 1 |
| `Encodable`, `Decodable` | §8.4, §17.4 | compiler, for a struct, enum, tuple, literal type, union of literals, host type | checker: `rules/boundary/json-forms.ts` 382, `codec-parts.ts` 85, `union-forms.ts` 41, `surface/declared/json-form.ts` 164, `json-formless.ts` 21 (693). Lowering: `synthesized/boundary/encoder.ts` 173, `decoder.ts` 305, `codecs.ts` 63, `codec-calls.ts` 64 (605). **1,298**; plus `program-interface/json-schemas.ts` 247 | The trait is a bound like any other. The derivation itself needs a known type; a generic body only asks "does `T` meet it" | hand-written `toJson`/`fromJson` 21 in std (primitives, containers); 59 in hosted-app; 0 elsewhere |
| `==`, `!=`, map keys | §10.2 "Equality is built in" | built in, no trait | `foundation/language/values/` 606, `constructs/patterns/equality.ts` 244, `surface/body/equality-fit.ts` 76, `lowering/values/operators.ts` 43 | Works on a parameter's values (§8.1) and decides conditions | everywhere |
| `Iterable` | §8.4 | declared `iterate` | `constructs/loops/iteration.ts` 113, `resolution/applying/implicit.ts` 170 (all implicit calls) | ordinary witness search | `fn iterate` 5 |
| `Stringable`, templates | §8.4, §3.1 | declared `toString`; no struct derivation | `constructs/desugaring/templates.ts` 115 | ordinary | `fn toString` 14 |
| `Default`, `Parsable`, `Convertible`, operator traits | §8.4 | declared | `conformance/witnesses/default-witness.ts` 28 | ordinary | |
| `clone`, copies | §7.2, proposal 25B | flow rule | `rules/copies/` 2,808 | a flow analysis, not a derivation | `clone(` 35; 23/26/64 |

**Which use field loops already:** none in the std. Non-test `src/stdlib` has 0 field loops (the only one is `prelude/ranges.test.ista:29`). `json.ista:5-8` says why: the two codecs "the compiler derives (`_toJson`, `_fromJson`) … since a derived form reads a type's fields and annotations". Library code doing the same job by field loops exists in examples: `examples/hosted-app/uikit/kit/component.ista:48-58` (`encodeComponent`, `handleComponent`), `examples/hosted-app/ista/appkit/tables/tables.ista:38`, `examples/FormBuilder/form-builder/forms/model.ista:137-208`, `examples/orm/library/statements/insert.ista:38-41`.

**Probes: can JSON derivation be library code today?**

- `p1`, `p3`: `fn show<S: { [_]: Show }>(self: S) -> String` with a field loop meets `Show` for every plain struct, nested ones and an anonymous struct included, and a struct's own `show` wins over it. So §21's "conformance for every struct meeting a shape at once" partly exists already.
- `p4`: a recursive struct fails: `error 5134: Field 'next: Node?' doesn't meet Show, so Node doesn't meet { [_]: Show }`. The compiler's own derivation assumes the type while deciding it (`json-forms.ts` banner); a shape met through a trait's witness does not.
- `p5`: an enum fails: `E is no struct type`. Field loops over enums and tuples are §21 future work.
- `p6`: `annotation<JsonName2, S, K>()?.name ?? K` in a generic loop works and computes as a constant; `struct{for K in keyof(S): [K]: s[K]}` rebuilds a nominal `S`.
- `p7`: a library's loop visits another module's `_private` fields, as derivation must.
- Not covered by any library form today: `@JsonSkip` (a struct comprehension "takes no `if`" and must give every field; a field's declared default cannot be read), unions of literals, host types and handles, the wording of why a type has no codec (`TraitLack`), and the JSON schema written into the program interface from the same form.

**Judgment for D**

- **JSON derivation is the best candidate.** No inference is lost: a codec is a witness, found as any is. Prerequisites: the recursive assumption for a shape met through a witness, field loops over enum variants and tuple elements, and a skip in struct comprehensions or a read of a field's default. With those, checker 693 + lowering 605 lines go, the 17 helper names in `well-known/codecs.ts` stop being a contract, and the three JSON annotations become plain std structs. Risk to measure first: build time. A derived codec is written straight as IR; a generic `.ista` one is lowered per instantiation with a pass per field (`constants-profile.md`: what a constant pays for is the functions it reaches).
- **Sendable, Inert, DataKind, Disposable: stay.** They answer for open types, feed function types and lifetimes, and are decided together with recursion. A function over fields can say "every field is sendable" only for a known struct.
- **Equality: stay.** It is defined on every value, including a parameter's.
- **The user-side gap is real.** hosted-app writes 59 one-line forwards (`fn toJson<E: Inert>(self: ListItem<E>) -> Json: encodeComponent("ListItem", self)`), each repeating the type's name though `annotation<TypeName, C>()` gives it. A blanket witness would likely remove them today; I did not try it on that code.

## E. Struct sugar and other expansions

`checker/constructs/declarations/expansion/` (1,278) is not sugar: it is the graph refusing endless instantiation.

| Mechanism | Spec | Where, lines | What it does | Inference through it | Uses |
|---|---|---|---|---|---|
| Desugared expressions: chained comparison, `is not`, range, regex literal, template, `!` | §10.2, §3.1, §10.4 | `constructs/desugaring/` 779: entries 463 (`chained-comparisons` 128, `templates` 115, `unwrap` 92, `ranges` 67, `is-not` 37, `regex` 24), mechanism 316 (`index.ts`, `core-nodes.ts`); kinds in `surface/body/sugars.ts` | "a sugar is checked as the core tree it means … nothing after checking knows it existed" | the core is checked by ordinary rules | everywhere |
| Optional chaining `?.`, `??` | §10.4 | `expressions/access/optionals.ts` 265, `inside-optional.ts` 30, `rules/flow/build/expressions/chains.ts` 128, `lowering/values/optionals.ts` 61 | reads through `None` | narrowing and expected types flow through | `?.` 4; 15/34/4 |
| Operator dispatch to `op_` functions | §10.2 | `expressions/operators/operator-calls.ts` 158, `operators.ts` 237, `logic.ts` 199, table `syntax/expressions/operators/index.ts` 167 | `a + b` calls `op_add(a, b)` | overload resolution, so yes | `fn op_` 101; 31/1/0 |
| Field defaults | §5.2 | `syntax/declarations/field-defaults.ts` 245, `lowering/tables/type-table/field-defaults.ts` 122, `types/type/fields/field-defaults.ts` 15, plus layout | a default computed where a literal leaves the field out; a field typed by its default | a field's type may come from its default | common |
| Struct literals, update copies, literal spreads | §5.2 | `expressions/structs/literal-fields/` 662, `structs.ts` 391, `literal-types.ts` 180, `literal-sources.ts` 82 | builds a struct; `S{...v, f: x}` | type arguments are inferred from the items | `{...x` 1; 32/2/7 |
| Declaration spread `struct U<S> { ...S }` | §5.2 "Spread fields" | `constructs/declarations/layout/spreads.ts` 91, `literal-fields/spread-items.ts` 109 | a struct with a parameter's fields beside its own | `S` is inferred from a literal's extra items | rare |
| Variants as functions, bare variants | §5.3 | `expressions/structs/variants.ts` 221, `constructs/variants/bare-variants.ts` 105, `patterns/walk/kinds/variant-calls.ts` 406, `lowering/values/variant-values.ts` 291 | `V(fields)` is the static `E.V` | type arguments inferred from the call; patterns and exhaustiveness | everywhere |
| Contexts (`using`) | §6.1 | `declarations/functions/contexts/` 346, `resolution/applying/context-provisions.ts` 393, `choosing/binding/signature-contexts.ts` 63, `conformance/witnesses/witness-contexts.ts` 136, `fitting/fit/conversions/contexts.ts` 102, `closures/provided-contexts.ts` 153, `types/written/context-clauses.ts` 90, `lowering/calls/contexts.ts` 124: about 1,400 | a hidden struct parameter, provided by name and inferred through the call graph | yes, inferred | `using` 23; 2/6/8; 3/37 |
| Getters | §5.2 | `access/getter-reads.ts` 84, `functions/members/getters.ts` 27 | `x.g` is the call `g(x)` | ordinary call | |
| Implicit calls (`iterate`, `from`, `_unwrap`, `dispose`, `onAwait`, array patterns) | §8.4, §11.3, §16 | `resolution/applying/implicit.ts` 170, names in `well-known/implicit-calls.ts` | constructs call std functions by name | ordinary resolution | |

**Judgment for E**

- **The six desugared expressions are macros already**, and the only place where code-producing functions would fit with no inference lost: the 463 lines of entries could be std code once a function can return code, with the 316-line mechanism generalized (the macro spike reused it: `macros.md` "Checking syntax as other code: desugaring"). They are triggered by syntax, so each needs a hook from a token form to a function. Gain is small and the diagnostics rewording per sugar must be kept.
- **Everything else stays.** Each item either carries inference (literals, variants, contexts, operators) or narrowing (`?.`), or decides layout and persisted values (field defaults).
- **Declaration spread** is the one struct form a type function could express ("the fields of `S` plus these"), but `S` is inferred through it, so it stays too.

## Ranked candidates to move

Ordered by compiler lines removed for inference lost. "Lines" as counted above.

| # | Candidate | Lines | Inference or generic checking lost | Needs first |
|---|---|---|---|---|
| 1 | JSON codec derivation, the three JSON annotations, then JSON schemas | 1,298 (1,545 with schemas) | none | recursive assumption for a shape met through a witness (`p4`); field loops over enums and tuples (§21); a skip or default read in struct comprehensions; a build-time check |
| 2 | Annotation placements and diagnostic hints as checks the annotation's own struct declares | up to 475 (`placements.ts` 188, `hints/` 287) | none | reflected declaration; a diagnostic reported from library code |
| 3 | Desugared expressions as std code macros | 463 of 779 | none | functions returning code; syntax hooks; rewording kept |
| 4 | Type `match` as compile-time functions over reflected types | 2,513 | none at call sites; early reduction in generic bodies, the static endless-reduction verdict, union distribution | reflection of every type form, packs included; fuel; a decision on "checked once" |
| 5 | Not a removal: every future type operator (§21 key filters, renames, optional fields, annotated keys) as a function instead of a kind | 350–600 avoided each, and a row in about 21 tables | the result is opaque in generic bodies, where a built-in kind could be reasoned about | compile-time functions returning types |
| 6 | `@Suite`, `mock`, `handle` checks | part of 423 | none | reflection of a checked body's calls |
| 7 | `annotation`, `TypeName` folded into one reflected-fields primitive | 325, about neutral | none | the primitive |

Candidate 4 removes the most but is the only one that changes what a generic body can know. Candidates 1–3 remove about 2,200 lines with nothing lost.

## Stay built in

- **Inference, fitting, the type algebra, conformance** (6,055 + 3,408 + 2,475 + 3,853): the reason the rest can be opaque.
- **Type conditions, shapes, `within`/`exactly`/`extends`** (5,805): what a body knows of a parameter.
- **`keyof`, key sets, member parameters, `S[K]`, mapped struct types** (about 2,000): inferred through, checked against in generic bodies, and the reflection surface itself.
- **Literal types, unions, packs:** inferred.
- **Associated types:** bounds and kinds read them; small.
- **Field loops, comprehensions over fields, decided conditions** (about 2,400 + 500): generic bodies are checked through them once; they are what library derivations are written in.
- **Sendable, Inert, DataKind, Disposable:** answered for open types; tied to function types, marks and lifetimes.
- **Equality and map keys:** defined on every value.
- **`lifetimes`' annotations:** already data in `.ista`; the reader is 188 lines.
- **Field defaults, struct literals, variants, contexts, operators, optionals:** carry inference or narrowing, or decide layout.
- **Copies and `clone`, disposal, must-use:** flow analyses, not derivations.

## Duplication and double standards met on the way

1. **Type-level and value-level twins.** A mapped struct type (`mapped-fields.ts`) and a struct comprehension (`struct-comprehensions.ts`, `givesKeysOf`) both mean "a struct by a set of keys", implemented apart; `key-sets.test.ista` has to write `struct{for F in keyof(Pick<R, K>): [F]: r[F]}` to connect them. Field iteration has four surface forms (two loop headers, array and struct comprehension).
2. **JSON derivation is written in TypeScript though the std can write it.** One model (`DerivedForm`), three TypeScript writers (encoder, decoder, schemas), and 17 `.ista` helper names mirrored in `well-known/codecs.ts` so IR can call them. The blanket witness in `p1`/`p3` is the same thing in ten lines for plain structs. Against the project rule "Prefer .ista impl over builtin/ts implementation".
3. **Two ways to say one trait implies another.** `trait X extends Y` in the language, and hard-coded edges in `types/traits/trait-implication.ts` (Encodable/Decodable ⇒ Sendable ⇒ Inert and `DataKind`). `json.ista` says it in a comment: "Each implies Sendable". The banner states the split is deliberate; it is still two mechanisms.
4. **An annotation's name is listed in up to four tables:** `wellKnown`, `known`, `placements`, `hintCodes`. The meaning of the JSON three is split over `rules/annotations/index.ts` (`jsonNameOf`), `rules/boundary/json-forms.ts` (skip, big int) and `placements.ts`, with `maySkip` passed back from one to the other.
5. **Three ways to read a field's annotations** (syntax presence, struct head, full value): `type-level-annotations.md` §7.
6. **Constants: calls compute, operators do not** (`1 + 2` is 5026 though `+` is `op_add`): `type-level-annotations.md` §7.
7. **`@HoldsAlive` on a std function with a body "stands for the body"**: a trusted claim overriding the analysis, checked only for placement.
8. **Operator names live in three places:** `well-known/implicit-calls.ts`, `syntax/expressions/operators/index.ts`, and the prelude's traits.
9. **Run-time re-rolling of alike passes** is an optimization inside lowering (`field-loops/aligned.ts` 211, `run-time-loop.ts` 119), beside `compiler/optimizer/` (760).
10. **Decided conditions** are decided at check and per instantiation, but by one shared rule (`decidedByRoutes`). Checked; not a duplicate.
11. **User code hand-derives:** hosted-app's 59 forwarding `toJson` witnesses, each naming its own type as a string.

## Not determined

- How often examples rely on a type `match` reducing early inside a generic body; I read the rule and the tests, and did not measure uses.
- Whether the type patterns of a type `match` (`types/written/patterns/`, 673) share their matching with value patterns (`constructs/patterns/`, 5,341) or repeat it.
- Build-time cost of a library JSON codec against the IR-written one; no prototype.
- Whether hosted-app's 59 forwards can become one blanket witness today (generic components, `any(Component<E>)` nodes); probed only on toy structs.
- Whether the 5134 on a recursive struct through a witness is a missing assumption or a deliberate limit.
- Exact per-kind row counts in shared tables for each operator; the "about 21 files" figure is the earlier doc's.
- Uses in `website` pages are counts of lines in `.md`, prose included, so they overstate code.
- Line figures for mechanisms woven through many files (associated types, packs, literal types) cover only their dedicated files.
- No part of `npm test` or `verify` was run.
