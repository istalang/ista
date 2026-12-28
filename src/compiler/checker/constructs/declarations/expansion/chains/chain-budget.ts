/**
 * The budget of a chain of instances (instance-chains.ts). A chain with an end may still be more
 * than a build can make: each of `D0`..`Dn` carrying two annotations that read `D(n+1)` at two
 * types built from its own argument is 2^n distinct instances, each to be compiled, and no cycle;
 * and one annotation reading the next at `(S, S)` is n instances, the last of a type of 2^n parts.
 *
 * - **Counted in types:** an instance costs the types its type arguments are built from
 *   (`typeSize`), which is what spelling its key and compiling it cost. Counted in instances, the
 *   second chain above passes at any length a build can't survive.
 * - **Counted per walk, each instance once,** whichever of its values reached it first, so what
 *   is refused never depends on the order values are written in. A walk is all one instantiation
 *   decides (`InstanceChains.followed`), or all a declaration's uses reach
 *   (`ClosedUses.isPast`); counted over a program, a large one would be refused for its size.
 * - **One counter** (`budgetCount`) for every walk: what an instance costs, what tells it from
 *   another, and when the walk is past are said here, and a walk keeps only its traversal.
 * - **A fixed number**, as a run's fuel is (§14): the same error on every build and machine.
 *   Measured on what must pass, not only on what must not: the heaviest generic function of the
 *   examples, the ORM's `first`, reaches 1,103 types over 216 instantiations, and 1,000 refused
 *   a one-line wrapper of it; with the types code and fields name counted beside the calls its
 *   closed set is 624 types, the examples' largest. At 100,000 a program near it (4,095 instantiations) checks in
 *   1.3 s and builds in 3.6 s with 0.45 GB, and every refusal still takes about a second.
 */

import type { AnchoredSpan } from '../../../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../../../contexts/context.ts';
import { checkerDiagnostics } from '../../../../diagnostics/index.ts';
import type { Type } from '../../../../types/type/index.ts';
import { typeSize } from '../../../../types/type/type-children.ts';

/** How many types the instances one walk visits may be built from (the banner). */
const chainBudget = 100_000;

/** What an instance of `typeArguments` costs a chain (the banner). */
function instanceCost(typeArguments: readonly Type[]): number {
  return typeArguments.reduce((cost, argument) => cost + typeSize(argument), 0);
}

type TypeKeys = CheckerContext['typeKeys'];

/** A declaration at type arguments, whatever is instantiated. */
interface Use {
  readonly function: object;
  readonly typeArguments: readonly Type[];
}

/**
 * What tells one instance from another, its declaration and its type arguments; none for one
 * alone past the budget, told before its key is spelled, as long as the instance is large.
 */
export function keyWithinBudget(
  { identityOf, typeKey }: TypeKeys,
  { function: declaration, typeArguments }: Use,
): string | undefined {
  return instanceCost(typeArguments) > chainBudget
    ? undefined
    : [identityOf(declaration), ...typeArguments.map(typeKey)].join(' ');
}

/**
 * One walk's count (the banner): the keys of the instances counted, and `count`, which says
 * `past` where the walk passed its budget with an instance, `seen` where it was counted before.
 */
export function budgetCount(typeKeys: TypeKeys) {
  const counted = new Set<string>();
  let left = chainBudget;
  const count = (use: Use) => {
    const key = keyWithinBudget(typeKeys, use);
    if (key === undefined || counted.has(key)) {
      return key === undefined ? 'past' : 'seen';
    }
    counted.add(key);
    left -= instanceCost(use.typeArguments);
    return left < 0 ? 'past' : 'new';
  };
  return { counted, count };
}

/** That the walk of what is instantiated at `at` passed its budget. */
export function chainPastBudget(at: AnchoredSpan) {
  return checkerDiagnostics.chainOverBudget(at, chainBudget);
}
