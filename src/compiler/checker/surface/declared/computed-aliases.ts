/**
 * What a checker answers of the type aliases computed by calls (§4.6;
 * constructs/declarations/bodies/computed-aliases/): each use reduced by one run of its call, the bound
 * an open use is known by, and the call's checked body, which lowering writes as the run's code.
 */

import type { Entity } from '../../../binder/entities/index.ts';
import { typeParametersOf } from '../../../syntax/declarations/binders.ts';
import type { Substitution } from '../../types/parts/substitution.ts';
import { substitutionFor } from '../../types/parts/substitution-building.ts';
import type { ComputedAlias } from '../../types/type/computed/computed-aliases.ts';
import type { ReducibleUse } from '../../types/type/computed/computed-types.ts';
import type { Condition } from '../../types/type/conditions/conditions.ts';
import type { Type } from '../../types/type/index.ts';
import type { CheckedBody } from '../body/checked-body.ts';
import type { ResolvedCall } from '../calls/resolved-call.ts';

/** What a name of a type names: a declaration, with the module declaring it. */
export type NamedTypeEntity = Extract<Entity, { readonly kind: 'type' }>;

export interface ComputedAliasQueries {
  /**
   * The use of `alias` with `typeArguments`: the type its call gives there, where they are all
   * known; else the opaque use.
   */
  readonly reduce: (alias: ComputedAlias, typeArguments: readonly Type[]) => Type;
  /** What `alias` states its uses meet, its own type parameters open; nothing where it states none. */
  readonly boundOf: (alias: ComputedAlias) => Condition;
  /** The checking of `alias`'s call, which a use's run instantiates. */
  readonly bodyOf: (alias: ComputedAlias) => CheckedBody;
  /**
   * The call an unreduced `use` runs once an instantiation closes its arguments, as the use
   * instantiates the alias's call: what code naming the use reaches (rules/reach/index.ts);
   * undefined for a use no call computes.
   */
  readonly callOf: (use: ReducibleUse) => ResolvedCall | undefined;
  /**
   * The computed aliases the layout of the type `named` names, itself if it is one, at any depth
   * through the declared types its declaration writes; none for a type naming none.
   */
  readonly namedBy: (named: NamedTypeEntity) => readonly ComputedAlias[];
  /** Checks `alias`'s own declaration: its call, and its bound. */
  readonly check: (alias: ComputedAlias) => void;
}

/**
 * What a use of `alias` with `typeArguments` gives the alias's own type parameters: how its bound
 * and its call are read at that use.
 */
export function useSubstitution(
  alias: ComputedAlias,
  typeArguments: readonly Type[],
): Substitution {
  return substitutionFor(typeParametersOf(alias.typeParameters), typeArguments);
}
