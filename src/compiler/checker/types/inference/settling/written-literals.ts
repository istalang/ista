/**
 * A literal written in place among a variable's lower bounds (§4.3, §4.2): the one reading of
 * "written in place" in inference, for the order variables settle in (settle-order.ts), what a
 * part's siblings decide (aggregate-agreement.ts) and what a system tells of a variable
 * (../system/index.ts). A written literal is a fresh lower bound of a literal type; whether it
 * stays that literal is for a typed value beside it to say (`holdsWritten`, by fillings.ts
 * `heldLiterals`).
 */

import { typeKeys } from '../../identity/type-keys/index.ts';
import type { LiteralType, OpenKey, Type } from '../../type/index.ts';
import { isPrimitive } from '../../type/primitives.ts';
import type { LowerBound, VariableBounds } from '../variable-bounds.ts';
import type { SettlingView } from './settle.ts';

/**
 * The literals written open `bounds` hold as fresh lower bounds (§4.3), several where branches join
 * into one variable (`if c: 1 else: "b"`).
 */
export function freshLiteralsIn({ lower }: Pick<VariableBounds, 'lower'>): readonly LiteralType[] {
  return lower.filter(isWritten).map(({ type }) => type);
}

/** Whether `bound` is a literal written in place (§4.3). */
export function isWritten(bound: LowerBound): bound is LowerBound & { readonly type: LiteralType } {
  return bound.fresh && bound.type.kind === 'literal';
}

/**
 * Whether `bounds` give their variable no typed value of its own: some literal written in place,
 * and beside it only others and `none`, which settles nothing a literal could stay a member of.
 */
export function isOnlyWritten({ equal, lower, upper }: VariableBounds): boolean {
  return (
    equal === undefined &&
    upper.length === 0 &&
    lower.some(isWritten) &&
    lower.every((bound) => isWritten(bound) || isPrimitive(bound.type, 'None'))
  );
}

/** Whether a typed value among `lower`, bounds of `key`, holds one of the literals `written`. */
export function holdsWritten(
  key: OpenKey,
  lower: readonly LowerBound[],
  written: readonly Type[],
  view: Pick<SettlingView, 'heldBy'>,
): boolean {
  const held = view.heldBy(key, lower);
  return held !== undefined && written.some((literal) => held.has(typeKeys.typeKey(literal)));
}
