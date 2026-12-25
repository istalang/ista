# Debts

- A top-level constant calling `some`, `every`, `any` or `all` on an array with a named function passes checking, then `ista test` crashes with `LoweredMistake: A constant lowered code reads has no value.` (also on main before P5). `const x = [1, 2].some(even)`, `fn even(n: Int) -> Bool: n % 2 == 0`, read by a test.
