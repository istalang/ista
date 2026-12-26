/**
 * The one way lowering calls a prelude function by its name: the machinery the prelude writes in
 * Ista (a wait's parts, a conversion of a collection's items or a future's value, a host call's
 * future), found by name, instantiated at the call's type arguments, and giving what its own
 * declaration says it gives there, so no caller states a result beside the declaration's.
 */

import type { Register } from '../../../definition/operands.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import { substitutionOf } from '../../checker/surface/calls/witness-closing/index.ts';
import type { Type } from '../../checker/types/type/index.ts';
import type { AnchoredSpan } from '../../syntax/tree/positions.ts';
import type { CodeContext } from '../context.ts';
import { rootInstance } from '../tables/instances/index.ts';
import { emitCall } from './call-instructions.ts';

/** A call lowering makes of a prelude function: its name, type arguments and arguments. */
export interface PreludeCall {
  readonly name: string;
  readonly typeArguments: readonly Type[];
  readonly arguments?: readonly Register[];
}

/**
 * Calls the prelude function `call` names, as it says; the register of what it gives, of the type
 * its declaration's result is at the call's type arguments.
 */
export function callPrelude(context: CodeContext, call: PreludeCall, span: AnchoredSpan): Register {
  const { checker, tables } = context;
  const [declaration] = checker.languageFunctions('prelude', call.name);
  if (declaration === undefined) {
    return unreachable(`The prelude declares no '${call.name}'.`);
  }
  const instance = rootInstance(checker, declaration, call.typeArguments);
  const result = tables.declared.resultOf(declaration, substitutionOf(instance));
  return emitCall(
    context,
    {
      span,
      callee: tables.index({ kind: 'instance', instance }),
      arguments: [...(call.arguments ?? [])],
    },
    tables.types.reference(result),
  );
}
