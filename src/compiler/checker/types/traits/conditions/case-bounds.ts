/**
 * What an unreduced type `match` is known by (§4.6): one of its cases, each within the type it
 * gives. Read by `knownOf` alone (known.ts), so every reader of a bound, a field of such a type or
 * a mapped type read at its keys included, knows a use by its cases. A use computed by a call has
 * no case: `knownOf` reads its alias's bound instead, and never asks here.
 */

import type { TypeCase } from '../../../../syntax/types/type-matches.ts';
import type { CheckerContext } from '../../../contexts/context.ts';
import { alternativesOf, conditionOf, unconstrained } from '../../conditions/condition/index.ts';
import { guaranteedBy, upperBoundOf } from '../../conditions/reading/guarantees.ts';
import { substitute } from '../../parts/substitution.ts';
import { mentions, mentionsError } from '../../parts/type-parts.ts';
import type { ReducibleUse } from '../../type/computed/computed-types.ts';
import type { Condition } from '../../type/conditions/conditions.ts';
import { errorType } from '../../type/primitives.ts';
import { caseTypesOf, reducibleUsesIn } from '../../written/matches/type-match.ts';

/**
 * What `use`, an unreduced type `match`, is known by (§4.6): a case each, within the type it gives,
 * each `infer` it binds at its bound, so the use fits the union of its cases' types. A case reaching
 * its own alias again, naming an `infer` nothing bounds, or typed in error (as a cycle's stand-in
 * is) is known by nothing, as the use alone is, and so is the union; so is a use asked
 * while a type `match` resolves (`resolving`), as before its cases' types are known.
 */
export function caseBoundsOf(
  checker: Pick<CheckerContext, 'typeMatches' | 'typeRules'>,
  use: ReducibleUse,
): readonly Condition[] {
  const rules = checker.typeRules;
  const { declaration } = use;
  if (checker.typeMatches.resolving()) {
    return [unconstrained];
  }
  const form = checker.typeMatches.typeMatchOf(declaration);
  const types = caseTypesOf(checker, use);
  if (form === undefined || types.length === 0) {
    return [unconstrained];
  }
  // Read off the case as written, its uses unreduced: substituting reduces those it can.
  const reaching = (node: TypeCase) =>
    reducibleUsesIn(checker.typeMatches.caseTypeOf(declaration, node)).some(
      (each) =>
        each.declaration === declaration ||
        checker.typeMatches.reachedFrom(each.declaration).has(declaration),
    );
  return form.cases.map(({ pattern, node }, index) => {
    const type = types[index] ?? errorType;
    const bounds = new Map(
      alternativesOf(pattern).flatMap((alternative) =>
        guaranteedBy(conditionOf([alternative], rules)).variables.map(
          ({ variable, condition }) => [variable, upperBoundOf(condition)] as const,
        ),
      ),
    );
    const unbounded = [...bounds].some(
      ([key, bound]) => bound === undefined && mentions(type, key),
    );
    if (unbounded || mentionsError(type) || reaching(node)) {
      return unconstrained;
    }
    const atBounds = new Map(
      [...bounds].flatMap(([key, bound]) => (bound === undefined ? [] : [[key, bound] as const])),
    );
    return conditionOf(
      [{ within: substitute(type, atBounds, rules), traits: [], variables: [] }],
      rules,
    );
  });
}
