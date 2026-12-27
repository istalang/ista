/**
 * The reads an instantiation would make take a value out of an `any` type as another (§8.3,
 * §11.3). A test takes none out so where it is written (constructs/patterns/walk/selecting/): the
 * functions of a trait are instantiated where a value's type is known, never where it is read.
 * But a pattern naming a type parameter reads whatever an instantiation makes of it: `case T as
 * found` on an `any(Named)` value reads an `any(Named & Goes)` at `T = any(Goes)`. Where an
 * instantiation is written, each such read is asked again at its type arguments, and one reading
 * an `any` type the value's own doesn't hold as it is is an error there (5158).
 *
 * A function's reads are those of only some of what a value holds (`CheckedBody.heldReads`) one of
 * whose types isn't known yet, closed over the calls it makes (../expansion/closed-over-calls.ts).
 */

import { declaredFunctionName } from '../../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import { codeBodiesOf } from '../../../rules/flow/function-code.ts';
import type { HeldRead } from '../../../surface/body/checked-body.ts';
import { sameNormalForm } from '../../../types/identity/identity.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { type Substitution, substitute } from '../../../types/parts/substitution.ts';
import { typeText } from '../../../types/text/type-text.ts';
import { type AnyType, membersOf, type Type } from '../../../types/type/index.ts';
import { unfolded } from '../../../types/type/recursive-types.ts';
import type { ClosedCalls } from '../expansion/closed-over-calls.ts';
import type { InstantiationCheck } from './instantiation-check.ts';

/** A read of only some of what a value holds: the type holding it, and the type read out of it. */
type Read = Pick<HeldRead, 'from' | 'member'>;

export class AnyReads implements InstantiationCheck {
  readonly #checker: CheckerContext;
  readonly #reads: (declaration: FunctionDeclaration) => readonly Read[];

  constructor(checker: CheckerContext, closed: ClosedCalls) {
    this.#checker = checker;
    const typesOf = ({ from, member }: Read) => [from, member];
    this.#reads = closed.over<Read>({
      name: 'reads left',
      own: (declaration) =>
        codeBodiesOf(checker, declaration)
          .flatMap((body) => body.heldReads())
          .filter(({ from, member }) => !(isKnown(from) && isKnown(member)))
          .map(({ from, member }) => ({ from, member })),
      typesOf,
      mapped: ({ from, member }, { type }) => ({ from: type(from), member: type(member) }),
      keyedBy: typesOf,
    });
  }

  /** That a read `declaration` reaches takes a value out of an `any` type as another (the banner). */
  problem(declaration: FunctionDeclaration, typeArguments: Substitution) {
    const concrete = (type: Type) => substitute(type, typeArguments, this.#checker.typeRules);
    for (const { from, member } of this.#reads(declaration)) {
      const holding = concrete(from);
      const [read] = anyTypesReadOutOf(holding, concrete(member));
      if (read !== undefined) {
        return (at: AnchoredSpan) =>
          checkerDiagnostics.anyReadInstantiated(
            at,
            declaredFunctionName(declaration),
            typeText(holding),
            typeText(read),
          );
      }
    }
    return undefined;
  }
}

/** The `any` types a read of `member` out of a value of `from` names that `from` doesn't hold as they are. */
function anyTypesReadOutOf(from: Type, member: Type): readonly AnyType[] {
  const whole = membersOf(unfolded(from));
  return membersOf(unfolded(member))
    .filter((read): read is AnyType => read.kind === 'any')
    .filter((read) => !whole.some((each) => sameNormalForm(each, read)));
}
