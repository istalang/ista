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
 *   decides (`InstanceChains.followed`); counted over a program, a large one would be refused
 *   for its size.
 * - **A fixed number**, as a run's fuel is (§14): the same error on every build and machine.
 *   Measured on what must pass, not only on what must not: the heaviest generic function of the
 *   examples, the ORM's `first`, reaches 1,103 types over 216 instantiations, and 1,000 refused
 *   a one-line wrapper of it; with the types code and fields name counted beside the calls its
 *   closed set is 624 types, the examples' largest. At 100,000 a program near it (4,095 instantiations) checks in
 *   1.3 s and builds in 3.6 s with 0.45 GB, and every refusal still takes about a second.
 */

import type { AnchoredSpan } from '../../../../../syntax/tree/positions.ts';
import { checkerDiagnostics } from '../../../../diagnostics/index.ts';
import type { Type } from '../../../../types/type/index.ts';
import { typeSize } from '../../../../types/type/type-children.ts';

/** How many types the instances one walk visits may be built from (the banner). */
export const chainBudget = 100_000;

/** What an instance of `typeArguments` costs a chain (the banner). */
export function instanceCost(typeArguments: readonly Type[]): number {
  return typeArguments.reduce((cost, argument) => cost + typeSize(argument), 0);
}

/** That the walk of what is instantiated at `at` passed its budget. */
export function chainPastBudget(at: AnchoredSpan) {
  return checkerDiagnostics.chainOverBudget(at, chainBudget);
}
