/**
 * What a checker answers of the type aliases computed by calls (§4.6;
 * constructs/declarations/bodies/computed-aliases/): each use reduced by one run of its call, the bound
 * an open use is known by, and the call's checked body, which lowering writes as the run's code.
 */

import { typeParametersOf } from '../../../syntax/declarations/binders.ts';
import type {
  AliasDeclaration,
  TypeAliasDeclaration,
} from '../../../syntax/declarations/type-declarations.ts';
import type { Call } from '../../../syntax/expressions/calls/index.ts';
import type { Substitution } from '../../types/parts/substitution.ts';
import { substitutionFor } from '../../types/parts/substitution-building.ts';
import type { ReducibleUse } from '../../types/type/computed/computed-types.ts';
import type { Condition } from '../../types/type/conditions/conditions.ts';
import type { Type } from '../../types/type/index.ts';
import type { CheckedBody } from '../body/checked-body.ts';
import type { ResolvedCall } from '../calls/resolved-call.ts';

export interface ComputedAliasQueries {
  /**
   * The use of `alias` with `typeArguments`: the type its call gives there, where they are all
   * known; else the opaque use.
   */
  readonly reduce: (alias: AliasDeclaration, typeArguments: readonly Type[]) => Type;
  /** What `alias` states its uses meet, its own type parameters open; nothing where it states none. */
  readonly boundOf: (alias: AliasDeclaration) => Condition;
  /** The checking of `alias`'s call, which a use's run instantiates; undefined for another alias. */
  readonly bodyOf: (alias: AliasDeclaration) => CheckedBody | undefined;
  /**
   * The call an unreduced `use` runs once an instantiation closes its arguments, as the use
   * instantiates the alias's call: what code naming the use reaches (rules/reach/index.ts);
   * undefined for a use no call computes.
   */
  readonly callOf: (use: ReducibleUse) => ResolvedCall | undefined;
  /**
   * Whether the entry computing now lies on a cycle holding a use's reduction: the cycle is that
   * use's, reported where it is written, so its other members report nothing of their own.
   */
  readonly onCycleNow: () => boolean;
  /** Checks `alias`'s own declaration: its call, and its bound. */
  readonly check: (alias: TypeAliasDeclaration) => void;
}

/**
 * What a use of `alias` with `typeArguments` gives the alias's own type parameters: how its bound
 * and its call are read at that use.
 */
export function useSubstitution(
  alias: TypeAliasDeclaration,
  typeArguments: readonly Type[],
): Substitution {
  return substitutionFor(typeParametersOf(alias.typeParameters), typeArguments);
}

/**
 * The call computing `declaration` (§4.6), which only an alias's body may be; undefined for one
 * standing for a written type or a type `match`.
 */
export function computingCallOf(declaration: AliasDeclaration): Call | undefined {
  return declaration.type.kind === 'Call' ? declaration.type : undefined;
}
