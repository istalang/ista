/**
 * Which of several instantiations of one trait, each standing for the one asked, is the one
 * (§8.3), and which of those a type is known by stand for it (`knownFor`): the rules of the search
 * for what a type meets in an `any` type's place (index.ts) and of a type known at several
 * (../known-requirements.ts), in a module of its own since each of those reaches the other's
 * imports.
 */

import type { CheckerContext } from '../../../contexts/context.ts';
import { type Fitting, traitBoundFits } from '../../../types/fitting/fit/index.ts';
import { knownTraitsOf } from '../../../types/traits/conditions/known.ts';
import type { TraitBound, Type } from '../../../types/type/index.ts';

/**
 * The bounds of `bound`'s trait `type` is known by, and those among them standing for `bound` as
 * the trait's variance says (§8.3): `Source<Int>` for `Source<Int?>`.
 */
export function knownFor(checker: CheckerContext, type: Type, bound: TraitBound) {
  const known = knownTraitsOf(checker, type).filter((each) => each.trait === bound.trait);
  return { known, standing: known.filter((each) => traitBoundFits(each, bound, checker.fitting)) };
}

/**
 * The closest of `fitting`, trait bounds that each stand for one asked (`traitBoundFits`): the one
 * every other stands for (§8.3); undefined where none is, or several are.
 */
export function closestTraitBound(
  fitting: readonly TraitBound[],
  rules: Fitting,
): TraitBound | undefined {
  const [closest, ...others] = fitting.filter((candidate) =>
    fitting.every((other) => traitBoundFits(other, candidate, rules)),
  );
  return others.length === 0 ? closest : undefined;
}
