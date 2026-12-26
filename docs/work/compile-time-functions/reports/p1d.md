---
status: done
---
PHASE p1d — done
SHIPPED:      `annotations<X, S, K>()` and `annotations<X, S>()` in the prelude: every annotation whose type converts
              into `X`, in the order written, as `Array<X>`. An `any` type reads by trait, one of a trait requiring
              nothing reads all, a struct type those of it, a union those of its members; `[]` for none, for an
              anonymous struct and for a type no declaration makes; `TypeName` never among them. Per instantiation and
              field loop pass, held by a constant, refused (5909) while a type argument is open, 5961 for a cycle, a
              function value of it. `@References<Customer, "id">`, the wrong key (5131 where written) and
              `@DefaultValue{0}` / `@DefaultValue{"a"}` already held on main; tests now state them.
              One home decides who is read (`annotationsRead`, annotation-answers.ts); each reader converts as it
              converts any value: lowering by `fittedIn`, the constant walk by `fittedBy`. `AnnotationQuery` is
              `{ read: 'one' | 'every', asked, subject, target }`.
              Spec §5.5, §5.1, §19.1, cheat sheet, site reference page, skill std reference, reuse index.
DEVIATED:     Approved by the human through the lead: `X` is an ordinary type (`annotations<any(Refers), …>`), since a
              trait is no type argument (5019); "all" is an `any` of a trait requiring nothing, since `any({})` is
              error 5815. plan.md and design.md carry it on the task branch; this branch's copies are the old wording.
PLAN IMPACT:  P3 deletes the walk's reader (`rules/computation/annotation-calls.ts`) with the rest; lowering's stays.
              P3's "a value held in an `any` always runs" covers `annotations<any(X), …>` in a constant.
              P5 reads ORM annotations by `annotations<any(Trait), S, K>()`.
              `arrayOf` (`lowering/values/array-values.ts`) is now the one builder of an array of registers (the
              reviewer's finding): literals, rest parameters, synthesized bodies and this read go through it.
DEFERRED:     none
DEBT FILED:   none
QA:           "VERDICT p1d: pass. No violations against the amended §P1d (annotations<any(Trait),…>; the amendment is
              on the lead branch, this branch's plan.md/design.md still have the old wording).
              Tests added (committed f24ec40145): test/conformance/05-declarations/05-annotations/annotations-across-instances.test.ista — a generic annotation found by trait at each type argument, a field default per instantiation, each read a fresh value.
              Ran: build, conformance (10532 passed), npm test (14206 passed), ad-hoc probes (cycles, constants, generic X, field loops).
              UNCOVERED: full verify (lead's). ROOT CAUSES: none."
REVIEW:       Round 1: "VERDICT: changes required (all small; the design is sound)": the array-emitting copy, forms
              mapped before the choice, the docstring's `any({})`, the site example's braces, an annotation converting
              into several union members dropped silently, §5.1 and 5026 not naming `annotations`.
              Round 2: "VERDICT: approve. Every finding is resolved, by reading the diff; I ran no tests. […] One thing
              for the test run to confirm: `collectedArray` now passes a nested collected array through `code.take` and
              takes items after all registers are read. `take` keeps an owned value used once, so I expect no change in
              the code written. No new findings, no debt filed. Architecture doc still accurate."
RISK:         - An annotation whose type converts into several members of a union (`any(A) | any(B)`, a type meeting
                both) is left out silently, where a value given so is error 5222. Stated in §5.5 and tested; an error
                would need a report per instantiation. The human may prefer the error.
              - A constant refuses an `annotations` read whose conversion only the runtime makes (5026), until P3.
              - `arrayOf` serves every array literal: QA's quick tier passed after it; slow tier and byte-identity of
                builds not checked (the lead's full run).
              - Lint as a whole was run once before the review fixes; after them only biome on the changed folders,
                depcruise, cohesion and citations.
