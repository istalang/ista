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
 *   depends on the order values are written in. A walk is what its walker walks: all one
 *   instantiation decides (`InstanceChains.followed`), all at one place a value is
 *   (../held/held-closure.ts). Counted over a program, a large one would be refused for its
 *   size; counted per value beside a set of visits shared by several, a value reaching what
 *   another counted paid nothing for it.
 * - **A fixed number**, as a run's fuel is (§14): the same error on every build and machine. Far
 *   past what code writes: a value whose witnesses instantiate a thousand types' worth of
 *   functions with no call written.
 * - **An endless chain is one past its budget**, with the same error: nothing tells them apart
 *   (instance-chains.ts, Rejected).
 */

import type { AnchoredSpan } from '../../../../../syntax/tree/positions.ts';
import { checkerDiagnostics } from '../../../../diagnostics/index.ts';
import type { Type } from '../../../../types/type/index.ts';
import { typeSize } from '../../../../types/type/type-children.ts';

/** How many types the instances one walk visits may be built from (the banner). */
export const chainBudget = 1000;

/** What an instance of `typeArguments` costs a chain (the banner). */
export function instanceCost(typeArguments: readonly Type[]): number {
  return typeArguments.reduce((cost, argument) => cost + typeSize(argument), 0);
}

/** What one walk visited and may still visit: one owner for both, so they count alike. */
export class ChainVisits {
  readonly #seen = new Set<string>();
  #left = chainBudget;

  /** The instances visited, by their keys. */
  get seen(): ReadonlySet<string> {
    return this.#seen;
  }

  /** Whether the instance of `key` wasn't visited before; it is now. */
  isNew(key: string): boolean {
    return !this.#seen.has(key) && this.#seen.add(key) !== undefined;
  }

  /** Takes `cost`, an instance's, of what is left: whether that wasn't left. */
  isPastWith(cost: number): boolean {
    this.#left -= cost;
    return this.#left < 0;
  }
}

/** That the walk of what is instantiated at `at` passed its budget. */
export function chainPastBudget(at: AnchoredSpan) {
  return checkerDiagnostics.chainOverBudget(at, chainBudget);
}
