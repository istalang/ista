---
description: ?., ?->, ?? and !, and optional chains; read before changing optional operators
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-11-23
last_updated: 2026-12-17
tags: [language, spec]
---

# 10.4 Optionals

**Optionals.** Three operators work without a `match` on a `T?`, any union holding `None`, and act on its other members, the `T`, which allows only what a union does when it is one itself (§4.2). They work alike on `None` itself, whose value is always `none`, and on a type whose `any` member took `None` whole (§4.2), such as `any(Sendable)`, which is its own `T`:

- `a?.b` reads the field `b`, or the element `a?.0` of a tuple, or calls a method as in `a?.m()`, or a field of a function type as in `a?.f(x)` (§6.4), when `a` isn't `none`, and yields `none` otherwise. The result is optional. `a?->b` does the same for a field behind an optional shared struct (§10.2), `f?.(x)` calls the function inside an optional `f`, as in `hooks.onDone?.(event)`, and `xs?.[i]` indexes an optional container, evaluating the arguments or the index only when there is one. `?.` never scans before a `.`, so `f()?..5` is a range from `f()?` (§3.1).
- `a ?? b` yields the value inside `a`, or `b` when `a` is `none`; `b` is evaluated only then. Where `b` has type `T`, so does the result, and where it has `T?`, the result is a `T?`, so `a ?? b ?? c` reads left to right. Otherwise the result is the join of `T` and `b`'s type (§4.2), the value inside `a` converting into it too: `x ?? "b"` is a `String` for `x: "a"?`. The two agree as values beside each other do (§8.1), the value inside `a` only guiding `b` and never expected of it: for a `maybe() -> ("low" | "high")?` and a `level() -> "low" | "high"`, `maybe() ?? (if c: "other" else: level())` is a `String` and `maybe() ?? (if c: none else: level())` a `("low" | "high")?`, and `xs ?? []` is an `Array<Int>` for `xs: Array<Int>?`. `a` itself is read first and alone, whether it is an optional deciding what `??` does, so a literal written in it is held by nothing in `b`: `opt(Box{v: "high"}) ?? Box{v: level()}` is a `Box<String>`, for an `opt<T>(value: T) -> T?`. Where they have none, or theirs doesn't fit what is expected, an expected type that holds both decides, as it does for a `match`'s arms (§10.1): `const v: Int | String = n ?? "b"` checks for `n: Int?`, and `const l: "a" | "b" = x ?? "b"` for `x: "a"?`. Passed to a call, as its argument or inside one, sides with no join agree as the parameter takes them, `take(n ?? "b")` and `takeAll([n ?? "b"])` for a `take(v: Int | String)` and a `takeAll(v: Array<Int | String>)`; sides that join give their join there, whatever the parameter is, so `lits(x ?? "b")` is refused for a `lits(v: "a" | "b")` and wants `(x ?? "b") as "a" | "b"`. With none of these, `b` is an error.
- `a!` yields the value inside `a`, and panics with "Force-unwrapped none." when `a` is `none` (§12). On a `Result` it yields the `Ok`'s value, and panics on an `Err` with its error written as text, an `Error`'s message (§12): `Int.parse("12")!` is `12`. The error must be `Stringable`; otherwise `!` is refused, and `match` handles the `Err`. On an optional holding a `Result`, `!` can't tell which of the two to take and is refused, as `?` is (§12). It is postfix, beside `?`, and unwraps a whole optional chain before it: `a?.b!` is `(a?.b)!`. Every use is warned about, since `??`, `?`, `is` or `match` handles the `none` or `Err` it would panic on, except in a test module (§18) and a standard module, where `!` is how code takes a value it expects. A panic of `!` is reported where the `!` stands. `x!=y` scans as `x != y`, so an unwrapped operand of `==` needs a space or parentheses: `x! == y`.

A difference over a boxed type keeps its presence test when its exclusions leave `None` in the type. For example, `any(Sendable) - Int` still admits `none`. Reading a present value also preserves the exclusion of `Int`. A type parameter whose instantiations can exclude `None` requires an explicit optional such as `T?`.

On a value whose type provably never holds `none` they do nothing and are warned of (5406), as in Kotlin and Swift, since a test before them commonly rules `none` out (§11.3): `x ?? f()` is `x`, never calling `f`, `x?.b` reads `b` as `x.b` does, its value still optional, and `x!` is `x`, warned of once. A type parameter may hold `none`, so `x ?? y` on a `T` is neither warned of nor an error. A `?.` or `?->` starts an **optional chain**: the links after it, such as `.c`, `.0`, `[i]`, `.m()` and `->c` in `a?.b.c`, `a?.b.0`, `a?.b[i]`, `a?.b.m()` and `a?.b->c`, work on the value inside, and when a `?.` or `?->` meets `none` the whole chain is `none`. Each reaches inside the one optional before it, so an optional read further along needs its own: `a?.b?.c` when `b` is optional too. Parentheses end a chain, and so does a prefix `*`. The chain's value is converted into `T?` once, at its end, and `T??` is `T?` (§4.2), so results never nest. A value read through `?.` or `?->` is a copy (§7.2), not a place (§7.3), so a chain can't be assigned to, nor be the receiver of a method taking `&self`.

`??` can't be mixed with `and` or `or` without parentheses, as in JavaScript. Postfix `a?` uses the same presence test as `??` and returns early on `none` (§12). `a?.b` starts a chain. Write `(a?).b` to propagate first and then read `b`.

```ista fragment
const limit: Int = m.get("limit") ?? 50_000
const role: String? = verdict?.role
```
