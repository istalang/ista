/**
 * The budget of a chain of instances (instance-chains.ts). A chain with an end may still be more
 * than a build can make: each of `D0`..`Dn` carrying two annotations that read `D(n+1)` at two
 * types built from its own argument is 2^n distinct instances, each to be compiled, and no cycle;
 * and one annotation reading the next at `(S, S)` is n instances, the last of a type of 2^n parts.
 *
 * - **Counted in types:** an instance costs the types its type arguments are built from
 *   (`typeSize`), which is what spelling its key and compiling it cost. Counted in instances, the
 *   second chain above passes at any length a build can't survive.
 * - **Counted per walk, with what the walk visited** (`ChainVisits`): each instance a walk
 *   reaches is counted once, whichever of its values reached it first, so what is refused never
 *   depends on the order values are written in. A walk is what its walker walks: the values one
 *   instantiation decides (`InstanceChains.followed`), the values at one place
 *   (../held/held-closure.ts). Counted over a program, a large one would be refused for its
 *   size; counted per value beside a set of visits shared by several, a value reaching what
 *   another counted paid nothing for it.
 * - **A fixed number**, as a run's fuel is (§14): the same error on every build and machine. Far
 *   past what code writes: a value whose witnesses instantiate a thousand types' worth of
 *   functions with no call written.
 *
 * Open, the human's to decide (docs/work/compile-time-functions/reports/p16.md): the budget
 * alone, with no edges telling an endless chain (step-edges.ts). An endless chain would be told
 * only once the budget is spent, by an error that doesn't say it never ends.
 */

import type { AnchoredSpan } from '../../../../../syntax/tree/positions.ts';
import { checkerDiagnostics } from '../../../../diagnostics/index.ts';
import type { Type } from '../../../../types/type/index.ts';
import { typeSize } from '../../../../types/type/type-children.ts';

/** How many types the instances one walk visits may be built from (the banner). */
export const chainBudget = 1000;

/** How a chain not followed to its end ends: without one, or past its budget. */
export type ChainEnd = 'endless' | 'overrun';

/** What an instance of `typeArguments` costs a chain (the banner). */
export function instanceCost(typeArguments: readonly Type[]): number {
  return typeArguments.reduce((cost, argument) => cost + typeSize(argument), 0);
}

/** What one walk visited and may still visit: one owner for both, so they count alike. */
export class ChainVisits {
  readonly #seen = new Set<string>();
  #left = chainBudget;

  /** Whether the instance of `key` wasn't visited before; it is now. */
  isNew(key: string): boolean {
    return !this.#seen.has(key) && this.#seen.add(key) !== undefined;
  }

  /** Takes `cost`, an instance's, of what is left: `'overrun'` where that isn't left. */
  spent(cost: number): 'overrun' | undefined {
    this.#left -= cost;
    return this.#left < 0 ? 'overrun' : undefined;
  }
}

/**
 * That a chain walked from `at` ends as `end`. `growing` names the function an endless one was
 * instantiating; one past its budget names none, no one instance being the mistake.
 */
export function chainEndDiagnostic(end: ChainEnd, at: AnchoredSpan, growing: string) {
  return end === 'endless'
    ? checkerDiagnostics.expandingInstantiation(at, growing)
    : checkerDiagnostics.chainOverBudget(at, chainBudget);
}
