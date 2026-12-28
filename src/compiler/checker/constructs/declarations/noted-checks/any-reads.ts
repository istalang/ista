/**
 * The tests an instantiation would make take a value out of an `any` type as another (§8.3,
 * §11.3). A test asks none so where it is written (constructs/patterns/walk/selecting/): the
 * functions of a trait are instantiated where a value's type is known, never where it is tested.
 * But a pattern naming a type parameter tests whatever an instantiation makes of it: `x is T` on
 * an `any(Named)` value asks for an `any(Named & Goes)` at `T = any(Goes)`. Where an instantiation
 * is written, each such test is asked again at its type arguments, and one for an `any` type the
 * value's own doesn't hold as it is is an error there (5158), whether or not the value is read.
 *
 * A function's tests are those its patterns ask (`CheckedBody.typeTests`) one of whose types
 * isn't known yet, closed over the calls it makes (../expansion/closed-over-uses.ts).
 */

import type { CheckerContext } from '../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import { codeBodiesOf } from '../../../rules/flow/function-code.ts';
import type { TypeTested } from '../../../surface/body/checked-body.ts';
import { sameNormalForm } from '../../../types/identity/identity.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { typeText } from '../../../types/text/type-text.ts';
import { type AnyType, membersOf, type Type } from '../../../types/type/index.ts';
import { unfolded } from '../../../types/type/recursive-types.ts';
import type { InstantiatedItems } from './instantiated-items.ts';

/** The reads a function reaches, one taking a value out of an `any` type as another failing (the banner). */
export function anyReads(checker: CheckerContext): InstantiatedItems<TypeTested> {
  const typesOf = ({ from, member }: TypeTested) => [from, member];
  return {
    name: 'reads left',
    own: (declaration) =>
      codeBodiesOf(checker, declaration)
        .flatMap((body) => body.typeTests())
        .filter(({ from, member }) => !(isKnown(from) && isKnown(member))),
    typesOf,
    mapped: (read, { type }) => ({ ...read, from: type(read.from), member: type(read.member) }),
    keyedBy: typesOf,
    failing: ({ from, member }) =>
      anyTypesReadOutOf(from, member).length > 0 ? [typeText(from), typeText(member)] : undefined,
    diagnostic: checkerDiagnostics.anyReadInstantiated,
  };
}

/** The `any` types a read of `member` out of a value of `from` names that `from` doesn't hold as they are. */
function anyTypesReadOutOf(from: Type, member: Type): readonly AnyType[] {
  const whole = membersOf(unfolded(from));
  return membersOf(unfolded(member))
    .filter((read): read is AnyType => read.kind === 'any')
    .filter((read) => !whole.some((each) => sameNormalForm(each, read)));
}
