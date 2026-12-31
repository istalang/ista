/**
 * Where a function-table entry of a run's tables lies: the canonical path of its module, or, of
 * an extern, its key, which begins with the path of the module declaring it
 * (../keys/extern-key.ts). Whose code that is, the path alone says
 * (foundation/language/names/code-owner.ts).
 */

import { unreachable } from '../../foundation/structures/unreachable.ts';
import type { RunTables } from './run-tables.ts';

/** The canonical path entry `index` of `program` is of. */
export function entryPath(
  program: Pick<RunTables, 'functions' | 'modules'>,
  index: number,
): string {
  const entry = program.functions[index] ?? unreachable(`No function is ${index}.`);
  const path = entry.kind === 'code' ? program.modules[entry.module]?.id : entry.key;
  return path ?? unreachable(`Function ${index} is of no module.`);
}
