/**
 * What the values a step builds cost in fuel (§14, *Budgets*): a step building values without end
 * runs out of fuel before its host runs out of memory.
 *
 * - **The invariant: a unit stands for at most about 16 bytes kept**, 32 where every part is a
 *   small `Int` nothing else holds. A part, an array's item or a struct's field, costs the one unit
 *   it always did: its slot takes 8 to 10 bytes. The weights below price what takes more, measured
 *   in V8 with a million of each kept (2026-12-26): a value's own record about 90 bytes, whatever
 *   its kind and though it holds nothing; a map's entry about 200, with its pair, its place in the
 *   key table and its share of the table's growth.
 * - **Two things are outside it** (§14), each a unit or less whatever its size: a string `+` joins,
 *   which the engine joins without copying and writes out whole only at its first read, and an
 *   `Int`. Pricing either by size was rejected: a size check on every `+`, `-` and `*` of `Int`s
 *   made the Int loop benchmark 38% slower (1.14–1.19 ms a turn to 1.59–1.66, three interleaved
 *   rounds), and a join priced by its result makes appending in a loop quadratic for a string
 *   that, dropped, keeps nothing. What a run keeps of them its host bounds: the toolchain runs a
 *   build's own calls in a worker of a fixed memory limit (cli/commands/side-runs/worker-runner.ts).
 * - **One price per kind of growth, read by whatever makes it grow**: the code building a value
 *   (codegen/control/built-units.ts), a copy made for a write and a value a native built, as it
 *   enters the run (runtime/run/holders/lifetimes/), and a map taking an entry, however it comes
 *   (./values/index.ts). A new way to grow a value reads these; it never picks a number.
 *   - Rejected: a count of bytes kept beside fuel, with a failure of its own: another counter
 *     checked at every construction for what fuel bounds already.
 */

/** The most bytes a unit of fuel stands for of what a step builds (the invariant above). */
export const mostBytesPerUnit = 32;

/** A value's own record: a tuple, a struct, a variant, an array, a map, a closure or a cell. */
export const recordUnits = 6;

/** An entry a map takes: its pair and its place in the key table. */
export const entryUnits = 13;

/**
 * What a value of `kind` costs as it is built of `parts`: its record, and a unit for each part
 * moved in; a map's entries are spent as it takes them, so it moves none in.
 */
export function nodeUnits(kind: string, parts: number): number {
  return recordUnits + (kind === 'map' ? 0 : parts);
}

/**
 * Whether a value of `kind` and no more than `parts` holds nothing and never will, a collection
 * apart, which grows: a literal shares the pool's own, at no cost, as a bare one is the constant.
 */
export function isPartless(kind: string, parts: number): boolean {
  return parts === 0 && kind !== 'array' && kind !== 'map';
}
