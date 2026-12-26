/**
 * Which of several instantiations of one trait, each standing for the one asked, is the one
 * (§8.3): the rule of the search for what a type meets in an `any` type's place
 * (index.ts) and of a type known at several (../known-requirements.ts), in a
 * module of its own since each of those reaches the other's imports.
 */

import { type Fitting, traitBoundFits } from '../../../types/fitting/fit/index.ts';
import type { TraitBound } from '../../../types/type/index.ts';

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
