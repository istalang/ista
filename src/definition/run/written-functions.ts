/**
 * A function's JavaScript kept free of its program's numbering (docs/arch/codegen.md), so the
 * programs a build runs beside the one it builds (side-programs.ts) write each function they share
 * once: lowering keeps a slot beside each entry it keeps for them (compiler/lowering/tables/kept/),
 * the code generator fills it the first time a program holding the entry is written
 * (codegen/written-functions.ts), and every later one's code is that text with its own numbers.
 *
 * - **A reference is named by what every program holding the entry agrees on:** a function, a
 *   type or a dictionary by its key's number (`functionKeys`, `typeKeys`, `dictionaryKeys`), a
 *   constant by its place among those the
 *   entry refers to, in the order its schema is walked (definition/references.ts), since a
 *   constant has no key and its text spells its program's numbers.
 * - **Kept for one way of writing:** as the build's runner writes code, each register named by its
 *   index (codegen/registers/names.ts), for a program left unfolded, where an entry's dictionary, if it
 *   reads one (a field loop's passes), is its own.
 */

/** A piece of a written line: text as it is, or a reference whose number a program fills in. */
export type WrittenPart = string | WrittenReference;

/** What a written function names in its program's tables (the banner). */
export type WrittenReference =
  /** The function itself. */
  | { readonly kind: 'self' }
  | { readonly kind: 'function' | 'type' | 'dictionary'; readonly key: bigint }
  | { readonly kind: 'constant'; readonly at: number };

/** One code entry's function, each line in parts, and the instruction each line runs (-1 for none). */
export interface WrittenFunction {
  readonly lines: readonly (readonly WrittenPart[])[];
  readonly instructions: readonly number[];
}

/** Where one kept entry's function is kept once written. */
export interface WrittenSlot {
  written: WrittenFunction | undefined;
}

/** The slots of a program's kept entries, each by its function key's number. */
export type WrittenSlots = ReadonlyMap<bigint, WrittenSlot>;
