---
description: debts loc-reduction made or found, a line each, for the lead to settle into tracker rows before the task is done
---
Settled: P5 QA's is tracker row B937, P21's `_` cascade is B939, P13 QA's is B941.

- P15 review: `ProgramChecker`'s hand-written forwarders stay (the plan's bullet is unmet). P15 measured only the destructuring form; unmeasured is exposing the units as `json`, `keys` and `lookup` are (`checker.layouts.fieldsOf`), which drops each forwarder and its second declaration for mechanical call-site rewrites. Start with `Layouts` (ten members, about 70 call sites) and keep it only if the net is negative.
- P18 QA, older than p18: a union with one open member left nothing lets a `&` place narrower than the parameter through, and the run dies: `fn f<T>(x: &(T | String), esc t: T): x = t`, `let p: String`, `f(&p, 1)`, then `p.length()` is `Unreachable`; likewise `&(T?)` given a `None` place.
- P18 review, older than p18: one variable standing whole beside a fixed member takes a type parameter that may turn out to be that member, so a generic body takes a case its instantiation doesn't. `type Un<X> = match X:` with `case Box<infer R | None>: Int` and `case _: String`, `struct Kept<X> { u: Un<X> }`, `fn asInt<T>(h: Kept<Box<T?>>) -> Int: h.u`: `asInt<None>` given a `Kept<Box<None>>{ u: "no" }` checks clean and lowering throws `Unreachable`.
