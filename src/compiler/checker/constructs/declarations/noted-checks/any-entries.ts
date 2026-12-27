/**
 * The entries into `any` types an instantiation reaches, each of which must still hold (§8.3). A
 * generic function's code is checked once (§8.1): a value of its type parameter goes into an `any`
 * type its condition's traits allow. But a union meets a trait through a function declared for it
 * (§8.2) without each member meeting it, while a value enters an `any` type as the member it is, so
 * `none` of a `String?` meeting `Describe` through `describe<T>(self: T?)` would sit in an
 * `any(Describe)` that `None` doesn't meet. Where an instantiation is written, each such entry is
 * fitted again at its type arguments, as lowering fits it, and one that no longer fits is an error
 * there (5156).
 *
 * - A function's entries are the conversions its code records into a type holding an `any` type
 *   (`CheckedBody.madeFits`), from a type naming its own type parameters, closed over the calls it
 *   makes (../expansion/closed-over-calls.ts).
 * - Only `any` entries are fitted again: they are what a union meeting a trait through its own
 *   function breaks, which the body's check can't see.
 */

import { declaredFunctionName } from '../../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import { codeBodiesOf } from '../../../rules/flow/function-code.ts';
import {
  type InstantiatedConversion,
  instantiatedPairs,
} from '../../../surface/body/instantiated-conversions.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { type Substitution, substitute } from '../../../types/parts/substitution.ts';
import { anyTypesIn, mentionsAnyOf } from '../../../types/parts/type-parts.ts';
import { typeText } from '../../../types/text/type-text.ts';
import type { OpenKey, Type } from '../../../types/type/index.ts';
import { chainPastBudget } from '../expansion/chains/chain-budget.ts';
import { type ClosedOverCalls, closedOverCalls } from '../expansion/closed-over-calls.ts';
import type { InstantiationCheck } from './instantiation-check.ts';

export class AnyEntries implements InstantiationCheck {
  readonly #checker: CheckerContext;
  readonly #entries: ClosedOverCalls<InstantiatedConversion>;

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.#entries = closedOverCalls<InstantiatedConversion>(checker, {
      name: 'any entries',
      own: (declaration, own) => ownEntries(checker, declaration, own),
      typesOf: ({ from }) => [from],
      mapped: ({ from, to, member }, { type: mapped }) => ({
        from: mapped(from),
        to: mapped(to),
        member: member === undefined ? undefined : mapped(member),
      }),
      keyedBy: ({ from, to, member }) => [from, to, ...(member === undefined ? [] : [member])],
    });
  }

  /** That the first entry into an `any` type `declaration` reaches no longer fits (the banner). */
  problem(declaration: FunctionDeclaration, typeArguments: Substitution) {
    const { typeRules, fitOf } = this.#checker;
    if (this.#entries.isPast(declaration, typeArguments.values())) {
      return chainPastBudget;
    }
    const concrete = (type: Type) => substitute(type, typeArguments, typeRules);
    const unfitting = this.#entries
      .of(declaration)
      .flatMap((entry) => {
        const { intoMember, into } = instantiatedPairs(entry, concrete);
        return intoMember === undefined ? [into] : [intoMember, into];
      })
      .find(({ from, to }) => isKnown(from) && isKnown(to) && fitOf(from, to) === undefined);
    return (
      unfitting &&
      ((at: AnchoredSpan) =>
        checkerDiagnostics.memberOutsideAny(
          at,
          declaredFunctionName(declaration),
          typeText(unfitting.from),
          typeText(unfitting.to),
        ))
    );
  }
}

/** The entries `declaration`'s own code makes from a type naming its type parameters (the banner). */
function ownEntries(
  checker: CheckerContext,
  declaration: FunctionDeclaration,
  own: ReadonlySet<OpenKey>,
): readonly InstantiatedConversion[] {
  return codeBodiesOf(checker, declaration)
    .flatMap((body) => body.madeFits().map(({ step }) => step))
    .filter(({ from, to }) => anyTypesIn(to).length > 0 && mentionsAnyOf(from, own))
    .map(({ from, to, fit }) => ({ from, to, member: fit.into?.member }));
}
