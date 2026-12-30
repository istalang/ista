/**
 * Whose code a function-table entry is, as a run asks it (foundation/language/names/code-owner.ts),
 * and whether somebody wrote it (definition/tables/functions.ts `written`): the one reading of
 * each, so a trace, a wait, a commit and the record tell the same code apart. An entry lowering
 * built (a struct's fields' defaults) is its module's owner's, though nobody wrote it.
 */

import type { RunTables } from '../../../../definition/run/run-tables.ts';
import { type CodeOwner, ownerOf } from '../../../../foundation/language/names/code-owner.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';

type Program = Pick<RunTables, 'functions' | 'modules'>;

/** Whose entry `index` of `program` is: code by its module, an extern by who declares it. */
export function whoseEntry(program: Program, index: number): CodeOwner {
  const entry = program.functions[index] ?? unreachable(`No function is ${index}.`);
  // An extern's key begins with its declaring module's path (definition/keys/extern-key.ts).
  const named = entry.kind === 'code' ? program.modules[entry.module]?.id : entry.key;
  return ownerOf(named ?? unreachable(`Function ${index} is of no module.`));
}

/**
 * Whether entry `index` of `program` is code somebody wrote in the program's own packages: a line
 * that really ran, as a site names one.
 */
export function isWritten(program: Pick<RunTables, 'functions'>, index: number): boolean {
  const entry = program.functions[index];
  return entry?.kind === 'code' && entry.written === true;
}

/**
 * Whether entry `index` of `program` is code of the program's own packages, its author's or a
 * library's, built code included: any code but the std's, which is the language's and its
 * runtime's own.
 */
export function isProgramCode(program: Program, index: number): boolean {
  return program.functions[index]?.kind === 'code' && whoseEntry(program, index) !== 'std';
}
