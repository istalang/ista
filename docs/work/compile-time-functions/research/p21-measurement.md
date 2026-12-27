# P21: the literal reader, measured

Measured on `a995956140` with three switches added for the measurement and removed again (nothing of them is
committed): the reader off (every constant and annotation value lowered and run), the runner in the caller's thread,
and the worker started when the runner is made. Built `dist`, wall time of `node dist/cli/main.js`, rounds interleaved,
medians; the machine was busy (load 12 to 30), so whole-command times of `ista check` move by more than the reader
does. "In evaluate" is the time inside `ConstantEvaluator.evaluate` (lowering, writing, the run, the wait for the
worker), summed over the command, which the load moves far less.

## What the reader saves

| Command | Values read / run today | Reader on | Reader off | Off, worker started early |
|---|---|---|---|---|
| `ista verify`, `examples/hosted-app/uikit` (a manifest) | 1 / 0 | 739 ms | 887 ms (+148) | +36 ms in evaluate |
| `ista verify`, `examples/orm/shop` | 1 / 0 | 788 ms | 956 ms (+168) | not timed |
| `ista fmt --check`, uikit | 1 / 0 | 931 ms | 1,120 ms (+189) | +56 ms in evaluate |
| `ista check`, uikit | 15 / 0 | 5.6 s | +106 ms, in the noise; 220 to 285 ms in evaluate | 106 ms in evaluate |
| `ista check`, `examples/orm/shop` | 46 / 20 | 7.1 s; 1,272 ms in evaluate | 1,463 ms in evaluate (+190, 2.7%) | not timed |
| `ista check`, the showcase | 40 / 2 | 8.0 s at best | 8.2 s at best, in the noise | not timed |

- **A value costs about 4 ms to run** once anything has run: 46 more values on the shop are +190 ms; 15 on uikit are
  about 70 ms in the caller's thread.
- **The first run costs about 140 ms more, and that is the worker's start**, not the value: the manifest's one value
  is 172 ms in evaluate on the worker and 33 ms in the caller's thread.
- **Started when the runner is made**, the worker loads while the command reads and parses: the manifest's value is
  then 36 ms, what the caller's thread takes, and a command that runs nothing is no slower (857 against 859 ms,
  5,722 against 5,959).

So the reader saves 150 to 190 ms on a command whose only value is a manifest's, because of when the worker starts,
and 1% to 3% of `ista check` otherwise.

## What changes with the reader off

Quick files run with it off: conformance chapters 3, 4, 5, 8, 13 and 19, `checker/rules/annotations`,
`constructs/declarations/constants`, and `orm-table-growth.slow.test.ts`: 2,061 tests pass, 5 fail.

- Three assert how many values run (`constant-call-reaches.test.ts`, `constant-calls.test.ts`): theirs to restate.
- `const g = fn() -> Int: x`, `fn f() -> Int: g()`, `const x: Int = f()` reports 5027 at `g` and at `x`, where `g`
  was read and only `x` reported: `g` is run now, so it is an item on the cycle, and a cycle is reported once for
  each item on it.
- `const w = Wide{}` of 240 defaulted fields grows 5.78 times from 60, over the test's 4.5: the run meets the
  quadratic register names of tracker B966, which the reader hid. Fixing B966 is the answer, not the reader.
- Not seen in these files, from the reviews: an annotation naming a type parameter is always computed per instance
  (`AnnotationValue`'s `shared` kind is then only the fieldless marker's), and the toolchain's own annotations naming
  one in a literal would be 5914. `annotation-values-run.slow.test.ts` (2 of 204 run) has nothing left to hold.

## The two proposals of the plan

1. **Delete the reader**, and start the worker when a command makes its runner (one line in
   `side-runs/worker-runner.ts`).
   - Removes `literal-value.ts` (280), `literal-variants.ts` (112), their property test (125),
     `annotation-values-run.slow.test.ts` (82), and the `shared`/`perInstance` split in `rules/annotations/value.ts`
     down to the marker's case: about 400 lines of source and 200 of tests.
   - Costs 35 to 55 ms on a manifest command (P3's criterion was 100), about 4 ms a value elsewhere, the two
     reports above, and B966 shown on a 240-field literal until it is fixed.
   - One producer of values, as design.md's invariant 9 says.
2. **Cut it to the design's reader** (literals, tuples, arrays, structs of them; about 130 lines).
   - A manifest is `Package: … links: { "/lib/contract": Source.Path(dir: …) }`, a variant and a map: it would run,
     so the cut reader saves nothing where the reader saves anything, and the early start is needed anyway.

**Recommendation: 1.** With the worker started early the reader has nothing left to buy.

Not measured: the editor's recheck (a `Workspace` keeps its runner, so no start is paid per edit), a browser host
(no worker, the caller's thread).
