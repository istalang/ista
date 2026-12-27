/**
 * Which alias is computed by a call (§4.6): the one guard, so a reader holding one holds its call
 * with it, and none proves it again by the body's kind.
 */

import type {
  AliasDeclaration,
  TypeAliasDeclaration,
} from '../../../../syntax/declarations/type-declarations.ts';
import type { Call } from '../../../../syntax/expressions/calls/index.ts';

/** A type alias whose whole body is the call computing it. */
export type ComputedAlias = TypeAliasDeclaration & { readonly type: Call };

/** Whether `declaration` is computed by a call, which only an alias is. */
export function isComputedAlias(declaration: AliasDeclaration): declaration is ComputedAlias {
  return declaration.kind === 'TypeAliasDeclaration' && declaration.type.kind === 'Call';
}
