/**
 * What a declaration says of every function-table entry lowered from it, the functions it nests
 * included (`FunctionDefinition`), read in one place so each way of writing an entry's header
 * says the same: `untraced` where it is the language's own machinery, a prelude function private
 * to it or a `dispose`, and `notCompileTime` where it carries the annotation (§5.5), which a
 * build's side run refuses the call by.
 */

import type { FunctionDefinition } from '../../../../definition/tables/functions.ts';
import { isPrivate } from '../../../../foundation/language/names/naming.ts';
import { disposeFunction } from '../../../../foundation/language/well-known/implicit-calls.ts';
import type { Checker } from '../../../checker/check.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';

/** The marks of an entry lowered from `declaration`, of `module`; none for one of no declaration. */
export function entryMarks(
  checker: Checker,
  module: ModuleId,
  declaration: FunctionDeclaration | undefined,
): Pick<FunctionDefinition, 'untraced' | 'notCompileTime'> {
  if (declaration === undefined) {
    return {};
  }
  const name = declaration.name.text;
  const machinery =
    module === checker.program.roles.prelude && (isPrivate(name) || name === disposeFunction);
  return {
    ...(machinery ? { untraced: true } : {}),
    ...(checker.annotations.notCompileTime(declaration) ? { notCompileTime: true } : {}),
  };
}
