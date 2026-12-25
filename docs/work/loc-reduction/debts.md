---
description: debts loc-reduction made or found, a line each, for the lead to settle into tracker rows before the task is done
---
Settled: P5 QA's is tracker row B937, P21's `_` cascade is B939, P13 QA's is B941, P16's are Q264, Q265, Q267, Q268, P23's B942, B943, P18's B944, B945.

- P15 review: `ProgramChecker`'s hand-written forwarders stay (the plan's bullet is unmet). P15 measured only the destructuring form; unmeasured is exposing the units as `json`, `keys` and `lookup` are (`checker.layouts.fieldsOf`), which drops each forwarder and its second declaration for mechanical call-site rewrites. Start with `Layouts` (ten members, about 70 call sites) and keep it only if the net is negative.
- P19 review: Q245 is closed for function values only. A callable struct's failed call is still named by its desugaring, receiver counted: `c(1, 2)` on `fn op_call(self: C, x: Int)` is 5004 "'op_call' takes 2 arguments, found 3.", and `c(1) { 2 }` is 5641 at 'op_call', while a context report of the same call names it 'c' (`fillCalleeContext`, `applying/context-provisions.ts`). Three sites still choose the fallback for a callee with no name: `valueNamed` ("a function value"), `MadeValueCall.name` (its type), `fillCalleeContext` (the declaration's name). Narrow Q245 to this instead of removing the row.
