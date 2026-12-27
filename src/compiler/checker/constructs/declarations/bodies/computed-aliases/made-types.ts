/**
 * A `Type` a run gave, read back as the type it stands for (§4.6): the std's `Type` is plain data,
 * a struct whose one field says what made it (the prelude's `_Made`), so the evaluator learns
 * nothing of types, and what is read here goes through the algebra's own constructors.
 *
 * - `Type.of<T>()` holds an `any` of a fieldless token whose type argument is `T`: the type travels
 *   as the type of the value held, which a form's `member` gives back.
 * - `Type.literal(v)` holds the value, and `Type.union(members)` the members' `Type`s.
 */

import { typeMakers } from '../../../../../../foundation/language/well-known/type-makers.ts';
import type { ConstantForm } from '../../../../surface/declared/constants/constant-form.ts';
import { unionOf } from '../../../../types/algebra/index.ts';
import type { Type } from '../../../../types/type/index.ts';
import { literalType } from '../../../../types/type/literals.ts';
import type { TypeRules } from '../../../../types/type/type-rules.ts';

/**
 * The type `form`, a `Type`'s, stands for; undefined for a form no `Type` has, which only a
 * prelude out of step with this reader gives.
 */
export function typeMadeBy(form: ConstantForm, rules: TypeRules): Type | undefined {
  const [made] = form.kind === 'struct' ? form.fields : [];
  if (made?.kind !== 'variant') {
    return undefined;
  }
  const [held] = made.fields;
  switch (made.name) {
    case typeMakers.of:
      return held?.kind === 'any' && held.member.kind === 'nominal'
        ? held.member.arguments[0]
        : undefined;
    case typeMakers.literal:
      return literalOf(held);
    case typeMakers.union: {
      const members =
        held?.kind === 'array' ? held.elements.map((each) => typeMadeBy(each, rules)) : [];
      return members.every((each) => each !== undefined) ? unionOf(members, rules) : undefined;
    }
    default:
      return undefined;
  }
}

/** The literal type of the value `held` is, a member of `String | Int | Bool`. */
function literalOf(held: ConstantForm | undefined): Type | undefined {
  const value = held?.kind === 'member' ? held.value : held;
  if (value?.kind !== 'primitive') {
    return undefined;
  }
  const literal = value.value;
  return typeof literal === 'string' || typeof literal === 'bigint' || typeof literal === 'boolean'
    ? literalType(literal)
    : undefined;
}
