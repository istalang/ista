/**
 * The keys a field loop's key ranges over (§11.2). A loop over the fields a struct condition leaves
 * unnamed declares its key as a type parameter standing for one member of those keys
 * (`TypeParameterType.memberOf`), which an instantiation knowing the struct makes a union of
 * String literals: the loop then runs one pass per name. Every reader of a generic body that
 * decides something per pass, lowering's passes and a check of what an instantiation reaches,
 * asks here, so they range over the same fields.
 */

import { membersOf, type Type } from '../index.ts';
import { keyName } from '../literals.ts';
import { isPrimitive } from '../primitives.ts';

/**
 * The field names `key` ranges over, one pass each; undefined for a type ranging over none, or
 * while a key it ranges over is not known yet.
 */
export function rangedNames(key: Type): readonly string[] | undefined {
  const members =
    key.kind === 'parameter' && key.memberOf !== undefined ? membersOf(key.memberOf) : [];
  const names = members.flatMap((member) =>
    isPrimitive(member, 'Never') ? [] : [keyName(member)],
  );
  return members.length > 0 && names.every((name): name is string => name !== undefined)
    ? names
    : undefined;
}
