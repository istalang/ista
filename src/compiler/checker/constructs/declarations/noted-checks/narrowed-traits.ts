/**
 * The traits a narrowed type must still meet at an instantiation (§8.2). A generic function's code
 * is checked once (§8.1), where what a test leaves of a `T: C`, `T - None` or `T & Int` (§11.3), is
 * taken to meet `C` as `T` does. But a union may meet a trait only whole, through a function
 * declared for it (§8.2), which what is left of it doesn't: `Json` is `Encodable`, and the union of
 * its members but `none` isn't. Where an instantiation is written, each trait its code asks of such
 * a type is asked of what the type arguments make it, as lowering finds its witnesses
 * (surface/calls/witness-closing/index.ts), and one it doesn't meet is an error there (5157).
 *
 * - A function's needs are the traits its calls ask of such a type naming its own type parameters:
 *   a bound of the type parameter it is given for, and the trait a function called on it is
 *   required by. They are closed over the calls it makes (../expansion/closed-over-uses.ts).
 * - A type computed from one (`T.Data`) needs no such check: its own bound is judged where `T` is
 *   given.
 */

import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import type { ResolvedCall } from '../../../surface/calls/resolved-call.ts';
import { callSubstitution } from '../../../surface/calls/witness-closing/index.ts';
import { guaranteedBy } from '../../../types/conditions/reading/guarantees.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { substituteTraitBound, traitAsAny } from '../../../types/parts/substitution.ts';
import { mentionsAnyOf, mentionsError } from '../../../types/parts/type-parts.ts';
import { traitBoundText, typeText } from '../../../types/text/type-text.ts';
import type { OpenKey } from '../../../types/type/index.ts';
import { type AnyType, membersOf, soleTraitBound, type Type } from '../../../types/type/index.ts';
import type { InstantiatedItems } from './instantiated-items.ts';

/** A narrowed type, and the trait asked of it as `any` takes it. */
interface NarrowedNeed {
  readonly on: Type;
  readonly through: AnyType;
}

/** The traits a function needs of a narrowed type, one no longer met failing (the banner). */
export function narrowedTraits(checker: CheckerContext): InstantiatedItems<NarrowedNeed> {
  return {
    name: 'narrowed needs',
    own: (declaration, own) => ownNeeds(checker, declaration, own),
    typesOf: ({ on }) => [on],
    mapped: ({ on, through }, { type, any }) => ({ on: type(on), through: any(through) }),
    keyedBy: ({ on, through }) => [on, through],
    failing: ({ on, through }) =>
      isKnown(on) &&
      !mentionsError(on) &&
      checker.traitObjects.memberWitnesses(through, on) === undefined
        ? [typeText(on), traitBoundText(soleTraitBound(through))]
        : undefined,
    diagnostic: checkerDiagnostics.narrowedUnmet,
  };
}

/** The needs of `declaration`'s own code (the banner). */
function ownNeeds(
  checker: CheckerContext,
  declaration: FunctionDeclaration,
  own: ReadonlySet<OpenKey>,
): readonly NarrowedNeed[] {
  return checker
    .reachedCalls(declaration)
    .flatMap(({ call }) => needsOf(checker, call))
    .filter(({ on }) => isNarrowed(on) && mentionsAnyOf(on, own));
}

/** The traits `call` asks: of each type argument, by its parameter's bounds, and of what it is called on. */
function needsOf(checker: CheckerContext, call: ResolvedCall): readonly NarrowedNeed[] {
  const { typeRules } = checker;
  const given = callSubstitution(call);
  const asked = [...call.witnesses.keys()].flatMap((parameter) => {
    const on = given.get(parameter);
    return on === undefined || !isNarrowed(on)
      ? []
      : guaranteedBy(checker.conditionOf(parameter)).traits.map((traitBound) => ({
          on,
          through: traitAsAny(substituteTraitBound(traitBound, given, typeRules), on),
        }));
  });
  if (call.kind === 'function') {
    return asked;
  }
  const { requirement } = call;
  return requirement.kind === 'computed' || requirement.kind === 'members'
    ? [...asked, requirement]
    : asked;
}

/** Whether `type` is, or a member of it is, what a test leaves of another type. */
function isNarrowed(type: Type): boolean {
  return membersOf(type).some(({ kind }) => kind === 'difference' || kind === 'meet');
}
