/**
 * What the values a step builds cost in fuel (§14, *Budgets*), so that fuel is the one budget: a
 * step keeps no more than it spent, and one building without end runs out of fuel before its host
 * runs out of memory.
 *
 * - **The invariant: a unit stands for at most about 16 bytes kept**, 32 where every part is a
 *   small `Int` nothing else holds. A part, an array's item or a struct's field, costs the one unit
 *   it always did: its slot takes 8 to 10 bytes. The weights below price what takes more, measured
 *   in V8 with a million of each kept (2026-12-26): a value's own record about 90 bytes, whatever
 *   its kind and though it holds nothing; a map's entry about 200, with its pair, its place in the
 *   key table and its share of the table's growth.
 * - **`Int`s are outside it** (§14): an operation on them costs its one unit however large they are,
 *   so a step computing huge ones is bounded by its host's heap alone. Charging each result by its
 *   size was measured and rejected: a size check on every `+`, `-` and `*` made the Int loop
 *   benchmark 38% slower (1.14–1.19 ms a turn to 1.59–1.66, three interleaved rounds), for a case
 *   that goes once `Int` is a bounded integer.
 * - **One price per kind of growth, read by whatever makes it grow**: the code building a value
 *   (codegen/control/built-units.ts), a copy made for a write and a value a native built, as it
 *   enters the run (runtime/run/holders/lifetimes/), and a map taking an entry, however it comes
 *   (./values/index.ts). A new way to grow a value reads these; it never picks a number.
 *   - Rejected: a second budget counting bytes kept, with a failure of its own: another counter
 *     checked at every construction for what fuel bounds already.
 */

/** A value's own record: a tuple, a struct, a variant, an array, a map, a closure or a cell. */
export const recordUnits = 6;

/** An entry a map takes: its pair and its place in the key table. */
export const entryUnits = 13;
