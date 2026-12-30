/**
 * Which function-table entries somebody wrote, and which of those a recording build tells
 * statement by statement: the one reading of each, over a Definition's entry and a run table's
 * alike (they carry the same marks), so lowering's claim, validation, the optimizer, codegen and
 * a run can't read it two ways.
 */

import type { CodeFunction, FunctionDefinition } from '../tables/functions.ts';

/** The marks saying whose code an entry is, as a Definition's and a run table's both carry them. */
interface Marked {
  readonly kind: string;
  readonly authored?: true | undefined;
  readonly library?: true | undefined;
}

/**
 * Whether `entry` is code somebody wrote of the program's own packages, its author's or a
 * library's: neither the std's nor what lowering built.
 */
export function isWrittenEntry(entry: Marked | undefined): boolean {
  return entry?.kind === 'code' && (entry.authored === true || entry.library === true);
}

/**
 * Whether `entry` is told statement by statement as it runs (docs/arch/definition.md,
 * "Recording"), the one reading of it: written, and listing its variables, which only a
 * recording build's entries do.
 */
export function isToldByStatement(entry: FunctionDefinition): entry is CodeFunction {
  return entry.kind === 'code' && isWrittenEntry(entry) && entry.variables !== undefined;
}
