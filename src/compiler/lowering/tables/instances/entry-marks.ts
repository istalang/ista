/**
 * What a declaration says of every function-table entry lowered from it, the functions it nests
 * included (`FunctionDefinition`), read in one place so each way of writing an entry's header
 * says the same: `untraced` where it is the language's own machinery, a prelude function private
 * to it or a `dispose`, and `notCompileTime` where it carries the annotation (§5.5), which a
 * build's side run refuses the call by; and `authored` where its module is the root package's,
 * the one place that is decided, which every later reader takes from the entry's mark.
 */

import type { FunctionDefinition } from '../../../../definition/tables/functions.ts';
import { isPrivate } from '../../../../foundation/language/names/naming.ts';
import { rootCopy } from '../../../../foundation/language/names/package-paths.ts';
import { disposeFunction } from '../../../../foundation/language/well-known/implicit-calls.ts';
import type { Checker } from '../../../checker/check.ts';
import { type ModuleId, packageOfModule } from '../../../program/module-ids.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';

/**
 * The marks of an entry lowered from `declaration`, of `module`, or from `nested`, a local function
 * it holds, which may carry the annotation itself; none for one of no declaration.
 */
export function entryMarks(
  checker: Checker,
  module: ModuleId,
  declaration: FunctionDeclaration | undefined,
  nested?: FunctionDeclaration,
): Pick<FunctionDefinition, 'untraced' | 'notCompileTime' | 'authored'> {
  const name = declaration?.name.text;
  const machinery =
    name !== undefined &&
    module === checker.program.roles.prelude &&
    (isPrivate(name) || name === disposeFunction);
  const refused = [declaration, nested].some(
    (each) => each !== undefined && checker.annotations.notCompileTime(each),
  );
  return {
    ...(machinery ? { untraced: true } : {}),
    ...(refused ? { notCompileTime: true } : {}),
    ...(packageOfModule(module) === rootCopy ? { authored: true } : {}),
  };
}
