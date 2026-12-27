/**
 * What a checker answers of the type aliases computed by calls (§4.6;
 * constructs/declarations/computed-aliases/): each use reduced by one run of its call, the bound
 * an open use is known by, and the call's checked body, which lowering writes as the run's code.
 */

import type {
  AliasDeclaration,
  TypeAliasDeclaration,
} from '../../../syntax/declarations/type-declarations.ts';
import type { Condition } from '../../types/type/conditions/conditions.ts';
import type { Type } from '../../types/type/index.ts';
import type { CheckedBody } from '../body/checked-body.ts';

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
   * Whether the entry computing now lies on a cycle holding a use's reduction: the cycle is that
   * use's, reported where it is written, so its other members report nothing of their own.
   */
  readonly onCycleNow: () => boolean;
  /** Checks `alias`'s own declaration: its call, and its bound. */
  readonly check: (alias: TypeAliasDeclaration) => void;
}
