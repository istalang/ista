---
description: what a program's top level may hold and which values top-level constants may compute; read before adding a kind of declaration
owner: tech-lead
status: active
applies_to: ista
last_verified: 2026-11-23
last_updated: 2026-12-26
tags: [language, spec]
---

# 5.1 Top-level declarations

A program consists of imports, structs, enums, traits, type aliases, functions, `extern` declarations and constants. There are no top-level variables or statements.

A top-level `const`'s initializer is a **constant expression**: any expression a function body may hold, an operator, `not`, a comparison, an `if`, a `match`, a field or an index read, a template, a spread, a construction with its defaults, a call of an unmarked function (§9.1), a generic one included. The build runs it whole, once, while it checks the program, as simple code, and the constant holds what the run gave: `const limit = 60 * 1000`, `const users = tableOf<User>("users", indexes: [["email"]])`, `const home = Card<Did>{title: "Home", children: [Stat{label: "Days"}]}` with `children: Array<any(Component<Did>)>`. The constant has no run-time initialization. A field's default (§5.2), a context constant's initializer (§7.1) and an annotation's value (§5.5) are constant expressions too, each computed as its section says. Expected types guide construction, including union members (§4.2) and unqualified variant names (§5.3).

```ista
enum Bound:
    Open
    Inclusive(at: Int, label: String = "end")

const last: Bound = Inclusive(-1)
const bounds = [Bound.Open, last]
```

**What it may reach.** The run gives what every build in one environment gives alike: it can't read the clock, draw random values, write to the log, read its instance's name (`runtime.id()`) or call a host's extern (§17.2). Code reaching a function that does is an error at the constant before anything runs, naming the calls to it (5981, §5.5: the std's carry `@CompileTime{false}`, as a function of a program's own may), in a branch the run would not take too; it may read time-zone data and `runtime.version()`. It is simple code, so it calls nothing marked and reads no context constant (§7.1), which the call rule reports where it is written (§9.1). It runs on a fuel budget (§14), which a build may raise (§17.3); a run that spends it, or panics (`todo()` included), is an error at the constant with its message and trace, which names the function that failed. An `Error` it builds holds the trace of where the build ran it (§12), as a template's values call `toString` then (§3.1). A constant reading one whose run failed reports nothing more.

**What it may hold.** The value is kept as data, so it is a literal's, `none`, a tuple, a struct, an enum variant, an array, a map, a union's member or a value of an `any` type (§8.3) built of these, or a function value: a function it names (§6.4), which runs as itself, a top-level or static one, a variant as its enum's function, or the function a trait's requirement named on a type parameter is where the instance is known, as `load: fn(Int) -> P = P.load` in `Page<Home>{…}` is `Home.load` (§17.3, §19.2); a lambda its initializer writes that captures nothing, which may read other constants; and either converted to a function type it fits, a plain one where an async one is expected or one converted part by part (§6.4, §8.1). What only a running instance holds is an error at the constant (5973): a shared value (§5.4), a future, a lambda that captured what the run built, a function value dispatching on a value at run time. It is read as a value, so no codec of it runs.

Indented literals (§3.2) are expressions as any. A top-level `const` may destructure its value as a local one does (§4.5), making each name a constant of its own. A context constant, `ista const`, holds one value per context (§7.1). A package's manifest, `package.ista` (§13.2), is a module as any: its constants are computed as any are.
