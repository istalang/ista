/**
 * Whether somebody wrote the code of a function-table entry in the program's own packages
 * (definition/tables/functions.ts `written`): the one reading of it, so a trace, a wait and the
 * record tell the same code apart. Where an entry lies is definition/run/entry-paths.ts's.
 */

import type { RunTables } from '../../../../definition/run/run-tables.ts';

/**
 * Whether entry `index` of `program` is code somebody wrote in the program's own packages: a line
 * that really ran, as a site names one.
 */
export function isWritten(program: Pick<RunTables, 'functions'>, index: number): boolean {
  const entry = program.functions[index];
  return entry?.kind === 'code' && entry.written === true;
}
