/**
 * The values a generic function's code puts into an `any` that only an instantiation decides
 * (§8.3), kept as every such question is: closed over the calls it makes (../closed-over-uses.ts).
 * A value written into an `any` whose type, or the `any` type, names the function's own type
 * parameters: only an instantiation says which type is put in. A read puts none in: a test takes
 * no value out of an `any` type as another (§11.3, constructs/patterns/walk/selecting/).
 */

import type { FunctionDeclaration } from '../../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { codeBodiesOf } from '../../../../rules/flow/function-code.ts';
import {
  type Conversion,
  conversionsPutBy,
  witnessesPutIn,
} from '../../../../types/fitting/any-conversions.ts';
import { mentionsAnyOf } from '../../../../types/parts/type-parts.ts';
import type { OpenKey } from '../../../../types/type/index.ts';
import { type ClosedUses, type Instance, typeMappingOf } from '../closed-over-uses.ts';

/** A value an instantiation puts into an `any`. */
export interface DecidedConversion {
  readonly conversion: Conversion;
  /**
   * What puts the value in: code writing it there, or a read by trait, of an annotation it takes.
   * Only code names the witnesses carried: an annotation's are instantiated with the
   * instantiation deciding the value, and judged there.
   */
  readonly by: 'code' | 'annotation';
}

export class LeftConversions {
  readonly #checker: CheckerContext;
  readonly #left: (declaration: FunctionDeclaration) => readonly Conversion[];

  constructor(checker: CheckerContext, closed: ClosedUses) {
    this.#checker = checker;
    this.#left = closed.over<Conversion>({
      name: 'conversions left',
      own: (declaration, own) => ownLeft(checker, declaration, own),
      mapped: ({ to, member }, mapping) => ({ to: mapping.any(to), member: mapping.type(member) }),
      typesOf,
      keyedBy: typesOf,
    });
  }

  /** What `call`'s function left, as its type arguments decide it. */
  decidedBy(call: Instance): readonly DecidedConversion[] {
    const mapping = typeMappingOf(this.#checker, call.function.typeParameters, call.typeArguments);
    return this.#left(call.function).map(({ to, member }) => ({
      conversion: { to: mapping.any(to), member: mapping.type(member) },
      by: 'code',
    }));
  }
}

/** What `declaration`'s own code leaves, `own` its type parameters (the banner). */
function ownLeft(
  checker: CheckerContext,
  declaration: FunctionDeclaration,
  own: ReadonlySet<OpenKey>,
): readonly Conversion[] {
  return codeBodiesOf(checker, declaration)
    .flatMap((body) => conversionsPutBy(checker, body))
    .map(({ conversion }) => conversion)
    .filter(
      (conversion) =>
        witnessesPutIn(checker, conversion) === undefined ||
        mentionsAnyOf(conversion.to, own) ||
        mentionsAnyOf(conversion.member, own),
    );
}

/** The types a conversion left is kept by, and told apart by. */
const typesOf = ({ member, to }: Conversion) => [member, to];
