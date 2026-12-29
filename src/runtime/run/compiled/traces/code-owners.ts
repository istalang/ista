/**
 * Whose code a function entry is, as a run asks it: its program's author's (the mark lowering
 * wrote, definition/tables/functions.ts `authored`), or the program's own as against the std's
 * (its module's name). The one reading of each, so a trace, a wait and a commit tell the same
 * code apart.
 */

import type { RunTables } from '../../../../definition/run/run-tables.ts';
import { stdRoot } from '../../../../foundation/language/names/path-segments.ts';

/** Whether entry `index` of `program` is its author's own code (tables/functions.ts `authored`). */
export function isAuthored(program: Pick<RunTables, 'functions'>, index: number): boolean {
  const entry = program.functions[index];
  return entry?.kind === 'code' && entry.authored === true;
}

/**
 * Whether entry `index` of `program` is code of the program's own packages, its author's or a
 * library's: any code but the std's, which is the language's and its runtime's own.
 */
export function isProgramCode(
  program: Pick<RunTables, 'functions' | 'modules'>,
  index: number,
): boolean {
  const entry = program.functions[index];
  const module = entry?.kind === 'code' ? program.modules[entry.module]?.id : undefined;
  return module !== undefined && !module.startsWith(`${stdRoot}/`);
}
