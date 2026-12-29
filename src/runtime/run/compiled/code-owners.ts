/**
 * Whether a function entry is its program's author's own code, as a run asks it: the mark
 * lowering wrote (definition/tables/functions.ts `authored`), read in one place, so a trace and a
 * wait tell the same code apart.
 */

import type { RunTables } from '../../../definition/run/run-tables.ts';

/** Whether entry `index` of `program` is its author's own code (tables/functions.ts `authored`). */
export function isAuthored(program: Pick<RunTables, 'functions'>, index: number): boolean {
  const entry = program.functions[index];
  return entry?.kind === 'code' && entry.authored === true;
}
