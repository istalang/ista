/**
 * The shape each check of an instantiation has (index.ts): a generic function's code asks what
 * only an instantiation answers, so each check answers for a function at its type arguments, with
 * the diagnostic made at whichever site instantiates it.
 */

import type { Diagnostic } from '../../../../../foundation/diagnostics/diagnostic.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { Substitution } from '../../../types/parts/substitution.ts';

/**
 * A check of what a generic function's code asks at an instantiation: the diagnostic of the first
 * thing `declaration`, instantiated by `typeArguments`, fails there, made at the site instantiating
 * it; undefined where it fails nothing.
 */
export interface InstantiationCheck {
  readonly problem: (
    declaration: FunctionDeclaration,
    typeArguments: Substitution,
  ) => ((at: AnchoredSpan) => Diagnostic<AnchoredSpan>) | undefined;
}
