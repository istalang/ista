/**
 * Where a value of one type sits in a value of another with no `any` type between (§4.2, §8.1): the
 * member of a union holding it, a literal by its base where only the base is a member, and the
 * variant that member is. One reading for the checker, the flow and lowering.
 */

import type { Type, UnionType } from '../type/index.ts';
import { literalBaseOf } from '../type/literals.ts';
import { unfolded } from '../type/recursive-types.ts';
import { hasMember } from './identity.ts';

/**
 * The member of `type` a value of `held` is held as (§4.3, §8.1): `held` itself, else a literal's
 * or a struct key's base, whose value it is; undefined when `type` has neither.
 */
export function memberHolding(type: Type, held: Type): Type | undefined {
  if (hasMember(type, held)) {
    return held;
  }
  const base = literalBaseOf(held);
  return base !== undefined && hasMember(type, base) ? base : undefined;
}

/** Where `directHolding` finds a value: its holder itself, or the variant of a union's member. */
export type DirectHolding =
  | { readonly kind: 'itself' }
  | { readonly kind: 'variant'; readonly union: UnionType; readonly variant: Type };

/**
 * Where a value of `member` sits in a value of `given`, for open types and closed ones alike:
 * `given` itself, or the variant of the member holding it; undefined where neither holds it.
 */
export function directHolding(given: Type, member: Type): DirectHolding | undefined {
  const holder = unfolded(given);
  const variant = memberHolding(holder, member);
  if (variant === undefined) {
    return undefined;
  }
  return holder.kind === 'union' ? { kind: 'variant', union: holder, variant } : { kind: 'itself' };
}
